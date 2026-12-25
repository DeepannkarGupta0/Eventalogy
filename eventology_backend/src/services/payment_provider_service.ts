/**
 * Live payment provider adapters (RazorpayX payouts and Razorpay refunds).
 *
 * Fail closed: every credential is read from the environment at call time.
 * Nothing here simulates a live transfer. When credentials are absent or
 * incomplete, callers get a typed `PaymentProviderNotConfiguredError` and
 * existing services keep their `payout_not_configured` boundary.
 */

export interface ProviderRequestOptions {
  idempotencyKey?: string;
}

export interface RazorpayXPayoutInput {
  settlementId: string;
  vendorId: string;
  vendorName: string;
  amountPaise: number;
  currency: "INR";
  referenceId: string;
  narration: string;
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  email?: string;
  phone?: string;
  vendorBankName?: string;
}

export interface RazorpayXPayoutResult {
  payoutId: string;
  status: string;
  utr?: string | null;
  contactId?: string;
  fundAccountId?: string;
  rawStatus?: string;
}

export interface RazorpayRefundInput {
  paymentId: string;
  amountPaise: number;
  requestId: string;
  bookingId: string;
  notes?: Record<string, string>;
}

export interface RazorpayRefundResult {
  refundId: string;
  status: string;
  amountPaise?: number;
  rawStatus?: string;
}

export class PaymentProviderError extends Error {
  readonly code: string;
  readonly httpStatus?: number;
  constructor(message: string, code = "PAYMENT_PROVIDER_ERROR", httpStatus?: number) {
    super(message);
    this.name = "PaymentProviderError";
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export class PaymentProviderNotConfiguredError extends PaymentProviderError {
  constructor(message: string) {
    super(message, "payout_not_configured");
    this.name = "PaymentProviderNotConfiguredError";
  }
}

type FetchImpl = typeof fetch;

function basicAuth(keyId: string, keySecret: string): string {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`, "utf8").toString("base64")}`;
}

function sanitizeProviderMessage(text: string, max = 300): string {
  return text.replace(/\s+/g, " ").trim().slice(0, max);
}

async function readJsonSafe(res: Response): Promise<any> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export class PaymentProviderService {
  private readonly fetchImpl?: FetchImpl;

  constructor(options: { fetchImpl?: FetchImpl } = {}) {
    this.fetchImpl = options.fetchImpl;
  }

  private fetcher(): FetchImpl {
    return this.fetchImpl ?? fetch;
  }

  // ─── RazorpayX Payouts ────────────────────────────────────────────────────

  private getPayoutConfig(): {
    keyId: string;
    keySecret: string;
    sourceAccountNumber: string;
    baseUrl: string;
  } | null {
    const keyId = (process.env.RAZORPAY_PAYOUT_KEY_ID || "").trim();
    const keySecret = (process.env.RAZORPAY_PAYOUT_KEY_SECRET || "").trim();
    const sourceAccountNumber = (
      process.env.RAZORPAYX_SOURCE_ACCOUNT_NUMBER ||
      process.env.RAZORPAY_PAYOUT_ACCOUNT_NUMBER ||
      ""
    ).trim();
    if (!keyId || !keySecret || !sourceAccountNumber) return null;
    if (keyId === "TEST_KEY_ID" || keyId.toLowerCase().includes("test")) return null;
    return {
      keyId,
      keySecret,
      sourceAccountNumber,
      baseUrl: (process.env.RAZORPAYX_BASE_URL || "https://api.razorpay.com/v1").replace(/\/+$/, ""),
    };
  }

  public isPayoutConfigured(): boolean {
    return this.getPayoutConfig() !== null;
  }

  private async payoutRequest(
    path: string,
    body: Record<string, unknown>,
    headers: Record<string, string> = {}
  ): Promise<any> {
    const config = this.getPayoutConfig();
    if (!config) {
      throw new PaymentProviderNotConfiguredError(
        "RazorpayX payout credentials or source account number are not configured."
      );
    }
    const res = await this.fetcher()(`${config.baseUrl}${path}`, {
      method: "POST",
      headers: {
        Authorization: basicAuth(config.keyId, config.keySecret),
        "Content-Type": "application/json",
        ...headers,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });
    const data = await readJsonSafe(res);
    if (!res.ok) {
      const errMsg =
        data?.error?.description ||
        data?.error?.message ||
        data?.message ||
        sanitizeProviderMessage(JSON.stringify(data ?? {})) ||
        `RazorpayX returned HTTP ${res.status}`;
      throw new PaymentProviderError(
        `RazorpayX request failed (${res.status}): ${sanitizeProviderMessage(String(errMsg))}`,
        "PAYOUT_PROVIDER_REJECTED",
        res.status
      );
    }
    return data ?? {};
  }

  public async createPayout(input: RazorpayXPayoutInput): Promise<RazorpayXPayoutResult> {
    const config = this.getPayoutConfig();
    if (!config) {
      throw new PaymentProviderNotConfiguredError(
        "Real-money payout blocked: RazorpayX credentials and source account number are not configured."
      );
    }
    if (!Number.isInteger(input.amountPaise) || input.amountPaise <= 0) {
      throw new PaymentProviderError("Payout amount must be a positive integer in paise.", "INVALID_PAYOUT_AMOUNT");
    }
    if (!input.accountNumber || !input.ifscCode || !input.accountHolderName) {
      throw new PaymentProviderError(
        "Vendor bank account number, IFSC code and account holder name are required for a live payout.",
        "PAYOUT_BANK_DETAILS_INCOMPLETE"
      );
    }

    const safeRef = String(input.referenceId || input.settlementId).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40);
    const contact = await this.payoutRequest("/contacts", {
      name: input.vendorName.slice(0, 120),
      email: (input.email || `vendor-${input.vendorId}@eventalogy.com`).slice(0, 200),
      contact: (input.phone || "9999999999").replace(/[^0-9+]/g, "").slice(0, 15) || "9999999999",
      type: "vendor",
      reference_id: `vendor_${hashKey(input.vendorId)}`,
      notes: { vendorId: input.vendorId, settlementId: input.settlementId },
    });
    const contactId = contact?.id ? String(contact.id) : "";
    if (!contactId) {
      throw new PaymentProviderError("RazorpayX contact creation did not return an id.", "PAYOUT_CONTACT_FAILED");
    }

    const fundAccount = await this.payoutRequest("/fund_accounts", {
      contact_id: contactId,
      account_type: "bank_account",
      bank_account: {
        name: input.accountHolderName.slice(0, 120),
        ifsc: input.ifscCode.toUpperCase().slice(0, 11),
        account_number: input.accountNumber,
      },
    });
    const fundAccountId = fundAccount?.id ? String(fundAccount.id) : "";
    if (!fundAccountId) {
      throw new PaymentProviderError("RazorpayX fund account creation did not return an id.", "PAYOUT_FUND_ACCOUNT_FAILED");
    }

    const payout = await this.payoutRequest(
      "/payouts",
      {
        account_number: config.sourceAccountNumber,
        fund_account_id: fundAccountId,
        amount: input.amountPaise,
        currency: input.currency || "INR",
        mode: (process.env.RAZORPAYX_PAYOUT_MODE || "IMPS").toUpperCase(),
        purpose: "payout",
        queue_if_low_balance: true,
        reference_id: safeRef,
        narration: input.narration.slice(0, 30),
        notes: { settlementId: input.settlementId, vendorId: input.vendorId },
      },
      { "X-Payout-Idempotency": `${safeRef}-${input.amountPaise}` }
    );

    const payoutId = payout?.id ? String(payout.id) : "";
    if (!payoutId) {
      throw new PaymentProviderError("RazorpayX payout creation did not return an id.", "PAYOUT_CREATE_FAILED");
    }
    return {
      payoutId,
      status: String(payout.status || "queued"),
      utr: payout.utr ? String(payout.utr) : null,
      contactId,
      fundAccountId,
      rawStatus: payout.status ? String(payout.status) : undefined,
    };
  }

  public verifyPayoutWebhookSignature(rawBody: string, signature: string): boolean {
    const secret = (process.env.RAZORPAYX_WEBHOOK_SECRET || "").trim();
    if (!secret || !rawBody || !signature) return false;
    try {
      const crypto = require("crypto") as typeof import("crypto");
      const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
      if (expected.length !== signature.length) return false;
      return crypto.timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(signature, "utf8"));
    } catch {
      return false;
    }
  }

  // ─── Razorpay Payment Refunds ─────────────────────────────────────────────

  private getRefundConfig(): { keyId: string; keySecret: string; baseUrl: string } | null {
    const keyId = (process.env.RAZORPAY_KEY_ID || "").trim();
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
    if (!keyId || !keySecret) return null;
    if (keyId === "TEST_KEY_ID" || keyId === "TEST_KEY_SECRET" || keyId.toLowerCase().includes("test")) {
      return null;
    }
    return {
      keyId,
      keySecret,
      baseUrl: (process.env.RAZORPAY_API_BASE_URL || "https://api.razorpay.com/v1").replace(/\/+$/, ""),
    };
  }

  public isRefundConfigured(): boolean {
    return this.getRefundConfig() !== null;
  }

  public async createRefund(input: RazorpayRefundInput): Promise<RazorpayRefundResult> {
    const config = this.getRefundConfig();
    if (!config) {
      throw new PaymentProviderNotConfiguredError(
        "Live payment gateway refunds are not configured."
      );
    }
    if (!input.paymentId) {
      throw new PaymentProviderError("Razorpay payment id is required for a live refund.", "REFUND_PAYMENT_MISSING");
    }
    if (!Number.isInteger(input.amountPaise) || input.amountPaise <= 0) {
      throw new PaymentProviderError("Refund amount must be a positive integer in paise.", "INVALID_REFUND_AMOUNT");
    }
    const res = await this.fetcher()(
      `${config.baseUrl}/payments/${encodeURIComponent(input.paymentId)}/refund`,
      {
        method: "POST",
        headers: {
          Authorization: basicAuth(config.keyId, config.keySecret),
          "Content-Type": "application/json",
          "X-Refund-Idempotency": input.requestId.slice(0, 40),
        },
        body: JSON.stringify({
          amount: input.amountPaise,
          speed: process.env.RAZORPAY_REFUND_SPEED || "normal",
          receipt: input.requestId.slice(0, 40),
          notes: {
            requestId: input.requestId,
            bookingId: input.bookingId,
            ...(input.notes || {}),
          },
        }),
        signal: AbortSignal.timeout(30000),
      }
    );
    const data = await readJsonSafe(res);
    if (!res.ok) {
      const errMsg =
        data?.error?.description ||
        data?.error?.message ||
        data?.error?.reason ||
        data?.message ||
        `Razorpay refund failed with HTTP ${res.status}`;
      throw new PaymentProviderError(
        `Razorpay refund rejected (${res.status}): ${sanitizeProviderMessage(String(errMsg))}`,
        "REFUND_PROVIDER_REJECTED",
        res.status
      );
    }
    const refundId = data?.id ? String(data.id) : "";
    if (!refundId) {
      throw new PaymentProviderError("Razorpay refund did not return a refund id.", "REFUND_CREATE_FAILED");
    }
    return {
      refundId,
      status: String(data.status || "created"),
      amountPaise: typeof data.amount === "number" ? data.amount : undefined,
      rawStatus: data.status ? String(data.status) : undefined,
    };
  }
}

function hashKey(value: string): string {
  const crypto = require("crypto") as typeof import("crypto");
  return crypto.createHash("sha256").update(value).digest("hex").slice(0, 16);
}

export const paymentProviderService = new PaymentProviderService();
