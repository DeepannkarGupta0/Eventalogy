import crypto from "crypto";
import {
  PaymentProviderError,
  PaymentProviderNotConfiguredError,
  PaymentProviderService,
} from "../services/payment_provider_service";

describe("PaymentProviderService live adapters", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("fails closed for RazorpayX payouts when credentials or source account are absent", async () => {
    delete process.env.RAZORPAY_PAYOUT_KEY_ID;
    delete process.env.RAZORPAY_PAYOUT_KEY_SECRET;
    delete process.env.RAZORPAYX_SOURCE_ACCOUNT_NUMBER;
    delete process.env.RAZORPAY_PAYOUT_ACCOUNT_NUMBER;
    const provider = new PaymentProviderService({ fetchImpl: jest.fn() as any });
    expect(provider.isPayoutConfigured()).toBe(false);
    await expect(
      provider.createPayout({
        settlementId: "stl_1",
        vendorId: "v1",
        vendorName: "Vendor",
        amountPaise: 10000,
        currency: "INR",
        referenceId: "stl_1",
        narration: "Settlement",
        accountHolderName: "Vendor",
        accountNumber: "1234567890",
        ifscCode: "HDFC0001234",
      })
    ).rejects.toBeInstanceOf(PaymentProviderNotConfiguredError);
  });

  it("creates a live RazorpayX payout through contact -> fund account -> payout APIs", async () => {
    process.env.RAZORPAY_PAYOUT_KEY_ID = "rzp_live_payout_key";
    process.env.RAZORPAY_PAYOUT_KEY_SECRET = "live_payout_secret";
    process.env.RAZORPAYX_SOURCE_ACCOUNT_NUMBER = "source_acc_001";
    process.env.RAZORPAYX_BASE_URL = "https://payouts.example.test/v1";

    const calls: Array<{ url: string; init: any }> = [];
    const mockFetch = jest.fn(async (url: any, init: any) => {
      calls.push({ url: String(url), init });
      const u = String(url);
      if (u.endsWith("/contacts")) {
        return new Response(JSON.stringify({ id: "cont_123" }), { status: 201 });
      }
      if (u.endsWith("/fund_accounts")) {
        return new Response(JSON.stringify({ id: "fa_456" }), { status: 201 });
      }
      if (u.endsWith("/payouts")) {
        return new Response(
          JSON.stringify({ id: "pout_789", status: "queued", utr: "UTR001" }),
          { status: 201 }
        );
      }
      return new Response("not found", { status: 404 });
    });

    const provider = new PaymentProviderService({ fetchImpl: mockFetch as any });
    expect(provider.isPayoutConfigured()).toBe(true);
    const result = await provider.createPayout({
      settlementId: "stl_live_1",
      vendorId: "vnd_live_1",
      vendorName: "Royal Catering",
      amountPaise: 500000,
      currency: "INR",
      referenceId: "stl_live_1",
      narration: "Settlement stl_live_1",
      accountHolderName: "Royal Catering",
      accountNumber: "123456789012",
      ifscCode: "HDFC0001234",
    });

    expect(result.payoutId).toBe("pout_789");
    expect(result.status).toBe("queued");
    expect(result.utr).toBe("UTR001");
    expect(result.contactId).toBe("cont_123");
    expect(result.fundAccountId).toBe("fa_456");
    expect(calls).toHaveLength(3);
    expect(calls[0].url).toBe("https://payouts.example.test/v1/contacts");
    expect(calls[1].url).toBe("https://payouts.example.test/v1/fund_accounts");
    expect(calls[2].url).toBe("https://payouts.example.test/v1/payouts");
    expect(calls[0].init.headers.Authorization).toBe(
      `Basic ${Buffer.from("rzp_live_payout_key:live_payout_secret").toString("base64")}`
    );
    const payoutBody = JSON.parse(calls[2].init.body);
    expect(payoutBody.account_number).toBe("source_acc_001");
    expect(payoutBody.fund_account_id).toBe("fa_456");
    expect(payoutBody.amount).toBe(500000);
    expect(payoutBody.currency).toBe("INR");
    expect(calls[2].init.headers["X-Payout-Idempotency"]).toContain("stl_live_1");
  });

  it("surfaces provider rejection messages without returning success", async () => {
    process.env.RAZORPAY_PAYOUT_KEY_ID = "rzp_live_payout_key";
    process.env.RAZORPAY_PAYOUT_KEY_SECRET = "live_payout_secret";
    process.env.RAZORPAYX_SOURCE_ACCOUNT_NUMBER = "source_acc_001";
    const mockFetch = jest.fn(async () =>
      new Response(
        JSON.stringify({ error: { description: "Insufficient payout balance" } }),
        { status: 400 }
      )
    );
    const provider = new PaymentProviderService({ fetchImpl: mockFetch as any });
    await expect(
      provider.createPayout({
        settlementId: "stl_live_fail",
        vendorId: "vnd_live_1",
        vendorName: "Vendor",
        amountPaise: 500000,
        currency: "INR",
        referenceId: "stl_live_fail",
        narration: "Settlement",
        accountHolderName: "Vendor",
        accountNumber: "123456789012",
        ifscCode: "HDFC0001234",
      })
    ).rejects.toMatchObject({ code: "PAYOUT_PROVIDER_REJECTED" });
  });

  it("creates a live Razorpay refund and rejects missing payment IDs", async () => {
    process.env.RAZORPAY_KEY_ID = "rzp_live_payments";
    process.env.RAZORPAY_KEY_SECRET = "live_payment_secret";
    process.env.RAZORPAY_API_BASE_URL = "https://api.razorpay.test/v1";
    const mockFetch = jest.fn(async (url: any, init: any) => {
      expect(String(url)).toBe("https://api.razorpay.test/v1/payments/pay_live_1/refund");
      const body = JSON.parse(init.body);
      expect(body.amount).toBe(250000);
      expect(body.receipt).toBe("req_live_1");
      return new Response(
        JSON.stringify({ id: "rfnd_live_1", status: "processed", amount: 250000 }),
        { status: 200 }
      );
    });
    const provider = new PaymentProviderService({ fetchImpl: mockFetch as any });
    expect(provider.isRefundConfigured()).toBe(true);
    const res = await provider.createRefund({
      paymentId: "pay_live_1",
      amountPaise: 250000,
      requestId: "req_live_1",
      bookingId: "bk_1",
    });
    expect(res.refundId).toBe("rfnd_live_1");
    expect(res.status).toBe("processed");
    await expect(
      provider.createRefund({
        paymentId: "",
        amountPaise: 250000,
        requestId: "req_live_2",
        bookingId: "bk_1",
      })
    ).rejects.toBeInstanceOf(PaymentProviderError);
  });

  it("verifies RazorpayX webhook signatures in constant-time and fails closed without secret", () => {
    const provider = new PaymentProviderService();
    const raw = JSON.stringify({ event: "payout.processed" });
    process.env.RAZORPAYX_WEBHOOK_SECRET = "payout_webhook_secret";
    const sig = crypto.createHmac("sha256", "payout_webhook_secret").update(raw).digest("hex");
    expect(provider.verifyPayoutWebhookSignature(raw, sig)).toBe(true);
    expect(provider.verifyPayoutWebhookSignature(raw, "deadbeef")).toBe(false);
    delete process.env.RAZORPAYX_WEBHOOK_SECRET;
    expect(provider.verifyPayoutWebhookSignature(raw, sig)).toBe(false);
  });
});
