import { PlanApprovalService } from "../services/plan_approval_service";

type Store = Record<string, Record<string, any>>;
const store: Store = {};

function clone(v: any): any {
  return v == null ? v : JSON.parse(JSON.stringify(v));
}

function makeDocRef(col: string, id: string) {
  return {
    __col: col,
    id,
    get: async () => ({
      exists: Boolean(store[col]?.[id]),
      id,
      data: () => clone(store[col]?.[id]),
    }),
    set: async (data: any, opts?: { merge?: boolean }) => {
      store[col] = store[col] || {};
      store[col][id] = opts?.merge
        ? { ...(store[col][id] || {}), ...clone(data) }
        : clone(data);
    },
    update: async (updates: any) => {
      if (!store[col]?.[id]) throw new Error(`Missing ${col}/${id}`);
      store[col][id] = { ...store[col][id], ...clone(updates) };
    },
  };
}

class MockQuery {
  private filters: Array<[string, any]> = [];
  constructor(private col: string) {}
  where(field: string, _op: string, value: any) {
    this.filters.push([field, value]);
    return this;
  }
  limit(_n: number) {
    return this;
  }
  async get() {
    const docs = Object.entries(store[this.col] || {})
      .filter(([, data]) =>
        this.filters.every(([field, value]) => data[field] === value)
      )
      .map(([id, data]) => ({
        id,
        data: () => clone(data),
        exists: true,
      }));
    return { docs, empty: docs.length === 0 };
  }
}

let idCounter = 0;

jest.mock("../config/firebase", () => ({
  db: {
    collection: (col: string) => {
      const query = new MockQuery(col);
      return Object.assign(query, {
        doc: (id?: string) => makeDocRef(col, id || `${col}_${++idCounter}`),
        add: async (data: any) => {
          const id = `${col}_${++idCounter}`;
          store[col] = store[col] || {};
          store[col][id] = clone(data);
          return makeDocRef(col, id);
        },
      });
    },
    runTransaction: async (cb: any) => {
      const tx = {
        set: (ref: any, data: any) => {
          store[colOf(ref)] = store[colOf(ref)] || {};
          store[colOf(ref)][ref.id] = clone(data);
        },
        update: (ref: any, data: any) => {
          store[colOf(ref)][ref.id] = {
            ...store[colOf(ref)][ref.id],
            ...clone(data),
          };
        },
      };
      return cb(tx);
    },
  },
}));

// Map doc ref -> collection name for the transaction mock.
function colOf(ref: any): string {
  return ref.__col;
}

jest.mock("../graph", () => ({ eventologyAgentApp: {} }));

const baseState = {
  workflowId: "wf-1",
  conversationId: "conv-1",
  userId: "cust-1",
  eventPlan: { title: "Mehta Wedding", layoutMode: "banquet" },
  budgetBreakdown: { totalEstimatedCost: 850000 },
  eventRequirements: {
    eventType: "Wedding",
    city: "Raipur",
    dateStr: "2027-02-14",
    guestCount: 300,
    budgetStr: "900000",
  },
  selectedVenueId: "venue-1",
  candidateVenues: [{ venueId: "venue-1", name: "Grand Palace", city: "Raipur" }],
  selectedVendorIds: ["vendor-1", "vendor-2"],
  candidateVendors: [
    { vendorId: "vendor-1", name: "Royal Clicks", serviceCategory: "Photography" },
    { vendorId: "vendor-2", name: "Elite Catering", serviceCategory: "Catering" },
  ],
  pendingApprovals: [
    {
      recommendedVenueId: "venue-1",
      recommendedVenueName: "Grand Palace",
      recommendedVendors: [
        { vendorId: "vendor-1", name: "Royal Clicks", serviceCategory: "Photography" },
      ],
    },
  ],
  recommendations: [
    { type: "vendor", entityId: "vendor-2", name: "Elite Catering", serviceCategory: "Catering" },
  ],
};

describe("Plan approval gate", () => {
  beforeEach(() => {
    for (const key of Object.keys(store)) delete store[key];
    idCounter = 0;
  });

  it("submits a pending admin approval with venue and vendor candidates", async () => {
    const record = await PlanApprovalService.submitFromState("cust-1", { ...baseState, eventRequirements: { city: "Raipur" } }, {});
    expect(record.status).toBe("pending_admin_approval");
    expect(record.customerId).toBe("cust-1");
    expect(record.candidates.map((c) => `${c.type}:${c.entityId}`).sort()).toEqual([
      "vendor:vendor-1",
      "vendor:vendor-2",
      "venue:venue-1",
    ]);
    expect(record.planSummary.title).toBe("Mehta Wedding");
    expect(record.planSummary.estimatedCost).toBe(850000);

    // Second call reuses the pending request.
    const again = await PlanApprovalService.submitFromState("cust-1", baseState, {});
    expect(again.approvalId).toBe(record.approvalId);
  });

  it("refuses submissions with no plan data", async () => {
    await expect(
      PlanApprovalService.submitFromState("cust-1", { ...baseState, eventPlan: null }, {})
    ).rejects.toMatchObject({ code: "PLAN_NOT_READY", status: 409 });
  });

  it("refuses submissions with no matched venue or vendor", async () => {
    await expect(
      PlanApprovalService.submitFromState(
        "cust-1",
        {
          ...baseState,
          selectedVenueId: null,
          selectedVendorIds: [],
          candidateVenues: [],
          candidateVendors: [],
          pendingApprovals: [],
          recommendations: [],
        },
        {}
      )
    ).rejects.toMatchObject({ code: "PLAN_NO_MATCHES", status: 422 });
  });

  it("allows only admins to approve or list approvals", async () => {
    const record = await PlanApprovalService.submitFromState("cust-1", baseState, {});
    await expect(
      PlanApprovalService.approveAndDispatch(record.approvalId, { uid: "cust-1", role: "user" })
    ).rejects.toMatchObject({ code: "PLAN_APPROVAL_ADMIN_REQUIRED", status: 403 });
    await expect(
      PlanApprovalService.listForAdmin({ uid: "cust-1", role: "user" })
    ).rejects.toMatchObject({ status: 403 });
  });

  it("one admin approval dispatches enquiries and notifications to all matched partners", async () => {
    const record = await PlanApprovalService.submitFromState("cust-1", baseState, { note: "Please check" });
    const approved = await PlanApprovalService.approveAndDispatch(record.approvalId, {
      uid: "admin-1",
      role: "admin",
    }, "Looks good");

    expect(approved.status).toBe("approved");
    expect(approved.reviewedBy).toBe("admin-1");
    expect(approved.dispatchedEnquiryIds).toHaveLength(3);
    expect(approved.eventId).toBeTruthy();

    const enquiries = Object.values(store.enquiries || {});
    expect(enquiries).toHaveLength(3);
    expect(enquiries.every((e) => e.eventId === approved.eventId)).toBe(true);
    expect(enquiries.every((e) => e.approvalRequestId === record.approvalId)).toBe(true);
    expect(enquiries.every((e) => e.adminApproved === true)).toBe(true);
    expect(enquiries.map((e) => e.venueId).filter(Boolean)).toEqual(["venue-1"]);
    expect(enquiries.map((e) => e.vendorId).filter(Boolean).sort()).toEqual([
      "vendor-1",
      "vendor-2",
    ]);

    const notifications = Object.values(store.notifications || {});
    expect(notifications.length).toBeGreaterThanOrEqual(3);
    expect(Object.keys(store.events || {})).toHaveLength(1);

    const auditEntries = Object.values(store.audit_logs || {});
    expect(auditEntries.some((a) => a.action === "plan_approval_approved_and_dispatched")).toBe(true);

    // Idempotent: approving again returns the approved record with no duplicates.
    const again = await PlanApprovalService.approveAndDispatch(record.approvalId, {
      uid: "admin-1",
      role: "admin",
    });
    expect(again.status).toBe("approved");
    expect(Object.values(store.enquiries || {})).toHaveLength(3);
  });

  it("rejects a plan and blocks later approval of the same request", async () => {
    const record = await PlanApprovalService.submitFromState("cust-1", baseState, {});
    const rejected = await PlanApprovalService.reject(
      record.approvalId,
      { uid: "admin-1", role: "admin" },
      "Reduce budget"
    );
    expect(rejected.status).toBe("rejected");
    expect(Object.values(store.enquiries || {})).toHaveLength(0);
    await expect(
      PlanApprovalService.approveAndDispatch(record.approvalId, { uid: "admin-1", role: "admin" })
    ).rejects.toMatchObject({ code: "PLAN_APPROVAL_REJECTED", status: 409 });
  });
});
