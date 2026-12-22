import { createDefaultGraphState } from "../graph/state";
import { availabilityAgentNode } from "../agents/availability_agent";
import { searchVenuesTool } from "../tools/venues";
import { searchVendorsByServiceTool } from "../tools/vendors";

function matchesFilter(doc: any, field: string, op: string, value: any): boolean {
  const dv = doc[field];
  if (op === "==") return dv === value;
  if (op === "array-contains") return Array.isArray(dv) && dv.includes(value);
  if (op === "array-contains-any") return Array.isArray(dv) && Array.isArray(value) && dv.some((x) => value.includes(x));
  return true;
}

var mockDbData: Record<string, any[]> = {};

function makeQuery(collectionName: string, filters: Array<[string, string, any]> = [], limitCount?: number) {
  return {
    where(field: string, op: string, value: any) {
      return makeQuery(collectionName, [...filters, [field, op, value]], limitCount);
    },
    limit(n: number) {
      return makeQuery(collectionName, filters, n);
    },
    async get() {
      const rows = (mockDbData[collectionName] ?? []).filter((d) =>
        filters.every(([field, op, value]) => matchesFilter(d, field, op, value))
      );
      const finalRows = limitCount !== undefined ? rows.slice(0, limitCount) : rows;
      return {
        docs: finalRows.map((d) => ({ id: d._id, data: () => d })),
      };
    },
  };
}

jest.mock("../config/firebase", () => ({
  db: {
    collection: (name: string) => makeQuery(name),
  },
}));

jest.mock("../services/agent_log_service", () => ({
  logAgentAction: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../services/availability_service", () => ({
  availabilityService: { checkAvailability: jest.fn() },
}));

jest.mock("../llm/provider", () => ({
  getLLMProvider: jest.fn(() => {
    throw new Error("LLM must not be called by deterministic components");
  }),
}));

import { availabilityService } from "../services/availability_service";
import { getLLMProvider } from "../llm/provider";

describe("P1 Agent Fixes (deterministic availability, tool city filters)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("A8 deterministic availability agent", () => {
    it("checks every shortlisted venue and vendor without calling any LLM", async () => {
      (availabilityService.checkAvailability as jest.Mock).mockImplementation(async (params: any) => ({
        isAvailable: params.vendorId === "v1" || params.vendorId === "vd1",
        conflictReason: undefined,
        conflictDetails: { message: "Booked out" },
        eventDate: "2026-12-20",
      }));

      const state = createDefaultGraphState({
        workflowId: "wf-avail-1",
        eventRequirements: { eventType: "Gala", guestCount: 100, dateStr: "2026-12-20" },
        candidateVenues: [
          { venueId: "v1", name: "Hall A", city: "Pune", capacity: 150, venueType: "Banquet" },
          { venueId: "v2", name: "Hall B", city: "Pune", capacity: 150, venueType: "Banquet" },
        ],
        candidateVendors: [
          { vendorId: "vd1", name: "AV One", serviceCategory: "Audio", city: "Pune" },
          { vendorId: "vd2", name: "AV Two", serviceCategory: "Lighting", city: "Pune" },
        ],
        resolvedServiceIds: [
          { serviceId: "svc-audio", name: "Audio System", categoryId: "cat-audio", categoryName: "Audio", vendorId: "vd1" },
        ],
      });

      const res = await availabilityAgentNode(state);
      expect(getLLMProvider).not.toHaveBeenCalled();
      expect(availabilityService.checkAvailability).toHaveBeenCalledTimes(4);
      expect(res.completedTasks).toContain("availability_agent");
      expect(res.availableVenueIds).toEqual(["v1"]);
      expect(res.availableVendorIds).toEqual(["vd1"]);
      expect(res.availabilityResults).toHaveLength(2);
      expect(res.vendorAvailabilityResults?.find((r) => r.vendorId === "vd1")?.serviceId).toBe("svc-audio");
      expect(res.vendorAvailabilityResults?.find((r) => r.vendorId === "vd2")?.available).toBe(false);
    });

    it("still marks the client custom space as available in custom mode", async () => {
      (availabilityService.checkAvailability as jest.Mock).mockResolvedValue({
        isAvailable: false,
        conflictReason: "Not needed for custom space",
        eventDate: "2026-12-20",
      });
      const state = createDefaultGraphState({
        workflowId: "wf-avail-custom",
        eventRequirements: {
          eventType: "Birthday",
          guestCount: 50,
          dateStr: "2026-12-20",
          spaceMode: "custom",
          customSpace: { setting: "indoor", lengthFt: 40, widthFt: 30 },
        },
        candidateVenues: [
          { venueId: "custom-client-space", name: "Client Custom Space", city: "Pune", capacity: 60, venueType: "custom" },
        ],
      });
      const res = await availabilityAgentNode(state);
      expect(availabilityService.checkAvailability).not.toHaveBeenCalled();
      expect(res.availableVenueIds).toContain("custom-client-space");
    });

    it("fails clearly when event date is missing", async () => {
      const state = createDefaultGraphState({
        workflowId: "wf-avail-nodate",
        eventRequirements: { eventType: "Gala", guestCount: 100 },
        candidateVenues: [{ venueId: "v1", name: "Hall", city: "Pune", capacity: 150, venueType: "Banquet" }],
      });
      const res = await availabilityAgentNode(state);
      expect(res.failedTasks).toContain("availability_agent");
      expect(res.completedTasks ?? []).not.toContain("availability_agent");
      expect(res.lastError).toContain("event date");
    });
  });

  describe("A6 city filtering in search tools", () => {
    beforeEach(() => {
      mockDbData = {
        locations: [
          { _id: "loc_pune", city: "Pune", state: "Maharashtra", active: true },
          { _id: "loc_mumbai", city: "Mumbai", state: "Maharashtra", active: true },
        ],
        venues: [
          { _id: "v_pune", name: "Pune Hall", locationId: "loc_pune", capacity: 300, venueTypeId: "banquet", priceFrom: 100000, status: "active", verified: true, amenities: [] },
          { _id: "v_mumbai", name: "Mumbai Hall", locationId: "loc_mumbai", capacity: 500, venueTypeId: "banquet", priceFrom: 200000, status: "active", verified: true, amenities: [] },
        ],
        categories: [{ _id: "cat_audio", name: "Audio", active: true }],
        vendors: [
          { _id: "vd_pune", businessName: "Pune AV", locationId: "loc_pune", categoryIds: ["cat_audio"], status: "active", rating: 4.5 },
          { _id: "vd_mumbai", businessName: "Mumbai AV", locationId: "loc_mumbai", categoryIds: ["cat_audio"], status: "active", rating: 4.8 },
        ],
      };
    });

    it("search_venues filters by resolved city and returns city names", async () => {
      const raw = await searchVenuesTool.invoke({ city: "Pune", minCapacity: 100 } as any);
      const parsed = JSON.parse(raw as string);
      expect(Array.isArray(parsed)).toBe(true);
      expect(parsed).toHaveLength(1);
      expect(parsed[0].venueId).toBe("v_pune");
      expect(parsed[0].city).toBe("Pune");
    });

    it("search_vendors_by_service filters by resolved city and returns city names", async () => {
      const raw = await searchVendorsByServiceTool.invoke({ serviceCategory: "Audio", city: "Mumbai" } as any);
      const parsed = JSON.parse(raw as string);
      expect(Array.isArray(parsed)).toBe(true);
      expect(parsed).toHaveLength(1);
      expect(parsed[0].vendorId).toBe("vd_mumbai");
      expect(parsed[0].city).toBe("Mumbai");
    });
  });
});
