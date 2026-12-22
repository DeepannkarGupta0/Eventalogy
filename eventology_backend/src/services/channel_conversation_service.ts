import { randomUUID } from "crypto";
import { HumanMessage } from "@langchain/core/messages";
import { Command } from "@langchain/langgraph";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { db, hasFirestoreCredentials, isEmulatorMode } from "../config/firebase";
import { UserChannelIdentityService, type OmnichannelPlatform } from "./user_channel_identity_service";
import { eventologyAgentApp } from "../graph";
import { createDefaultGraphState, type StateType } from "../graph/state";

export interface ChannelConversationContext {
  isLinked: boolean;
  requiresAuthLink: boolean;
  userId?: string;
  conversationId?: string;
  workflowId?: string;
  eventId?: string | null;
  requiresDisambiguation?: boolean;
  availableEvents?: Array<{ eventId: string; title: string; dateStr?: string }>;
  promptText?: string;
}

export interface ChannelDispatchResult {
  status: "success" | "auth_required" | "disambiguation_required" | "error";
  responseText: string;
  conversationId?: string;
  workflowId?: string;
  eventId?: string | null;
  studioUrl?: string;
  isInterrupted?: boolean;
  hasPendingApproval?: boolean;
}

interface StoredChannelConversation {
  convKey: string;
  channel: OmnichannelPlatform;
  externalId: string;
  userId: string;
  conversationId: string;
  workflowId: string;
  eventId: string | null;
  updatedAt: string;
}

const CONVERSATIONS_COLLECTION = "channel_conversations";
const STUDIO_BASE_URL = (process.env.EVENTOLOGY_APP_URL || "https://eventology-website.vercel.app/studio").replace(/\/+$/, "");

// In-memory conversation mappings for offline/test isolation
const inMemoryConversations = new Map<string, StoredChannelConversation>();
const inMemoryEvents = new Map<string, any>();

function shouldUseFirestore(): boolean {
  if (!hasFirestoreCredentials || !db || typeof db.collection !== "function") {
    return false;
  }
  const isRealFirestore = db.constructor?.name === "Firestore";
  if (process.env.NODE_ENV === "test" && !isEmulatorMode && isRealFirestore) {
    return false;
  }
  return true;
}

function buildStudioUrl(eventId?: string | null): string {
  if (eventId) {
    return `${STUDIO_BASE_URL}/my-events/${encodeURIComponent(eventId)}`;
  }
  return `${STUDIO_BASE_URL}/planner`;
}

function formatConciseChannelReply(rawText: string, eventId?: string | null, maxLen = 750): string {
  const cleaned = (rawText || "I have updated your event specifications.").trim();
  const studioUrl = buildStudioUrl(eventId);
  const handoffSuffix = `\n\nOpen in Eventology Studio: ${studioUrl}`;

  if (cleaned.includes(studioUrl)) {
    return cleaned;
  }

  const budget = Math.max(180, maxLen - handoffSuffix.length);
  const body =
    cleaned.length > budget
      ? `${cleaned.slice(0, budget - 3).trimEnd()}...`
      : cleaned;

  return `${body}${handoffSuffix}`;
}

export class ChannelConversationService {
  public static resetMemoryStore(): void {
    inMemoryConversations.clear();
    inMemoryEvents.clear();
  }

  public static seedMockEvent(event: {
    eventId: string;
    customerId: string;
    userId?: string;
    title: string;
    dateStr?: string;
  }): void {
    inMemoryEvents.set(event.eventId, event);
  }

  public static getStudioUrl(eventId?: string | null): string {
    return buildStudioUrl(eventId);
  }

  /**
   * Resolves the authoritative user, event, and thread context for an inbound channel interaction.
   */
  public static async resolveContext(
    channel: OmnichannelPlatform,
    rawExternalId: string,
    requestedEventId?: string
  ): Promise<ChannelConversationContext> {
    const identity = await UserChannelIdentityService.getIdentity(channel, rawExternalId);

    if (!identity || identity.status !== "linked" || !identity.userId) {
      return {
        isLinked: false,
        requiresAuthLink: true,
        promptText:
          `Welcome to Eventology! Your ${channel === "whatsapp" ? "WhatsApp" : "Instagram"} account is not yet connected to an Eventology profile. ` +
          `Open ${STUDIO_BASE_URL}/connectors (Settings > Connected Channels), generate a 15-minute Linking Token, and send the code here.`,
      };
    }

    const userId = identity.userId;

    // ─── Event Authorization & Resolution ──────────────────────────────────────
    let activeEventId: string | null = null;

    if (requestedEventId) {
      const isAuthorized = await this.verifyEventOwnership(userId, requestedEventId);
      if (!isAuthorized) {
        throw new Error(`Unauthorized: User '${userId}' is not an authorized organizer for event '${requestedEventId}'.`);
      }
      activeEventId = requestedEventId;
    } else {
      const userEvents = await this.getUserEvents(userId);

      if (userEvents.length === 0) {
        activeEventId = `evt-channel-${channel}-${Date.now().toString(36)}`;
        const autoEvent = {
          eventId: activeEventId,
          customerId: userId,
          userId,
          title: `New ${channel.toUpperCase()} Event`,
          status: "draft",
          createdAt: new Date().toISOString(),
        };
        inMemoryEvents.set(activeEventId, autoEvent);

        if (shouldUseFirestore()) {
          try {
            await db.collection("events").doc(activeEventId).set({
              ...autoEvent,
              paymentStatus: "unpaid",
              eventDate: Timestamp.now(),
              createdAt: FieldValue.serverTimestamp(),
              updatedAt: FieldValue.serverTimestamp(),
            });
          } catch {
            // In-memory fallback retained
          }
        }
      } else if (userEvents.length === 1) {
        activeEventId = userEvents[0].eventId;
      } else {
        // Multi-event scenario: check if a channel binding already exists in memory or Firestore
        const bindingKey = `${channel}_${identity.externalId}`;
        const existingBinding = await this.getConversationRecord(bindingKey);
        if (existingBinding && existingBinding.eventId) {
          activeEventId = existingBinding.eventId;
        } else {
          return {
            isLinked: true,
            requiresAuthLink: false,
            userId,
            requiresDisambiguation: true,
            availableEvents: userEvents.map((e) => ({
              eventId: e.eventId,
              title: e.title || "Untitled Event",
              dateStr: e.dateStr,
            })),
            promptText:
              `You have ${userEvents.length} active events. Which event would you like to discuss?\n` +
              userEvents.map((e, idx) => `${idx + 1}. ${e.title} (ID: ${e.eventId})`).join("\n") +
              `\nReply with the event ID or manage in ${STUDIO_BASE_URL}/my-events.`,
          };
        }
      }
    }

    // ─── Thread & Workflow Resolution (Firestore-backed with memory fallback) ─
    const convKey = `${channel}_${identity.externalId}_${activeEventId ?? "global"}`;
    let convRecord = await this.getConversationRecord(convKey);

    if (!convRecord) {
      const conversationId = `conv-${channel}-${randomUUID()}`;
      convRecord = {
        convKey,
        channel,
        externalId: identity.externalId,
        userId,
        conversationId,
        workflowId: conversationId,
        eventId: activeEventId,
        updatedAt: new Date().toISOString(),
      };
      await this.saveConversationRecord(convKey, convRecord);
    }

    // Also persist latest active event binding for multi-event continuity
    if (activeEventId) {
      const bindingKey = `${channel}_${identity.externalId}`;
      await this.saveConversationRecord(bindingKey, {
        ...convRecord,
        convKey: bindingKey,
        eventId: activeEventId,
        updatedAt: new Date().toISOString(),
      });
    }

    return {
      isLinked: true,
      requiresAuthLink: false,
      userId,
      conversationId: convRecord.conversationId,
      workflowId: convRecord.workflowId,
      eventId: activeEventId,
    };
  }

  /**
   * Dispatches an inbound channel message through the verified conversation context into LangGraph.
   */
  public static async dispatchMessage(
    channel: OmnichannelPlatform,
    rawExternalId: string,
    messageText: string,
    requestedEventId?: string
  ): Promise<ChannelDispatchResult> {
    const context = await this.resolveContext(channel, rawExternalId, requestedEventId);

    if (context.requiresAuthLink) {
      return {
        status: "auth_required",
        responseText: context.promptText!,
      };
    }

    if (context.requiresDisambiguation) {
      return {
        status: "disambiguation_required",
        responseText: context.promptText!,
      };
    }

    const { userId, conversationId, workflowId, eventId } = context;
    const threadId = conversationId!;
    const config = { configurable: { thread_id: threadId } };

    const currentState = (await eventologyAgentApp.getState(config)) as any;
    const isNew = !currentState?.values?.workflowId;

    let responseState: any;

    if (isNew) {
      const initialState: StateType = createDefaultGraphState({
        workflowId,
        conversationId,
        userId: userId!,
        eventId,
        currentAgent: "event_intake_agent",
        currentStage: "intake",
        userMessage: messageText,
        conversationHistory: [new HumanMessage(messageText)],
        metadata: {
          channel,
          externalId: rawExternalId,
          source: `omnichannel_${channel}`,
        },
      });

      responseState = await eventologyAgentApp.invoke(initialState, config);
    } else {
      const isInterrupted = currentState.next && currentState.next.length > 0;

      if (isInterrupted && currentState.next.includes("approval_agent")) {
        const normalized = messageText.trim().toLowerCase().replace(/[.!?]+$/g, "");
        const approvalWords = new Set(["approve", "approve plan", "confirm", "confirm plan", "yes approve"]);
        const rejectionWords = new Set(["reject", "reject plan", "decline", "cancel", "no"]);
        const isApproval = approvalWords.has(normalized);
        const isRejection = rejectionWords.has(normalized);
        if (!isApproval && !isRejection) {
          return {
            status: "success",
            responseText: "Your event plan is waiting for your decision. Reply APPROVE to confirm or REJECT to decline.",
            conversationId,
            workflowId,
            eventId,
            studioUrl: buildStudioUrl(eventId),
            isInterrupted: true,
            hasPendingApproval: true,
          };
        }
        responseState = await eventologyAgentApp.invoke(
          new Command({ resume: { approved: isApproval, note: `Decided via ${channel}: ${messageText}` } }),
          config
        );
      } else {
        responseState = await eventologyAgentApp.invoke(
          {
            userMessage: messageText,
            conversationHistory: [new HumanMessage(messageText)],
          },
          config
        );
      }
    }

    const messages = responseState?.conversationHistory ?? [];
    let rawReply = "I have updated your event specifications and workspace deliverables.";
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i];
      if (msg._getType?.() === "ai" || msg.type === "ai" || msg.role === "assistant") {
        rawReply = msg.content ?? rawReply;
        break;
      }
    }

    const resolvedEventId = responseState?.eventId || eventId;
    const studioUrl = buildStudioUrl(resolvedEventId);
    const responseText = formatConciseChannelReply(rawReply, resolvedEventId);

    const isInterrupted =
      responseState?.currentStage === "approval_pending" || responseState?.approvalStatus === "pending";
    const hasPendingApproval = Boolean(responseState?.pendingApprovals?.length);

    return {
      status: "success",
      responseText,
      conversationId,
      workflowId,
      eventId: resolvedEventId,
      studioUrl,
      isInterrupted,
      hasPendingApproval,
    };
  }

  // ─── Private Persistence & Query Helpers ───────────────────────────────────

  private static async getConversationRecord(convKey: string): Promise<StoredChannelConversation | null> {
    const cached = inMemoryConversations.get(convKey);
    if (cached) return cached;

    if (shouldUseFirestore()) {
      try {
        const snap = await db.collection(CONVERSATIONS_COLLECTION).doc(convKey).get();
        if (snap.exists) {
          const data = snap.data() as StoredChannelConversation;
          inMemoryConversations.set(convKey, data);
          return data;
        }
      } catch {
        // Fallback to memory only
      }
    }

    return null;
  }

  private static async saveConversationRecord(convKey: string, record: StoredChannelConversation): Promise<void> {
    inMemoryConversations.set(convKey, record);

    if (shouldUseFirestore()) {
      try {
        await db.collection(CONVERSATIONS_COLLECTION).doc(convKey).set(record, { merge: true });
      } catch {
        // Fallback retained in memory
      }
    }
  }

  private static async verifyEventOwnership(userId: string, eventId: string): Promise<boolean> {
    const memoryEvent = inMemoryEvents.get(eventId);
    if (memoryEvent) {
      return memoryEvent.customerId === userId || memoryEvent.userId === userId;
    }

    if (shouldUseFirestore()) {
      try {
        const snap = await db.collection("events").doc(eventId).get();
        if (snap.exists) {
          const data = snap.data();
          return data?.customerId === userId || data?.userId === userId;
        }
      } catch {
        // Ignore
      }
    }

    return false;
  }

  private static async getUserEvents(userId: string): Promise<any[]> {
    const memoryMatches = Array.from(inMemoryEvents.values()).filter(
      (e) => e.customerId === userId || e.userId === userId
    );
    if (memoryMatches.length > 0) return memoryMatches;

    if (shouldUseFirestore()) {
      try {
        const snap = await db.collection("events").where("customerId", "==", userId).get();
        const results: any[] = [];
        snap.forEach((doc) => results.push({ eventId: doc.id, ...doc.data() }));
        return results;
      } catch {
        // Ignore
      }
    }

    return [];
  }
}
