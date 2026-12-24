/**
 * Instagram Messaging Service (Meta Instagram Graph API)
 *
 * Sends replies and optional attachments to Instagram Direct threads using
 * the Instagram Business Account ID (INSTAGRAM_BUSINESS_ACCOUNT_ID) when set,
 * falling back to `me`. All calls are fail-closed when the page access token is
 * missing outside automated tests.
 */

import axios from "axios";

export interface InstagramConfigStatus {
  configured: boolean;
  pageAccessTokenConfigured: boolean;
  appSecretConfigured: boolean;
  verifyTokenConfigured: boolean;
  businessAccountConfigured: boolean;
  graphVersion: string;
  messagesEndpointTarget: string;
  webhookPath: string;
}

export function getInstagramGraphVersion(): string {
  return (process.env.INSTAGRAM_GRAPH_VERSION || "v21.0").trim().replace(/^\/+|\/+$/g, "") || "v21.0";
}

export function getInstagramGraphBaseUrl(): string {
  const explicit = (process.env.INSTAGRAM_GRAPH_URL || "").trim().replace(/\/+$/, "");
  if (explicit) return explicit;
  return `https://graph.facebook.com/${getInstagramGraphVersion()}`;
}

export function getInstagramMessagesEndpoint(): string {
  const target =
    (process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID || "").trim() || "me";
  return `${getInstagramGraphBaseUrl()}/${encodeURIComponent(target)}/messages`;
}

export function getInstagramConfigStatus(): InstagramConfigStatus {
  const pageAccessTokenConfigured = Boolean(
    (process.env.INSTAGRAM_PAGE_ACCESS_TOKEN || process.env.META_PAGE_ACCESS_TOKEN || "").trim()
  );
  const appSecretConfigured = Boolean(
    (process.env.INSTAGRAM_APP_SECRET || process.env.META_APP_SECRET || "").trim()
  );
  const verifyTokenConfigured = Boolean(
    (process.env.INSTAGRAM_VERIFY_TOKEN || "").trim()
  );
  const businessAccountConfigured = Boolean(
    (process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID || "").trim()
  );
  return {
    configured:
      pageAccessTokenConfigured &&
      appSecretConfigured &&
      verifyTokenConfigured &&
      businessAccountConfigured,
    pageAccessTokenConfigured,
    appSecretConfigured,
    verifyTokenConfigured,
    businessAccountConfigured,
    graphVersion: getInstagramGraphVersion(),
    messagesEndpointTarget:
      (process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID || "").trim() || "me",
    webhookPath: "/api/instagram/webhook",
  };
}

function getPageAccessToken(): string {
  const token =
    process.env.INSTAGRAM_PAGE_ACCESS_TOKEN ||
    process.env.META_PAGE_ACCESS_TOKEN;
  if (!token) {
    if (process.env.NODE_ENV === "test") {
      return "mock_test_token";
    }
    throw new Error("INSTAGRAM_PAGE_ACCESS_TOKEN is not configured in environment");
  }
  return token;
}

function sanitizeInstagramError(err: any): string {
  const status = err?.response?.status;
  const providerMessage =
    err?.response?.data?.error?.message ||
    err?.response?.data?.error ||
    err?.message ||
    "Instagram API request failed";
  const text = String(providerMessage).replace(/\s+/g, " ").trim().slice(0, 240);
  return status ? `HTTP ${status}: ${text}` : text;
}

async function postInstagramMessage(payload: Record<string, unknown>): Promise<void> {
  if (process.env.NODE_ENV === "test") {
    return; // Skip outbound network calls in test mode
  }
  const token = getPageAccessToken();
  try {
    await axios.post(getInstagramMessagesEndpoint(), payload, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      timeout: 10000,
    });
  } catch (err: any) {
    throw new Error(`Instagram message send failed (${sanitizeInstagramError(err)})`);
  }
}

/**
 * Sends a direct text message to an Instagram user (IGSID).
 */
export async function sendInstagramText(recipientId: string, text: string): Promise<void> {
  const cleanRecipient = String(recipientId || "").trim();
  if (!cleanRecipient) throw new Error("Instagram recipient IGSID is required.");
  // Instagram DM character limit is 1,000 chars per message
  const chunks = splitIntoChunks(text, 950);
  for (const chunk of chunks) {
    await postInstagramMessage({
      recipient: { id: cleanRecipient },
      message: { text: chunk },
    });
  }
}

/**
 * Sends an image attachment (moodboard, floorplan render) directly into an Instagram DM.
 */
export async function sendInstagramImage(recipientId: string, imageUrl: string): Promise<void> {
  const cleanRecipient = String(recipientId || "").trim();
  const cleanUrl = String(imageUrl || "").trim();
  if (!cleanRecipient) throw new Error("Instagram recipient IGSID is required.");
  if (!/^https?:\/\//i.test(cleanUrl)) {
    throw new Error("Instagram image attachment requires a public http(s) image URL.");
  }
  await postInstagramMessage({
    recipient: { id: cleanRecipient },
    message: {
      attachment: {
        type: "image",
        payload: {
          url: cleanUrl,
          is_reusable: true,
        },
      },
    },
  });
}

/**
 * Sends quick reply buttons when supported by the Instagram API; falls back to
 * a plain text prompt if Meta rejects quick replies.
 */
export async function sendInstagramQuickReplies(
  recipientId: string,
  text: string,
  quickReplies: Array<{ title: string; payload: string }>
): Promise<void> {
  const cleanRecipient = String(recipientId || "").trim();
  if (!cleanRecipient) throw new Error("Instagram recipient IGSID is required.");
  const replies = Array.isArray(quickReplies) ? quickReplies.slice(0, 13) : [];
  if (replies.length === 0) {
    await sendInstagramText(cleanRecipient, text);
    return;
  }
  if (process.env.NODE_ENV === "test") return;
  try {
    await postInstagramMessage({
      recipient: { id: cleanRecipient },
      message: {
        text,
        quick_replies: replies.map((q) => ({
          content_type: "text",
          title: q.title.substring(0, 20), // Max 20 chars per Meta spec
          payload: q.payload,
        })),
      },
    });
  } catch {
    // Some Instagram API versions reject quick_replies; degrade to plain text.
    const hint = replies.map((r) => r.title).join(" / ");
    await sendInstagramText(recipientId, `${text}\n${hint}`);
  }
}

function splitIntoChunks(str: string, size: number): string[] {
  if (str.length <= size) return [str];
  const chunks: string[] = [];
  let remaining = str;

  while (remaining.length > 0) {
    if (remaining.length <= size) {
      chunks.push(remaining);
      break;
    }

    // Try to split on newline or space within the window
    let splitIndex = remaining.lastIndexOf("\n", size);
    if (splitIndex < size / 2) {
      splitIndex = remaining.lastIndexOf(" ", size);
    }
    if (splitIndex < size / 2) {
      splitIndex = size; // Fallback to hard cut
    }

    chunks.push(remaining.slice(0, splitIndex).trim());
    remaining = remaining.slice(splitIndex).trim();
  }

  return chunks.filter((c) => c.length > 0);
}
