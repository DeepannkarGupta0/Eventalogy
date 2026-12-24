/**
 * Instagram Agent Bridge Service (Minimal Entry-Point Connector)
 *
 * Connects Instagram Direct Messages to Eventalogy's unified omnichannel pipeline:
 * - Supports 15-minute `LNK-IG-...` linking tokens via UserChannelIdentityService
 * - Prompts unlinked users cleanly to connect via Eventalogy Studio Connectors
 * - Routes linked users through ChannelConversationService (Firestore-backed)
 * - Delivers concise replies with direct Studio handoff links
 */

import crypto from "crypto";
const uuidv4 = () => crypto.randomUUID();
import { HumanMessage } from "@langchain/core/messages";
import { isGraphInterrupt } from "@langchain/langgraph";
import { eventologyAgentApp } from "../graph";
import { db } from "../config/firebase";
import { sendInstagramText, sendInstagramImage, sendInstagramQuickReplies } from "./instagram_messaging_service";
import { UserChannelIdentityService } from "./user_channel_identity_service";
import { ChannelConversationService } from "./channel_conversation_service";

export interface InstagramInvokeResult {
  responseText: string;
  conversationId: string;
  hasVisualMoodboard: boolean;
  moodboardImageUrl?: string;
  studioUrl?: string;
  isInterrupted: boolean;
}

const STUDIO_BASE_URL = (process.env.EVENTOLOGY_APP_URL || "https://eventology-website.vercel.app/studio").replace(/\/+$/, "");

// In-memory fallback map for Instagram session tracking (IGSID -> conversationId)
const igsidSessionMap = new Map<string, string>();

/**
 * Invokes the LangGraph Agent runtime for an Instagram DM conversation.
 */
export async function invokeAgentForInstagram(
  igsid: string,
  userMessage: string
): Promise<InstagramInvokeResult> {
  const linkedIdentity = await UserChannelIdentityService.getIdentity("instagram", igsid).catch(() => null);
  const resolvedUserId =
    linkedIdentity?.status === "linked" && linkedIdentity.userId
      ? linkedIdentity.userId
      : `ig_user_${igsid}`;

  let conversationId = igsidSessionMap.get(igsid);

  // If not in memory, check Firestore channel identity
  if (!conversationId && db && process.env.NODE_ENV !== "test") {
    try {
      const doc = await db.collection("channel_identities").doc(`ig_${igsid}`).get();
      if (doc.exists) {
        conversationId = doc.data()?.currentConversationId;
      }
    } catch {
      // Fallback
    }
  }

  const isNew = !conversationId;
  if (!conversationId) {
    conversationId = uuidv4();
    igsidSessionMap.set(igsid, conversationId);
  }

  const config = { configurable: { thread_id: conversationId } };

  let input: any;
  if (isNew) {
    input = {
      workflowId: conversationId,
      conversationId,
      userId: resolvedUserId,
      eventId: null,
      currentAgent: "event_intake_agent",
      currentStage: "intake",
      userMessage,
      conversationHistory: [new HumanMessage(userMessage)],
      eventRequirements: {},
      missingInformation: [],
      pendingQuestions: [],
      intakeComplete: false,
      eventPlan: null,
      aiPlanId: null,
      resolvedServiceIds: [],
      resolvedPackageIds: [],
      candidateVenues: [],
      candidateVendors: [],
      availabilityResults: [],
      vendorAvailabilityResults: [],
      availableVenueIds: [],
      availableVendorIds: [],
      budgetBreakdown: null,
      budgetSufficient: false,
      pricingResults: {},
      recommendations: [],
      selectedVenueId: null,
      selectedVendorIds: [],
      pendingApprovals: [],
      approvalStatus: "none",
      createdEnquiryIds: [],
      createdBookingIds: [],
      createdAllocationIds: [],
      agentHistory: [],
      completedTasks: [],
      failedTasks: [],
      retryCount: 0,
      errors: [],
      lastActiveTimestamp: new Date().toISOString(),
      requiresHumanIntervention: false,
      escalationReason: null,
      artifacts: [],
    };
  } else {
    input = {
      userMessage,
      conversationHistory: [new HumanMessage(userMessage)],
      lastActiveTimestamp: new Date().toISOString(),
    };
  }

  // Persist session mapping in Firestore
  if (db && process.env.NODE_ENV !== "test") {
    try {
      await db.collection("channel_identities").doc(`ig_${igsid}`).set(
        {
          igsid,
          userId: resolvedUserId,
          channel: "instagram",
          currentConversationId: conversationId,
          lastActiveAt: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch {
      // Best-effort
    }
  }

  // Execute the agent state graph
  let finalState: any;
  let isInterrupted = false;

  try {
    finalState = await eventologyAgentApp.invoke(input, config);
  } catch (err: any) {
    if (isGraphInterrupt(err)) {
      isInterrupted = true;
      const stateSnapshot = await eventologyAgentApp.getState(config);
      finalState = stateSnapshot.values;
    } else {
      throw err;
    }
  }

  // Extract response text
  const lastMsg = finalState?.conversationHistory?.[finalState.conversationHistory.length - 1];
  const rawText =
    typeof lastMsg?.content === "string"
      ? lastMsg.content
      : "I have updated your event plan. Open Studio to review venues, floorplans, and quotes.";

  const studioUrl = ChannelConversationService.getStudioUrl(finalState?.eventId);
  const responseText = rawText.includes(studioUrl)
    ? rawText
    : `${rawText.slice(0, 720)}\n\nOpen in Eventalogy Studio: ${studioUrl}`;

  // Check for moodboard / visual concepts in artifacts
  let moodboardImageUrl: string | undefined;
  const artifacts: any[] = finalState?.artifacts ?? [];
  if (Array.isArray(artifacts)) {
    const visualArtifact = artifacts.find(
      (a: any) => a.type === "visual_concept" || a.type === "moodboard"
    );
    if (visualArtifact && visualArtifact.content && visualArtifact.content.startsWith("http")) {
      moodboardImageUrl = visualArtifact.content;
    }
  }

  const pendingApprovals: any[] = finalState?.pendingApprovals ?? [];
  if (
    pendingApprovals.some((a: any) => a.status === "pending") ||
    finalState?.approvalStatus === "pending"
  ) {
    isInterrupted = true;
  }

  return {
    responseText,
    conversationId,
    hasVisualMoodboard: Boolean(moodboardImageUrl),
    moodboardImageUrl,
    studioUrl,
    isInterrupted,
  };
}

/**
 * Handles incoming Instagram DM webhook event:
 * 1. Consumes LNK-IG-... linking tokens sent via DM
 * 2. Prompts unlinked accounts cleanly to link via Eventalogy Studio Connectors
 * 3. Dispatches linked user messages through ChannelConversationService with Studio handoff links
 */
export async function processInstagramDirectMessage(
  igsid: string,
  messageText: string
): Promise<void> {
  const trimmed = (messageText || "").trim();
  if (!trimmed) return;

  // 1. Check if user DM'd a 15-minute linking code (LNK-IG-...)
  const linkMatch = trimmed.match(/\b(LNK-IG-[A-Z0-9-]+)\b/i);
  if (linkMatch) {
    try {
      await UserChannelIdentityService.consumeLinkingToken(
        linkMatch[1].toUpperCase(),
        "instagram",
        igsid
      );
      await sendInstagramText(
        igsid,
        `Instagram connected to Eventalogy! DM your event brief anytime, or open Studio: ${STUDIO_BASE_URL}/planner`
      );
    } catch (err: any) {
      await sendInstagramText(
        igsid,
        `Could not link Instagram: ${err?.message || "Token invalid or expired."} Generate a new token at ${STUDIO_BASE_URL}/connectors.`
      );
    }
    return;
  }

  // 2. Verify unified identity via UserChannelIdentityService
  const identity = await UserChannelIdentityService.getIdentity("instagram", igsid).catch(() => null);
  if (identity?.status === "blocked") {
    return;
  }

  if (!identity || identity.status !== "linked" || !identity.userId) {
    await sendInstagramText(
      igsid,
      `Welcome to Eventalogy! Connect your Instagram to sync event briefs with Studio:\n\n` +
        `1. Open ${STUDIO_BASE_URL}/connectors\n` +
        `2. Generate an Instagram Linking Token (LNK-IG-...)\n` +
        `3. DM that code here (expires in 15 mins).`
    );
    return;
  }

  // 3. Dispatch linked message through Firestore-backed ChannelConversationService
  const dispatch = await ChannelConversationService.dispatchMessage("instagram", igsid, trimmed);
  await sendInstagramText(igsid, dispatch.responseText);

  // 4. Attach concise Quick Replies if approval is pending
  if (dispatch.isInterrupted || dispatch.hasPendingApproval) {
    await sendInstagramQuickReplies(igsid, "Ready to review or approve in Studio?", [
      { title: "Approve Plan", payload: "APPROVE" },
      { title: "Modify Brief", payload: "MODIFY_BRIEF" },
    ]);
  }
}
