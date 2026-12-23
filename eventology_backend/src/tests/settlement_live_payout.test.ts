const store: Record<string, Record<string, any>> = {
  settlements: {
    stl_live_1: {
      settlementId: "stl_live_1",
      paymentId: "pay_live_1",
      vendorId: "vnd_live_1",
      status: "approved",
      netAmountPaise: 500000,
      metadata: {},
    },
    stl_live_nobank: {
      settlementId: "stl_live_nobank",
      paymentId: "pay_live_1",
      vendorId: "vnd_live_1",
      status: "approved",
      netAmountPaise: 500000,
      metadata: {},
    },
  },
  payments: {
    pay_live_1: { paymentId: "pay_live_1", status: "paid" },
  },
  vendors: {
    vnd_live_1: {
      vendorId: "vnd_live_1",
      businessName: "Royal Events",
      ownerName: "Royal Events",
      bankAccountHolder: "Royal Events Pvt Ltd",
      accountNumber: "123456789012",
      ifscCode: "HDFC0001234",
      email: "accounts@royal.test",
      phone: "9876543210",
    },
  },
  audit_logs: {},
};

jest.mock("../config/firebase", () => ({
  db: {
    collection: (col: string) => ({
      doc: (id?: string) => ({
        get: async () => ({
          exists: Boolean(store[col]?.[id || ""]),
          data: () => (store[col]?.[id || ""] ? { ...store[col][id || ""] } : undefined),
        }),
        update: async (updates: any) => {
          if (!store[col]?.[id || ""]) throw new Error("not found");
          store[col][id || ""] = { ...store[col][id || ""], ...updates };
        },
        set: async (data: any) => {
          store[col][id || ""] = { ...data };
        },
      }),
      add: async (data: any) => {
        const docId = `${col}_${Object.keys(store[col] || {}).length + 1}`;
        store[col][docId] = data;
        return { id: docId };
      },
      where: () => ({
        limit: () => ({ get: async () => ({ docs: [], empty: true }) }),
      }),
      limit: () => ({ get: async () => ({ docs: [], empty: true }) }),
    }),
  },
}));

import { settlementService } from "../services/settlement_service";

describe("Settlement live RazorpayX disbursement path", () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  afterEach(() => {
    process.env = { ...originalEnv };
    (global as any).fetch = originalFetch;
    store.settlements.stl_live_1 = {
      settlementId: "stl_live_1",
      paymentId: "pay_live_1",
      vendorId: "vnd_live_1",
      status: "approved",
      netAmountPaise: 500000,
      metadata: {},
    };
  });

  it("submits a live payout once, stores provider reference, and stays idempotent", async () => {
    process.env.RAZORPAY_PAYOUT_KEY_ID = "rzp_live_payout_key";
    process.env.RAZORPAY_PAYOUT_KEY_SECRET = "live_payout_secret";
    process.env.RAZORPAYX_SOURCE_ACCOUNT_NUMBER = "src_acc_1";
    const calls: string[] = [];
    (global as any).fetch = jest.fn(async (url: any) => {
      calls.push(String(url));
      if (String(url).endsWith("/contacts")) {
        return new Response(JSON.stringify({ id: "cont_live_1" }), { status: 201 });
      }
      if (String(url).endsWith("/fund_accounts")) {
        return new Response(JSON.stringify({ id: "fa_live_1" }), { status: 201 });
      }
      if (String(url).endsWith("/payouts")) {
        return new Response(
          JSON.stringify({ id: "pout_live_1", status: "queued", utr: "UTR999" }),
          { status: 201 }
        );
      }
      return new Response("not found", { status: 404 });
    });

    const first = await settlementService.executeDisbursement("stl_live_1", {
      uid: "admin_live_1",
      role: "admin",
    });
    expect(first.success).toBe(true);
    expect(first.status).toBe("processing");
    expect(first.disbursementBlocked).toBe(false);
    expect(first.message).toContain("pout_live_1");
    const saved = store.settlements.stl_live_1;
    expect(saved.status).toBe("processing");
    expect(saved.disbursementStatus).toBe("queued");
    expect(saved.payoutReference).toBe("pout_live_1");
    expect(saved.metadata.payoutProvider).toBe("razorpayx");
    expect(saved.metadata.providerPayoutId).toBe("pout_live_1");
    expect(calls).toHaveLength(3);
    expect(Object.keys(store.audit_logs).length).toBeGreaterThan(0);

    // Duplicate request must not create a second transfer.
    const second = await settlementService.executeDisbursement("stl_live_1", {
      uid: "admin_live_1",
      role: "admin",
    });
    expect(second.success).toBe(true);
    expect(second.status).toBe("processing");
    expect(calls).toHaveLength(3);
  });

  it("blocks honestly when vendor bank details are incomplete", async () => {
    process.env.RAZORPAY_PAYOUT_KEY_ID = "rzp_live_payout_key";
    process.env.RAZORPAY_PAYOUT_KEY_SECRET = "live_payout_secret";
    process.env.RAZORPAYX_SOURCE_ACCOUNT_NUMBER = "src_acc_1";
    const fetchMock = jest.fn();
    (global as any).fetch = fetchMock;
    store.vendors.vnd_live_1 = { vendorId: "vnd_live_1", businessName: "No Bank" };
    try {
      const res = await settlementService.executeDisbursement("stl_live_nobank", {
        uid: "admin_live_1",
        role: "admin",
      });
      expect(res.success).toBe(false);
      expect(res.disbursementBlocked).toBe(true);
      expect(res.message).toContain("bank details");
      expect(fetchMock).not.toHaveBeenCalled();
      expect(store.settlements.stl_live_nobank.disbursementStatus).toBe("failed");
    } finally {
      store.vendors.vnd_live_1 = {
        vendorId: "vnd_live_1",
        businessName: "Royal Events",
        ownerName: "Royal Events",
        bankAccountHolder: "Royal Events Pvt Ltd",
        accountNumber: "123456789012",
        ifscCode: "HDFC0001234",
        email: "accounts@royal.test",
        phone: "9876543210",
      };
    }
  });
});
