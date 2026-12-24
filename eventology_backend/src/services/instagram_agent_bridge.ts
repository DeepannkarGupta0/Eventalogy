/**
 * Instagram DM agent bridge.
 *
 * Incoming Instagram Direct messages are linked to a verified Eventalogy user
 * through a single-use 15-minute linking token (`LNK-IG-...`), then routed
 * through the shared Firestore-backed ChannelConversationService so Instagram
 * and WhatsApp use the same planner logic.
 */

import { sendInstagramText, sendInstagramQuickReplies } from "./instagram_messaging_service";
import { UserChannelIdentityService } from "./user_channel_identity_service";
import { ChannelConversationService } from "./channel_conversation_service";
import { buildStudioLink } from "../utils/studio_links";

/**
 * Handles an incoming Instagram DM webhook event:
 * 1. Consumes LNK-IG-... linking tokens sent via DM
 * 2. Prompts unlinked accounts to link from Eventalogy connectors
 * 3. Routes linked users through ChannelConversationService with Studio links
 */
export async function processInstagramDirectMessage(
  igsid: string,
  messageText: string
): Promise<void> {
  const senderId = String(igsid || "").trim();
  const trimmed = (messageText || "").trim();
  if (!senderId || !trimmed) return;

  // 1. Linking token sent via DM (LNK-IG-...)
  const linkMatch = trimmed.match(/\b(LNK-IG-[A-Z0-9-]+)\b/i);
  if (linkMatch) {
    try {
      await UserChannelIdentityService.consumeLinkingToken(
        linkMatch[1].toUpperCase(),
        "instagram",
        senderId,
        { linkedVia: "instagram_dm" }
      );
      await sendInstagramText(
        senderId,
        `Instagram connected to Eventalogy! DM your event brief anytime, or open Studio: ${buildStudioLink("/planner")}`
      );
    } catch (err: any) {
      await sendInstagramText(
        senderId,
        `Could not link Instagram: ${err?.message || "Token invalid or expired."} Generate a new token at ${buildStudioLink("/connectors")}.`
      );
    }
    return;
  }

  // 2. Verify linked identity
  const identity = await UserChannelIdentityService.getIdentity("instagram", senderId).catch(
    () => null
  );
  if (identity?.status === "blocked") return;

  if (!identity || identity.status !== "linked" || !identity.userId) {
    await sendInstagramText(
      senderId,
      `Welcome to Eventalogy! Connect your Instagram to sync event briefs with Studio:\n\n` +
        `1. Open ${buildStudioLink("/connectors")}\n` +
        `2. Generate an Instagram Linking Token (LNK-IG-...)\n` +
        `3. DM that code here (expires in 15 mins).`
    );
    return;
  }

  // 3. Dispatch linked message through the shared channel conversation service
  try {
    const dispatch = await ChannelConversationService.dispatchMessage(
      "instagram",
      senderId,
      trimmed
    );
    await sendInstagramText(senderId, dispatch.responseText);

    // 4. Quick replies when a plan approval is pending
    if (dispatch.isInterrupted || dispatch.hasPendingApproval) {
      await sendInstagramQuickReplies(senderId, "Review this plan?", [
        { title: "Approve Plan", payload: "Approve" },
        { title: "Change Plan", payload: "Reject" },
      ]);
    }
  } catch (err: any) {
    console.error(
      `[Instagram Bot] Failed to process message from ${senderId}:`,
      err?.message || err
    );
    await sendInstagramText(
      senderId,
      "Sorry, I could not process that right now. Please try again in a moment or open Eventalogy Studio."
    ).catch(() => {});
  }
}
