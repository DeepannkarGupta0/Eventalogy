import { AnalyticsService } from "../services/analytics_service";

const eventsStore: Record<string, any> = {};
let counter = 0;

class Query {
  private filters: Array<[string, any]> = [];
  constructor(private col: string) {}
  where(field: string, op: string, value: any) {
    // The summary query filters by createdAt >= since. In this in-memory mock
    // FieldValue.serverTimestamp() is a sentinel, so skip that time filter.
    if (field !== "createdAt") this.filters.push([field, value]);
    void op;
    return this;
  }
  limit(_n: number) {
    return this;
  }
  async get() {
    const docs = Object.entries(eventsStore)
      .filter(([, data]) => this.filters.every(([f, v]) => data[f] === v))
      .map(([id, data]) => ({ id, data: () => data }));
    return { docs };
  }
}

jest.mock("../config/firebase", () => ({
  db: {
    collection: (col: string) => {
      const q = new Query(col);
      return Object.assign(q, {
        doc: (id?: string) => {
          const docId = id || `${col}_${++counter}`;
          return {
            id: docId,
            set: async (data: any) => {
              if (col === "analytics_events") eventsStore[docId] = data;
            },
          };
        },
      });
    },
  },
}));

describe("AnalyticsService", () => {
  beforeEach(() => {
    for (const key of Object.keys(eventsStore)) delete eventsStore[key];
  });

  it("validates event names and normalizes events", async () => {
    await expect(AnalyticsService.record({ name: "" })).rejects.toMatchObject({
      code: "ANALYTICS_EVENT_REQUIRED",
      status: 400,
    });
    const res = await AnalyticsService.record({
      name: "Page View!",
      surface: "website",
      page: "/browse",
      sessionId: "s1",
      properties: { label: "x".repeat(500), bad: { nested: true }, count: 2 },
    });
    expect(res.id).toBeTruthy();
    const stored = Object.values(eventsStore)[0];
    expect(stored.name).toBe("page_view_");
    expect(stored.properties.label).toHaveLength(200);
    expect(stored.properties.bad).toBeUndefined();
    expect(stored.properties.count).toBe(2);
  });

  it("aggregates totals, pages, surfaces, daily counts and funnel", async () => {
    await AnalyticsService.record({
      name: "page_view",
      surface: "website",
      page: "/browse",
      sessionId: "s1",
    });
    await AnalyticsService.record({
      name: "page_view",
      surface: "website",
      page: "/browse",
      sessionId: "s1",
    });
    await AnalyticsService.record({
      name: "plan_submitted",
      surface: "web_app",
      page: "/ai-chat",
      sessionId: "s2",
    });
    await AnalyticsService.record({
      name: "plan_approved",
      surface: "backend",
      page: "/admin/plan-approvals",
      sessionId: "s3",
    });

    const summary = await AnalyticsService.summary(7);
    expect(summary.totalEvents).toBe(4);
    expect(summary.uniqueSessions).toBe(3);
    expect(summary.pageViews).toBe(2);
    expect(summary.topPages[0]).toEqual({ key: "/browse", count: 2 });
    expect(summary.bySurface.website).toBe(2);
    expect(summary.funnel.plan_submitted).toBe(1);
    expect(summary.funnel.plan_approved).toBe(1);
    expect(summary.funnel.enquiry_sent).toBe(0);
  });
});
