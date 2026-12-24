import {
  getInstagramConfigStatus,
  getInstagramMessagesEndpoint,
} from "../services/instagram_messaging_service";
import { buildStudioLink } from "../utils/studio_links";

describe("Instagram service configuration", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("reports unconfigured when Instagram credentials are missing", () => {
    delete process.env.INSTAGRAM_PAGE_ACCESS_TOKEN;
    delete process.env.META_PAGE_ACCESS_TOKEN;
    delete process.env.INSTAGRAM_APP_SECRET;
    delete process.env.META_APP_SECRET;
    delete process.env.INSTAGRAM_VERIFY_TOKEN;
    delete process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID;
    const status = getInstagramConfigStatus();
    expect(status.configured).toBe(false);
    expect(status.pageAccessTokenConfigured).toBe(false);
    expect(status.appSecretConfigured).toBe(false);
    expect(status.verifyTokenConfigured).toBe(false);
    expect(status.businessAccountConfigured).toBe(false);
    expect(status.webhookPath).toBe("/api/instagram/webhook");
  });

  it("reports configured only when token, app secret, verify token and account id exist", () => {
    process.env.INSTAGRAM_PAGE_ACCESS_TOKEN = "page-token";
    process.env.INSTAGRAM_APP_SECRET = "app-secret";
    process.env.INSTAGRAM_VERIFY_TOKEN = "verify-token";
    process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID = "17841400000000000";
    process.env.INSTAGRAM_GRAPH_VERSION = "v21.0";
    const status = getInstagramConfigStatus();
    expect(status.configured).toBe(true);
    expect(status.businessAccountConfigured).toBe(true);
    expect(status.messagesEndpointTarget).toBe("17841400000000000");
    expect(getInstagramMessagesEndpoint()).toBe(
      "https://graph.facebook.com/v21.0/17841400000000000/messages"
    );
  });

  it("falls back to me endpoint when account id is missing", () => {
    delete process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID;
    delete process.env.INSTAGRAM_GRAPH_URL;
    process.env.INSTAGRAM_GRAPH_VERSION = "v21.0";
    expect(getInstagramMessagesEndpoint()).toBe(
      "https://graph.facebook.com/v21.0/me/messages"
    );
  });

  it("builds hash-routed studio links for channel hand-offs", () => {
    process.env.EVENTOLOGY_APP_URL = "https://eventology-website.vercel.app/studio";
    expect(buildStudioLink("/connectors")).toBe(
      "https://eventology-website.vercel.app/studio/index.html#/connectors"
    );
    expect(buildStudioLink("/link-whatsapp", { code: "LNK-WH-1" })).toBe(
      "https://eventology-website.vercel.app/studio/index.html#/link-whatsapp?code=LNK-WH-1"
    );
    expect(
      buildStudioLink("/my-events/evt%201")
    ).toBe("https://eventology-website.vercel.app/studio/index.html#/my-events/evt%201");
  });
});
