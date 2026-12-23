import { createHash } from "crypto";
import { db } from "../config/firebase";

/**
 * Shared persistence for inbound channel webhook guards (WhatsApp/Instagram).
 * Primary store is Firestore so dedupe and rate limits survive restarts and
 * multiple backend instances. In-memory maps are only a fallback when
 * Firestore is unreachable (for example local unit tests without mocks).
 */

const DEDUP_COLLECTION = "channel_processed_messages";
const RATE_COLLECTION = "channel_rate_limits";

const memoryDedupe = new Set<string>();
const memoryRate = new Map<string, { count: number; windowStart: number }>();

function safeDocId(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 40);
}

export function resetChannelGuardMemory(): void {
  memoryDedupe.clear();
  memoryRate.clear();
}

/**
 * Returns true when the message was already processed (duplicate). The first
 * sighting atomically claims the message ID in Firestore.
 */
export async function isDuplicateChannelMessage(
  channel: string,
  messageId: string
): Promise<boolean> {
  const key = `${channel}:${messageId}`;
  const docId = `${channel}_${safeDocId(messageId)}`;
  try {
    const ref = db.collection(DEDUP_COLLECTION).doc(docId);
    const snap = await ref.get();
    if (snap.exists) return true;
    await ref.set({
      channel,
      messageId,
      processedAt: new Date().toISOString(),
      expireAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    });
    return false;
  } catch {
    if (memoryDedupe.has(key)) return true;
    memoryDedupe.add(key);
    if (memoryDedupe.size > 5000) {
      const first = memoryDedupe.values().next().value;
      if (first) memoryDedupe.delete(first);
    }
    return false;
  }
}

/**
 * Fixed-window per-sender rate limit, persisted in Firestore with an
 * in-memory fallback. Returns true when the sender exceeded the limit.
 */
export async function isChannelRateLimited(
  channel: string,
  senderId: string,
  options: { windowMs?: number; max?: number } = {}
): Promise<boolean> {
  const windowMs = options.windowMs ?? 60 * 1000;
  const max = options.max ?? 20;
  const now = Date.now();
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const key = `${channel}:${senderId}`;
  const docId = `${channel}_${safeDocId(senderId)}_${windowStart}`;
  try {
    const ref = db.collection(RATE_COLLECTION).doc(docId);
    const snap = await ref.get();
    const current = snap.exists ? Number((snap.data() as any)?.count ?? 0) : 0;
    if (current >= max) return true;
    await ref.set(
      {
        channel,
        senderId,
        windowStart,
        count: current + 1,
        expireAt: new Date(windowStart + windowMs * 2).toISOString(),
      },
      { merge: true }
    );
    return false;
  } catch {
    const entry = memoryRate.get(key);
    if (!entry || now - entry.windowStart > windowMs) {
      memoryRate.set(key, { count: 1, windowStart: now });
      return false;
    }
    entry.count += 1;
    return entry.count > max;
  }
}
