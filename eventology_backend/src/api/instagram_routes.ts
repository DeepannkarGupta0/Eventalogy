/**
 * Instagram Webhook API Router (Milestone 63 / Instagram Bot Integration)
 *
 * Implements Meta Webhook specification for Instagram Direct Messages:
 * - GET  /api/instagram/webhook: Verification handshake challenge
 * - POST /api/instagram/webhook: Ingests incoming Instagram DMs, verifies signatures, and triggers AI agent
 */

import { Router, Request, Response } from "express";
import crypto from "crypto";
import { processInstagramDirectMessage } from "../services/instagram_agent_bridge";
import {
  getInstagramConfigStatus,
  sendInstagramText,
} from "../services/instagram_messaging_service";
import { verifyFirebaseToken } from "../middleware/auth";
import {
  isChannelRateLimited,
  isDuplicateChannelMessage,
} from "../services/channel_guard_service";

export const instagramRouter = Router();

/**
 * GET /api/instagram/status
 * Authenticated setup status (booleans only; never returns secrets).
 */
instagramRouter.get("/status", verifyFirebaseToken, (_req: Request, res: Response) => {
  res.json({ success: true, ...getInstagramConfigStatus() });
});

// Deduplication and per-sender rate limiting use shared Firestore storage
// (channel_guard_service) with an in-memory fallback for local tests.

/**
 * Validates Meta x-hub-signature-256 HMAC header.
 */
function verifyMetaSignature(req: Request): boolean {
  const appSecret = process.env.INSTAGRAM_APP_SECRET || process.env.META_APP_SECRET;
  if (!appSecret) {
    // Fail-closed in production; only permit bypass in automated unit tests
    if (process.env.NODE_ENV === "test") {
      return true;
    }
    console.error("[Instagram Bot] INSTAGRAM_APP_SECRET or META_APP_SECRET not configured — failing closed.");
    return false;
  }

  const signature = req.headers["x-hub-signature-256"] as string;
  if (!signature || typeof signature !== "string" || !signature.startsWith("sha256=")) {
    return false;
  }

  const rawBody = (req as any).rawBody || (typeof req.body === "string" ? req.body : JSON.stringify(req.body));
  const expectedHash = "sha256=" + crypto.createHmac("sha256", appSecret).update(rawBody).digest("hex");

  try {
    const sigBuf = Buffer.from(signature, "utf8");
    const expBuf = Buffer.from(expectedHash, "utf8");
    if (sigBuf.length !== expBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(sigBuf, expBuf);
  } catch {
    return false;
  }
}

/**
 * GET /api/instagram/webhook
 * Meta Webhook verification handshake.
 */
instagramRouter.get("/webhook", (req: Request, res: Response) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  const expectedToken = process.env.INSTAGRAM_VERIFY_TOKEN;
  if (!expectedToken) {
    if (process.env.NODE_ENV === "test") {
      if (mode === "subscribe" && (token === "test_eventology_verify_token" || token === "eventology_ig_verify_token")) {
        return res.status(200).send(challenge);
      }
    }
    console.error("[Instagram Bot] INSTAGRAM_VERIFY_TOKEN not configured on server.");
    return res.status(500).json({ error: "Webhook verification token not configured on server" });
  }

  if (mode === "subscribe" && token === expectedToken) {
    return res.status(200).send(challenge);
  }

  return res.status(403).json({ error: "Verification token mismatch" });
});

/**
 * POST /api/instagram/webhook
 * Ingests incoming Instagram DM events.
 */
instagramRouter.post("/webhook", async (req: Request, res: Response) => {
  // 1. Validate signature if secret configured
  if (!verifyMetaSignature(req)) {
    return res.status(403).json({ error: "Invalid HMAC signature" });
  }

  // 2. Immediately acknowledge 200 OK to Meta
  res.status(200).send("EVENT_RECEIVED");

  try {
    const { object, entry } = req.body;
    if (object !== "instagram" || !Array.isArray(entry)) {
      return;
    }

    for (const item of entry) {
      const messagingEvents = item.messaging || [];
      for (const event of messagingEvents) {
        const senderId = event.sender?.id;
        const message = event.message;
        const postback = event.postback;

        if (!senderId) continue;
        if (message?.is_echo) continue; // Skip echoes

        const messageId =
          message?.mid ||
          postback?.mid ||
          `${senderId}_${event.timestamp || Date.now()}_${postback ? "postback" : "msg"}`;
        const messageText =
          message?.text ||
          message?.quick_reply?.payload ||
          postback?.payload ||
          postback?.title;
        const hasAttachment =
          Array.isArray(message?.attachments) && message.attachments.length > 0;

        if (!messageText && !hasAttachment) continue;

        if (await isDuplicateChannelMessage("instagram", messageId)) {
          continue; // Deduplicate across restarts/instances
        }
        if (
          await isChannelRateLimited("instagram", String(senderId), {
            windowMs: 60000,
            max: 30,
          })
        ) {
          console.warn(`[Instagram Bot] Rate limited sender ${senderId}`);
          continue;
        }

        if (messageText && typeof messageText === "string") {
          // Fire-and-forget processing via agent bridge
          processInstagramDirectMessage(senderId, messageText).catch((err) => {
            console.error(
              `[Instagram Bot] Error processing DM from ${senderId}:`,
              err.message
            );
          });
        } else if (hasAttachment) {
          // Keep the bot responsive to images/stickers without guessing content.
          sendInstagramText(
            senderId,
            "I can only read text messages right now. Please type your event details (event type, city, date, guests and budget)."
          ).catch((err) => {
            console.error(
              `[Instagram Bot] Could not reply about attachment from ${senderId}:`,
              err?.message || err
            );
          });
        }
      }
    }
  } catch (err: any) {
    console.error("[Instagram Bot] Webhook handling error:", err.message);
  }
});
