import { NotificationDeliveryService } from "../services/notification_delivery_service";

describe("NotificationDeliveryService email adapter", () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  afterEach(() => {
    process.env = { ...originalEnv };
    (global as any).fetch = originalFetch;
  });

  it("reports unconfigured without making a network call", async () => {
    delete process.env.RESEND_API_KEY;
    const fetchMock = jest.fn();
    (global as any).fetch = fetchMock;
    const res = await NotificationDeliveryService.sendEmail({
      to: "owner@example.com",
      subject: "Test",
      text: "Hello",
    });
    expect(res.delivered).toBe(false);
    expect(res.error).toContain("not configured");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends email through Resend when configured and reports failures honestly", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    process.env.NOTIFICATION_EMAIL_FROM = "Eventalogy <alerts@eventology.test>";
    const fetchMock = jest.fn(async (url: any, init: any) => {
      expect(String(url)).toBe("https://api.resend.com/emails");
      expect(init.headers.Authorization).toBe("Bearer re_test_key");
      const body = JSON.parse(init.body);
      expect(body.to).toEqual(["owner@example.com"]);
      expect(body.subject).toBe("Booking update");
      return new Response(JSON.stringify({ id: "email_123" }), { status: 200 });
    });
    (global as any).fetch = fetchMock;
    const ok = await NotificationDeliveryService.sendEmail({
      to: "owner@example.com",
      subject: "Booking update",
      text: "Your booking was confirmed.",
    });
    expect(ok).toMatchObject({ channel: "email", delivered: true, provider: "resend" });

    (global as any).fetch = jest.fn(async () =>
      new Response(JSON.stringify({ message: "Daily sending quota exceeded" }), {
        status: 429,
      })
    );
    const failed = await NotificationDeliveryService.sendEmail({
      to: "owner@example.com",
      subject: "Booking update",
      text: "Your booking was confirmed.",
    });
    expect(failed.delivered).toBe(false);
    expect(failed.error).toContain("quota exceeded");
  });

  it("exposes safe configuration status without leaking secrets", () => {
    process.env.RESEND_API_KEY = "re_secret_value";
    delete process.env.WHATSAPP_ACCESS_TOKEN;
    delete process.env.INSTAGRAM_PAGE_ACCESS_TOKEN;
    const status = NotificationDeliveryService.status();
    expect(status.email.configured).toBe(true);
    expect(status.whatsapp.configured).toBe(false);
    expect(JSON.stringify(status)).not.toContain("re_secret_value");
  });
});
