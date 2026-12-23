/**
 * Outbound notification adapters (email via Resend, push via Firebase Cloud
 * Messaging). Both providers are optional and fail closed: without credentials
 * they report `configured: false` and no request is attempted.
 */
import crypto from "crypto";
import { db } from "../config/firebase";

export interface EmailPayload {
  to: string;
  subject: string;
  text: string;
}

export interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
}

export interface DeliveryAttempt {
  channel: "email" | "push";
  delivered: boolean;
  provider: string;
  error?: string;
}

export class NotificationDeliveryService {
  static isEmailConfigured(): boolean {
    return Boolean((process.env.RESEND_API_KEY || "").trim());
  }

  static isPushConfigured(): boolean {
    return Boolean(
      (process.env.FIREBASE_SERVICE_ACCOUNT || "").trim() ||
        (process.env.GOOGLE_APPLICATION_CREDENTIALS || "").trim()
    );
  }

  static status() {
    return {
      email: {
        configured: this.isEmailConfigured(),
        provider: "resend",
        from: process.env.NOTIFICATION_EMAIL_FROM || "Eventology <onboarding@resend.dev>",
      },
      push: {
        configured: this.isPushConfigured(),
        provider: "firebase_cloud_messaging",
      },
      whatsapp: {
        configured: Boolean(
          (process.env.WHATSAPP_ACCESS_TOKEN || "").trim() &&
            (process.env.WHATSAPP_PHONE_NUMBER_ID || "").trim()
        ),
      },
      instagram: {
        configured: Boolean((process.env.INSTAGRAM_PAGE_ACCESS_TOKEN || "").trim()),
      },
    };
  }

  static async sendEmail(payload: EmailPayload): Promise<DeliveryAttempt> {
    const apiKey = (process.env.RESEND_API_KEY || "").trim();
    if (!apiKey) {
      return {
        channel: "email",
        delivered: false,
        provider: "resend",
        error: "Email provider is not configured (RESEND_API_KEY missing).",
      };
    }
    const to = (payload.to || "").trim();
    if (!to || !to.includes("@")) {
      return {
        channel: "email",
        delivered: false,
        provider: "resend",
        error: "A valid recipient email is required.",
      };
    }
    try {
      const res = await fetch(
        (process.env.RESEND_API_URL || "https://api.resend.com/emails").trim(),
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: process.env.NOTIFICATION_EMAIL_FROM || "Eventology <onboarding@resend.dev>",
            to: [to],
            subject: payload.subject.slice(0, 200),
            text: payload.text.slice(0, 5000),
          }),
          signal: AbortSignal.timeout(15000),
        }
      );
      if (!res.ok) {
        let detail = `HTTP ${res.status}`;
        try {
          const body = (await res.json()) as any;
          detail = String(body?.message || body?.error || detail).slice(0, 250);
        } catch {}
        return {
          channel: "email",
          delivered: false,
          provider: "resend",
          error: detail,
        };
      }
      return { channel: "email", delivered: true, provider: "resend" };
    } catch (err: any) {
      return {
        channel: "email",
        delivered: false,
        provider: "resend",
        error: String(err?.message || "Email delivery failed.").slice(0, 250),
      };
    }
  }

  static async sendPushToTokens(
    tokens: string[],
    payload: PushPayload
  ): Promise<DeliveryAttempt> {
    const validTokens = Array.from(new Set(tokens.filter((t) => typeof t === "string" && t.length > 20))).slice(0, 500);
    if (validTokens.length === 0) {
      return {
        channel: "push",
        delivered: false,
        provider: "firebase_cloud_messaging",
        error: "No device tokens registered.",
      };
    }
    if (!this.isPushConfigured()) {
      return {
        channel: "push",
        delivered: false,
        provider: "firebase_cloud_messaging",
        error: "Push provider is not configured.",
      };
    }
    try {
      const { getMessaging } = await import("firebase-admin/messaging");
      const response = await getMessaging().sendEachForMulticast({
        tokens: validTokens,
        notification: { title: payload.title.slice(0, 120), body: payload.body.slice(0, 500) },
        ...(payload.data ? { data: payload.data } : {}),
      });
      return {
        channel: "push",
        delivered: response.successCount > 0,
        provider: "firebase_cloud_messaging",
        ...(response.successCount === 0 ? { error: "All push deliveries failed." } : {}),
      };
    } catch (err: any) {
      return {
        channel: "push",
        delivered: false,
        provider: "firebase_cloud_messaging",
        error: String(err?.message || "Push delivery failed.").slice(0, 250),
      };
    }
  }

  static async registerDeviceToken(
    userId: string,
    token: string,
    platform: string
  ): Promise<{ tokenId: string; platform: string }> {
    const cleanToken = (token || "").trim();
    if (cleanToken.length < 20 || cleanToken.length > 4096) {
      const err: any = new Error("Invalid device registration token.");
      err.status = 400;
      err.code = "DEVICE_TOKEN_INVALID";
      throw err;
    }
    const platformClean = ["web", "android", "ios"].includes(platform)
      ? platform
      : "unknown";
    const id = crypto
      .createHash("sha256")
      .update(`${userId}:${cleanToken}`)
      .digest("hex")
      .slice(0, 40);
    await db.collection("device_tokens").doc(id).set({
      tokenId: id,
      userId,
      token: cleanToken,
      platform: platformClean,
      updatedAt: new Date().toISOString(),
    });
    return { tokenId: id, platform: platformClean };
  }

  static async removeDeviceToken(userId: string, token: string): Promise<boolean> {
    const id = crypto
      .createHash("sha256")
      .update(`${userId}:${(token || "").trim()}`)
      .digest("hex")
      .slice(0, 40);
    const ref = db.collection("device_tokens").doc(id);
    const snap = await ref.get();
    if (!snap.exists) return false;
    const data = snap.data() as any;
    if (data?.userId !== userId) return false;
    await ref.delete();
    return true;
  }

  static async sendToUser(
    userId: string,
    payload: { title: string; body: string; email?: string; data?: Record<string, string> }
  ): Promise<{ email?: DeliveryAttempt; push?: DeliveryAttempt }> {
    const result: { email?: DeliveryAttempt; push?: DeliveryAttempt } = {};
    let email = payload.email;
    let tokens: string[] = [];
    try {
      if (!email) {
        const userDoc = await db.collection("users").doc(userId).get();
        if (userDoc.exists) {
          const data = userDoc.data() as any;
          if (typeof data?.email === "string") email = data.email;
        }
      }
      const tokenSnap = await db
        .collection("device_tokens")
        .where("userId", "==", userId)
        .limit(100)
        .get();
      tokens = tokenSnap.docs.map((d: any) => String(d.data()?.token || "")).filter(Boolean);
    } catch {
      // Best-effort lookup; delivery adapters still report unconfigured cleanly.
    }
    if (this.isEmailConfigured() && email) {
      result.email = await this.sendEmail({
        to: email,
        subject: payload.title,
        text: payload.body,
      });
    }
    if (this.isPushConfigured() && tokens.length > 0) {
      result.push = await this.sendPushToTokens(tokens, {
        title: payload.title,
        body: payload.body,
        data: payload.data,
      });
    }
    return result;
  }
}
