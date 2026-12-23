import { HumanMessage } from "@langchain/core/messages";
import { createDefaultGraphState } from "../graph/state";

const mockInvoke = jest.fn();
const mockGetLLMProvider: jest.Mock = jest.fn((..._args: any[]) => ({
  bindTools: jest.fn(() => ({ invoke: mockInvoke })),
}));
const mockExecuteTool = jest.fn();
const mockCheckAvailability = jest.fn();

jest.mock("../llm/provider", () => ({
  getLLMProvider: (...args: any[]) => (mockGetLLMProvider as jest.Mock)(...args),
}));

jest.mock("../utils/tool_executor", () => ({
  executeTool: (...args: any[]) => mockExecuteTool(...args),
}));

jest.mock("../services/agent_log_service", () => ({
  logAgentAction: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../services/agent_task_service", () => ({
  createAgentTask: jest.fn().mockResolvedValue("task-quality-1"),
  updateAgentTaskStatus: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../services/ai_plan_service", () => ({
  saveAIPlan: jest.fn().mockResolvedValue("ai-plan-quality-1"),
}));

jest.mock("../services/availability_service", () => ({
  availabilityService: { checkAvailability: (...args: any[]) => mockCheckAvailability(...args) },
}));

jest.mock("../config/firebase", () => ({
  db: {
    collection: () => ({
      doc: () => ({
        get: jest.fn().mockResolvedValue({ exists: false, data: () => ({}) }),
        update: jest.fn().mockResolvedValue(undefined),
        set: jest.fn().mockResolvedValue(undefined),
      }),
      where: () => ({
        limit: () => ({ get: jest.fn().mockResolvedValue({ docs: [] }) }),
        get: jest.fn().mockResolvedValue({ docs: [] }),
      }),
    }),
  },
}));

import { eventIntakeAgentNode } from "../agents/event_intake_agent";
import { eventPlanningAgentNode } from "../agents/event_planning_agent";
import { venueAgentNode } from "../agents/venue_agent";
import { vendorAgentNode } from "../agents/vendor_agent";
import { serviceAgentNode } from "../agents/service_agent";
import { availabilityAgentNode } from "../agents/availability_agent";
import { budgetAgentNode, parseBudgetInr } from "../agents/budget_agent";
import { orchestratorAgentNode } from "../agents/orchestrator_agent";
import { bookingAgentNode } from "../agents/booking_agent";
import { communicationAgentNode } from "../agents/communication_agent";
import { logisticsAgentNode } from "../agents/logistics_agent";
import { engineeringVerificationAgentNode } from "../agents/engineering_verification_agent";
import {
  extractBudgetStringFromText,
  isPlausibleLocationName,
  parseClockTime,
  parseDateToIso,
} from "../utils/agent_helpers";

function toolCall(name: string, args: any, id = `tc-${name}`) {
  return { id, name, args };
}

function llmResponse(toolCalls: any[], content = "") {
  return { content, tool_calls: toolCalls };
}

function queueLLM(...responses: any[]) {
  for (const response of responses) {
    mockInvoke.mockResolvedValueOnce(response);
  }
}

const samplePlan = {
  title: "Gala Production Plan",
  summary: "Preliminary gala production plan.",
  requiredServices: ["Audio", "Lighting"],
  venueCharacteristics: ["Banquet Hall"],
  estimatedInitialBudget: 500000,
  dependencies: [],
};

beforeEach(() => {
  jest.clearAllMocks();
  mockGetLLMProvider.mockImplementation(() => ({
    bindTools: jest.fn(() => ({ invoke: mockInvoke })),
  }));
});

describe("Agent Quality Upgrade Suite", () => {
  describe("1. Shared deterministic parsing helpers", () => {
    it("parses INR budget forms consistently", () => {
      expect(parseBudgetInr("₹5,00,000")).toBe(500000);
      expect(parseBudgetInr("25 lakhs")).toBe(2500000);
      expect(parseBudgetInr("2.5 crores")).toBe(25000000);
      expect(parseBudgetInr("₹1.5 Cr")).toBe(15000000);
      expect(parseBudgetInr("50 thousand")).toBe(50000);
      expect(parseBudgetInr("Flexible / Request Quote")).toBeUndefined();
    });

    it("parses dates into ISO format and rejects invalid calendar dates", () => {
      expect(parseDateToIso("2026-12-20")).toBe("2026-12-20");
      expect(parseDateToIso("20/12/2026")).toBe("2026-12-20");
      expect(parseDateToIso("20th December 2026")).toBe("2026-12-20");
      expect(parseDateToIso("December 20, 2026")).toBe("2026-12-20");
      expect(parseDateToIso("2026-02-31")).toBeNull();
      expect(parseDateToIso("next month")).toBeNull();
    });

    it("rejects month/noise place captures and invalid clock times", () => {
      expect(isPlausibleLocationName("December")).toBe(false);
      expect(isPlausibleLocationName("home")).toBe(false);
      expect(isPlausibleLocationName("Udaipur")).toBe(true);
      expect(parseClockTime("7:05")).toBe("07:05");
      expect(parseClockTime("23:59:59")).toBe("23:59");
      expect(parseClockTime("25:99")).toBeNull();
      expect(parseClockTime("noon")).toBeNull();
    });

    it("extracts budget only near budget/currency cues", () => {
      expect(extractBudgetStringFromText("Budget of 18 lakhs for the wedding")).toBe("18 lakhs");
      expect(extractBudgetStringFromText("20 guests on 20/12/2026 in room 405")).toBeUndefined();
    });
  });

  describe("2. Event intake agent heuristics & completeness guard", () => {
    it("recovers date, guest count, budget, location and custom space from fallback text", async () => {
      queueLLM(
        llmResponse([
          toolCall("submit_intake_results", {
            extractedRequirements: {
              eventType: "",
              location: "",
              guestCount: 500000, // absurd value must be ignored
              dateStr: "",
              budgetStr: "",
            },
            missingInformation: [],
            nextQuestion: "",
            isComplete: true,
            confidence: 1,
          }),
        ])
      );

      const state = createDefaultGraphState({
        workflowId: "wf-intake-heuristics",
        userMessage:
          "Planning a wedding for 1,200 guests in Udaipur on 20/12/2026 with a budget of 18 lakhs in our own indoor room (80 ft x 50 ft x 18 ft).",
        conversationHistory: [
          new HumanMessage(
            "Planning a wedding for 1,200 guests in Udaipur on 20/12/2026 with a budget of 18 lakhs in our own indoor room (80 ft x 50 ft x 18 ft)."
          ),
        ],
      });

      const out = await eventIntakeAgentNode(state);
      expect(out.completedTasks).toContain("event_intake_agent");
      expect(out.intakeComplete).toBe(true);
      expect(out.eventRequirements?.eventType).toMatch(/wedding/i);
      expect(out.eventRequirements?.guestCount).toBe(1200);
      expect(out.eventRequirements?.location).toBe("Udaipur");
      expect(out.eventRequirements?.dateStr).toBe("2026-12-20");
      expect(out.eventRequirements?.budgetStr).toMatch(/18\s*lakhs/i);
      expect(out.eventRequirements?.spaceMode).toBe("custom");
      expect(out.eventRequirements?.customSpace?.setting).toBe("indoor");
      expect(out.eventRequirements?.customSpace?.lengthFt).toBe(80);
      expect(out.eventRequirements?.customSpace?.widthFt).toBe(50);
      expect(out.eventRequirements?.customSpace?.ceilingHeightFt).toBe(18);
    });

    it("does not accept a completion claim when required fields are missing and rejects month as a city", async () => {
      queueLLM(
        llmResponse([
          toolCall("submit_intake_results", {
            extractedRequirements: { eventType: "Wedding" },
            missingInformation: [],
            nextQuestion: "All set!",
            isComplete: true,
            confidence: 1,
          }),
        ])
      );

      const state = createDefaultGraphState({
        workflowId: "wf-intake-guard",
        conversationHistory: [new HumanMessage("Planning a wedding in December")],
      });

      const out = await eventIntakeAgentNode(state);
      expect(out.intakeComplete).toBe(false);
      expect(out.completedTasks ?? []).not.toContain("event_intake_agent");
      expect(out.eventRequirements?.location).toBeUndefined();
      expect(out.missingInformation).toEqual(
        expect.arrayContaining(["Location / city", "Guest count", "Event date"])
      );
      expect(out.pendingQuestions?.[0]).toContain("city or location");
      // confidence must be capped while incomplete; schema caps at 1 => ensure it isn't 1
      expect(out.agentHistory?.[0]?.notes).toContain("Missing:");
    });
  });

  describe("3. Event planning agent sanitization", () => {
    it("trims, deduplicates and repairs blank titles / invalid budgets", async () => {
      queueLLM(
        llmResponse([
          toolCall("submit_event_plan_results", {
            title: "   ",
            summary: "  ",
            requiredServices: [" Audio ", "audio", "", "Lighting"],
            venueCharacteristics: [],
            estimatedInitialBudget: -500,
            dependencies: [" Stage crew ", "stage crew", "Power"],
          }),
        ])
      );

      const state = createDefaultGraphState({
        workflowId: "wf-plan-sanitize",
        eventRequirements: { eventType: "Gala", guestCount: 100, budgetStr: "2.5 lakh" },
      });
      const out = await eventPlanningAgentNode(state);
      expect(out.completedTasks).toContain("event_planning_agent");
      expect(out.eventPlan?.title).toBe("Gala Production Plan");
      expect(out.eventPlan?.summary).toBeTruthy();
      expect(out.eventPlan?.requiredServices).toEqual(["Audio", "Lighting"]);
      expect(out.eventPlan?.venueCharacteristics).toEqual(["Flexible event venue"]);
      expect(out.eventPlan?.estimatedInitialBudget).toBe(250000);
      expect(out.eventPlan?.dependencies).toEqual(["Stage crew", "Power"]);
    });
  });

  describe("4. Venue agent authoritative data & hallucination guard", () => {
    it("enriches candidates from search tool output and drops unknown IDs", async () => {
      mockExecuteTool.mockResolvedValueOnce(
        JSON.stringify([
          {
            venueId: "v1",
            name: "Authoritative Hall",
            city: "Pune",
            capacity: 200,
            venueType: "Banquet",
            basePrice: 50000,
            amenities: ["Parking"],
          },
        ])
      );
      queueLLM(
        llmResponse([toolCall("search_venues", { city: "Pune", minCapacity: 100 })]),
        llmResponse([
          toolCall("submit_venue_results", {
            candidates: [
              {
                venueId: "v1",
                name: "Hallucinated Name",
                city: "Mars",
                capacity: 9,
                venueType: "Fake",
                basePrice: 1,
                score: 9.7,
                reasoning: "good",
              },
              {
                venueId: "v-ghost",
                name: "Ghost Hall",
                city: "Pune",
                capacity: 500,
                venueType: "Banquet",
                score: 8.5,
                reasoning: "fabricated",
              },
            ],
            searchSummary: "Found candidates",
          }),
        ])
      );

      const out = await venueAgentNode(
        createDefaultGraphState({
          workflowId: "wf-venue-auth",
          eventRequirements: { eventType: "Gala", guestCount: 150, location: "Pune" },
        })
      );
      expect(out.completedTasks).toContain("venue_agent");
      expect(out.candidateVenues).toHaveLength(1);
      expect(out.candidateVenues?.[0]).toMatchObject({
        venueId: "v1",
        name: "Authoritative Hall",
        city: "Pune",
        capacity: 200,
        venueType: "Banquet",
        basePrice: 50000,
        amenities: ["Parking"],
        score: 9.7,
      });
    });

    it("fails instead of accepting hallucinated candidates when search returned no results", async () => {
      mockExecuteTool.mockResolvedValueOnce(
        JSON.stringify({ message: "No venues found matching criteria in Mars." })
      );
      queueLLM(
        llmResponse([toolCall("search_venues", { city: "Mars" })]),
        llmResponse([
          toolCall("submit_venue_results", {
            candidates: [
              {
                venueId: "v-ghost",
                name: "Ghost Hall",
                city: "Mars",
                capacity: 500,
                venueType: "Banquet",
                score: 8,
                reasoning: "fabricated",
              },
            ],
            searchSummary: "Found",
          }),
        ])
      );

      const out = await venueAgentNode(
        createDefaultGraphState({
          workflowId: "wf-venue-noresult",
          eventRequirements: { eventType: "Gala", guestCount: 150, location: "Mars" },
        })
      );
      expect(out.failedTasks).toContain("venue_agent");
      expect(out.lastError).toContain("not present in search_venues results");
    });
  });

  describe("5. Vendor agent authoritative data, dedupe & limits", () => {
    it("keeps the top 3 per category, enriches fields and filters ghost vendors", async () => {
      const toolVendors = [
        { vendorId: "vd1", name: "Tool Vendor 1", serviceCategory: "Audio", city: "Mumbai", rating: 4.1 },
        { vendorId: "vd2", name: "Tool Vendor 2", serviceCategory: "Audio", city: "Mumbai", rating: 4.2 },
        { vendorId: "vd3", name: "Tool Vendor 3", serviceCategory: "Audio", city: "Mumbai", rating: 4.3 },
        { vendorId: "vd4", name: "Tool Vendor 4", serviceCategory: "Audio", city: "Mumbai", rating: 4.4 },
        { vendorId: "vd5", name: "Tool Vendor 5", serviceCategory: "Audio", city: "Mumbai", rating: 4.5 },
      ];
      mockExecuteTool.mockResolvedValueOnce(JSON.stringify(toolVendors));
      queueLLM(
        llmResponse([toolCall("search_vendors_by_service", { serviceCategory: "Audio", city: "Mumbai" })]),
        llmResponse([
          toolCall("submit_vendor_results", {
            candidates: [
              { vendorId: "vd1", name: "Fake 1", serviceCategory: "Audio", city: "Nowhere", rating: 1, score: 7, reasoning: "x" },
              { vendorId: "vd2", name: "Fake 2", serviceCategory: "Audio", city: "Nowhere", rating: 1, score: 10, reasoning: "x" },
              { vendorId: "vd3", name: "Fake 3", serviceCategory: "Audio", city: "Nowhere", rating: 1, score: 8, reasoning: "x" },
              { vendorId: "vd4", name: "Fake 4", serviceCategory: "Audio", city: "Nowhere", rating: 1, score: 9, reasoning: "x" },
              { vendorId: "vd5", name: "Fake 5", serviceCategory: "Audio", city: "Nowhere", rating: 1, score: 6, reasoning: "x" },
              { vendorId: "vd3", name: "Duplicate 3", serviceCategory: "Audio", city: "Nowhere", rating: 1, score: 5, reasoning: "x" },
              { vendorId: "vd-ghost", name: "Ghost", serviceCategory: "Audio", city: "Nowhere", rating: 5, score: 10, reasoning: "x" },
            ],
            coveredServices: ["Audio"],
            uncoveredServices: ["Lighting"],
            searchSummary: "Done",
          }),
        ])
      );

      const out = await vendorAgentNode(
        createDefaultGraphState({
          workflowId: "wf-vendor-auth",
          eventRequirements: { eventType: "Wedding", guestCount: 300, location: "Mumbai" },
          eventPlan: samplePlan,
        })
      );
      expect(out.completedTasks).toContain("vendor_agent");
      expect(out.candidateVendors).toHaveLength(3);
      expect(out.candidateVendors?.map((v) => v.vendorId)).toEqual(["vd2", "vd4", "vd3"]);
      expect(out.candidateVendors?.map((v) => v.score)).toEqual([10, 9, 8]);
      expect(out.candidateVendors?.[0]).toMatchObject({
        name: "Tool Vendor 2",
        city: "Mumbai",
        rating: 4.2,
        serviceCategory: "Audio",
      });
    });
  });

  describe("6. Service agent authoritative resolution", () => {
    it("enriches service names/categories from catalog tools and filters ghost IDs", async () => {
      mockExecuteTool.mockImplementation(async (_tools: any[], tc: any) => {
        if (tc.name === "get_services_by_category") {
          return JSON.stringify([
            {
              categoryId: "cat_photo",
              categoryName: "Photography",
              services: [{ serviceId: "srv_1", name: "Candid Photography", description: "4 hrs" }],
            },
          ]);
        }
        if (tc.name === "get_packages") {
          return JSON.stringify([{ packageId: "pkg_1", name: "Wedding Essentials" }]);
        }
        return JSON.stringify({ error: "unexpected tool" });
      });
      queueLLM(
        llmResponse([
          toolCall("get_services_by_category", { categoryName: "Photography" }),
          toolCall("get_packages", { eventType: "Wedding" }, "tc-packages"),
        ]),
        llmResponse([
          toolCall("submit_service_results", {
            resolvedServices: [
              {
                serviceId: "srv_1",
                name: "Hallucinated Name",
                categoryId: "wrong_cat",
                categoryName: "Wrong Category",
                priority: "required",
                reasoning: "x",
              },
              {
                serviceId: "srv_ghost",
                name: "Ghost Service",
                categoryId: "cat_photo",
                categoryName: "Photography",
                priority: "required",
                reasoning: "x",
              },
            ],
            suggestedPackageIds: ["pkg_1", "pkg_ghost"],
            resolutionSummary: "Resolved",
          }),
        ])
      );

      const out = await serviceAgentNode(
        createDefaultGraphState({
          workflowId: "wf-service-auth",
          eventRequirements: { eventType: "Wedding", guestCount: 200, location: "Mumbai" },
          eventPlan: samplePlan,
        })
      );
      expect(out.completedTasks).toContain("service_agent");
      expect(out.resolvedServiceIds).toEqual([
        {
          serviceId: "srv_1",
          name: "Candid Photography",
          categoryId: "cat_photo",
          categoryName: "Photography",
        },
      ]);
      expect(out.resolvedPackageIds).toEqual(["pkg_1"]);
    });
  });

  describe("7. Availability agent date validation & dedupe", () => {
    it("rejects an unparseable event date without calling availability checks", async () => {
      const out = await availabilityAgentNode(
        createDefaultGraphState({
          workflowId: "wf-avail-baddate",
          eventRequirements: { eventType: "Gala", guestCount: 100, dateStr: "next month" },
          candidateVenues: [{ venueId: "v1", name: "Hall", city: "Pune", capacity: 150, venueType: "Banquet" }],
        })
      );
      expect(out.failedTasks).toContain("availability_agent");
      expect(out.lastError).toContain("valid event date");
      expect(mockCheckAvailability).not.toHaveBeenCalled();
    });

    it("normalizes dates and checks duplicate candidate IDs only once", async () => {
      mockCheckAvailability.mockResolvedValue({ isAvailable: true, eventDate: "2026-12-20" });
      const out = await availabilityAgentNode(
        createDefaultGraphState({
          workflowId: "wf-avail-dedupe",
          eventRequirements: { eventType: "Gala", guestCount: 100, dateStr: "20/12/2026" },
          candidateVenues: [
            { venueId: "v1", name: "Hall A", city: "Pune", capacity: 150, venueType: "Banquet" },
            { venueId: "v1", name: "Hall A", city: "Pune", capacity: 150, venueType: "Banquet" },
          ],
          candidateVendors: [
            { vendorId: "vd1", name: "AV", serviceCategory: "Audio", city: "Pune" },
            { vendorId: "vd1", name: "AV", serviceCategory: "Audio", city: "Pune" },
          ],
          resolvedServiceIds: [
            { serviceId: "srv_audio", name: "Audio System", categoryId: "cat_audio", categoryName: "Audio", vendorId: "vd1" },
          ],
        })
      );
      expect(out.completedTasks).toContain("availability_agent");
      expect(mockCheckAvailability).toHaveBeenCalledTimes(2);
      expect(mockCheckAvailability.mock.calls.every(([p]: any[]) => p.requestedDate === "2026-12-20")).toBe(true);
      expect(out.availabilityResults).toHaveLength(1);
      expect(out.vendorAvailabilityResults).toHaveLength(1);
      expect(out.availableVenueIds).toEqual(["v1"]);
      expect(out.availableVendorIds).toEqual(["vd1"]);
      expect(out.vendorAvailabilityResults?.[0].serviceId).toBe("srv_audio");
    });
  });

  describe("8. Budget agent deterministic validation", () => {
    const baseState = () =>
      createDefaultGraphState({
        workflowId: "wf-budget-quality",
        eventRequirements: { eventType: "Gala", guestCount: 100, budgetStr: "1 lakh" },
        candidateVenues: [{ venueId: "v1", name: "Hall", city: "Pune", capacity: 200, venueType: "Banquet" }],
        availableVenueIds: ["v1"],
        candidateVendors: [{ vendorId: "vd1", name: "AV", serviceCategory: "Audio", city: "Pune" }],
        availableVendorIds: ["vd1"],
      });

    it("rejects recommendations referencing unavailable entities", async () => {
      queueLLM(
        llmResponse([
          toolCall("submit_budget_results", {
            selectedVenueId: "v1",
            selectedVendorIds: ["vd1"],
            recommendations: [
              { type: "vendor", entityId: "vd-ghost", name: "Ghost AV", reason: "fabricated", estimatedCost: 50000 },
            ],
            budgetBreakdown: {
              totalEstimatedCost: 50000,
              lineItems: [{ category: "Audio", description: "PA", estimatedCost: 50000 }],
              withinBudget: true,
              notes: "",
            },
            budgetSufficient: true,
          }),
        ])
      );
      const out = await budgetAgentNode(baseState());
      expect(out.failedTasks).toContain("budget_agent");
      expect(out.lastError).toContain("recommendations");
      expect(out.lastError).toContain("vd-ghost");
    });

    it("rejects zero quantities and line items with no category/description", async () => {
      queueLLM(
        llmResponse([
          toolCall("submit_budget_results", {
            selectedVenueId: "v1",
            selectedVendorIds: ["vd1"],
            recommendations: [],
            budgetBreakdown: {
              totalEstimatedCost: 100000,
              lineItems: [{ category: " ", description: "", estimatedCost: 100000, quantity: 0 }],
              withinBudget: true,
              notes: "",
            },
            budgetSufficient: true,
          }),
        ])
      );
      const out = await budgetAgentNode(baseState());
      expect(out.failedTasks).toContain("budget_agent");
      expect(out.lastError).toContain("invalid estimatedCost, quantity");
    });
  });

  describe("9. Orchestrator reassessment schema validation", () => {
    it("rejects an invalid payload and retries successfully with validated data", async () => {
      queueLLM(
        llmResponse([
          toolCall("submit_reassessment_results", {
            requiresChange: true,
            reasoning: "Guest count",
            updatedRequirements: { guestCount: 0 },
            invalidatedStages: ["not_a_stage"],
            isUnsupportedModification: false,
          }),
        ]),
        llmResponse([
          toolCall("submit_reassessment_results", {
            requiresChange: true,
            reasoning: "Guest count increased to 400",
            updatedRequirements: { guestCount: 400 },
            invalidatedStages: ["budget"],
            isUnsupportedModification: false,
          }),
        ])
      );

      const state = createDefaultGraphState({
        workflowId: "wf-reassess-validate",
        intakeComplete: true,
        userMessage: "Make it 400 guests",
        eventRequirements: { eventType: "Gala", guestCount: 200 },
        eventPlan: samplePlan as any,
        completedTasks: [
          "event_intake_agent",
          "event_planning_agent",
          "venue_agent",
          "vendor_agent",
          "service_agent",
          "availability_agent",
          "budget_agent",
          "engineering_verification_agent",
          "logistics_agent",
        ],
        metadata: { approvalBlockCount: 2 },
      });

      const updates = await orchestratorAgentNode(state);
      expect(mockInvoke).toHaveBeenCalledTimes(2);
      expect(updates.eventRequirements?.guestCount).toBe(400);
      expect(updates.changeLog?.[0]?.description).toContain("400");
      expect(updates.completedTasks).not.toContain("budget_agent");
      expect(updates.completedTasks).not.toContain("logistics_agent");
      expect(updates.currentAgent).toBe("budget_agent");
    });
  });

  describe("10. Booking agent guards, duplicate protection & verification", () => {
    it("rejects wrong-customer writes before tool execution", async () => {
      queueLLM(
        llmResponse([
          toolCall("create_event", {
            customerId: "attacker-user",
            title: "Gala Event",
            eventDateStr: "2026-12-20",
          }),
        ]),
        llmResponse([
          toolCall("submit_booking_results", {
            createdEventId: "evt-fake",
            createdEnquiryIds: [],
            createdBookingIds: [],
            createdAllocationIds: [],
            summary: "done",
            skippedItems: [],
          }),
        ])
      );

      const state = createDefaultGraphState({
        workflowId: "wf-book-guard",
        userId: "user-owner",
        approvalStatus: "approved",
        eventRequirements: { eventType: "Gala", guestCount: 50, dateStr: "2026-12-20" },
      });
      const out = await bookingAgentNode(state);
      expect(mockExecuteTool).not.toHaveBeenCalled();
      expect(out.failedTasks).toContain("booking_agent");
      expect(out.lastError).toContain("customerId");
    });

    it("executes valid tools once per vendor, skips duplicates and verifies every approved vendor", async () => {
      let bookingCounter = 0;
      mockExecuteTool.mockImplementation(async (_tools: any[], tc: any) => {
        if (tc.name === "create_event") return JSON.stringify({ success: true, eventId: "evt-created" });
        if (tc.name === "create_enquiry") return JSON.stringify({ success: true, enquiryId: "enq-1" });
        if (tc.name === "create_booking") {
          bookingCounter += 1;
          return JSON.stringify({ success: true, bookingId: `bk-${bookingCounter}` });
        }
        if (tc.name === "create_allocation") return JSON.stringify({ success: true, allocationId: "alloc-1" });
        return JSON.stringify({ error: "unexpected tool" });
      });

      queueLLM(
        llmResponse([
          toolCall("create_event", {
            customerId: "user-owner",
            title: "Gala Event",
            eventDateStr: "2026-12-20",
            guestCount: 100,
            budget: 100000,
          }),
        ]),
        llmResponse([
          toolCall("create_enquiry", {
            eventId: "evt-created",
            customerId: "user-owner",
            vendorId: "vd1",
            serviceId: "srv1",
            message: "Please confirm availability",
            requestedDateStr: "2026-12-20",
          }),
          toolCall(
            "create_booking",
            {
              eventId: "evt-created",
              customerId: "user-owner",
              vendorId: "vd1",
              serviceId: "srv1",
              amount: 50000,
              bookingDateStr: "2026-12-20",
            },
            "tc-book-1"
          ),
          toolCall(
            "create_booking",
            {
              eventId: "evt-created",
              customerId: "user-owner",
              vendorId: "vd1",
              serviceId: "srv1",
              amount: 50000,
              bookingDateStr: "2026-12-20",
            },
            "tc-book-dup"
          ),
          toolCall("create_allocation", {
            eventId: "evt-created",
            vendorId: "vd1",
            assignedBy: "wf-book-success",
            startTimeStr: "2026-12-20T09:00:00.000Z",
            endTimeStr: "2026-12-20T17:00:00.000Z",
          }),
        ]),
        llmResponse([
          toolCall("submit_booking_results", {
            createdEventId: "evt-created",
            createdEnquiryIds: ["enq-1"],
            createdBookingIds: ["bk-1"],
            createdAllocationIds: ["alloc-1"],
            summary: "Created event, enquiry, booking, allocation",
            skippedItems: [],
          }),
        ])
      );

      const state = createDefaultGraphState({
        workflowId: "wf-book-success",
        userId: "user-owner",
        approvalStatus: "approved",
        eventRequirements: { eventType: "Gala", guestCount: 100, dateStr: "2026-12-20" },
        pendingApprovals: [
          {
            approvalId: "approval_1",
            workflowId: "wf-book-success",
            summary: "Approved",
            recommendedVenueId: undefined,
            recommendedVenueName: undefined,
            recommendedVendors: [
              {
                vendorId: "vd1",
                name: "AV Co",
                serviceCategory: "Audio",
                estimatedCost: 50000,
              },
            ],
            totalEstimatedCost: 50000,
            budgetBreakdown: null,
            status: "approved",
          },
        ],
      });

      const out = await bookingAgentNode(state);
      expect(out.completedTasks).toContain("booking_agent");
      expect(out.eventId).toBe("evt-created");
      expect(out.createdEnquiryIds).toEqual(["enq-1"]);
      expect(out.createdBookingIds).toEqual(["bk-1"]);
      expect(out.createdAllocationIds).toEqual(["alloc-1"]);
      expect(bookingCounter).toBe(1);
      const toolNames = mockExecuteTool.mock.calls.map(([, tc]: any[]) => tc.name);
      expect(toolNames).toEqual(["create_event", "create_enquiry", "create_booking", "create_allocation"]);
    });
  });

  describe("11. Communication agent tool evidence & recipient verification", () => {
    const baseNoState = () =>
      createDefaultGraphState({
        workflowId: "wf-comm",
        userId: "user-1",
        selectedVendorIds: ["vd1"],
        eventRequirements: { eventType: "Gala", guestCount: 100, dateStr: "2026-12-20" },
        createdBookingIds: ["bk1"],
      });

    it("succeeds when notifications were created for customer and every vendor", async () => {
      mockExecuteTool.mockImplementation(async (_tools: any[], tc: any) => {
        const recipient = String(tc.args?.userId ?? "");
        return JSON.stringify({ success: true, notificationId: `n-${recipient}` });
      });
      queueLLM(
        llmResponse([
          toolCall("create_notification", {
            userId: "user-1",
            type: "booking_confirmed",
            title: "Booking confirmed",
            message: "Your booking is confirmed.",
          }),
          toolCall(
            "create_notification",
            {
              userId: "vd1",
              type: "vendor_booking_received",
              title: "New booking",
              message: "You have a new booking.",
            },
            "tc-notify-2"
          ),
        ]),
        llmResponse([
          toolCall("submit_communication_results", {
            createdNotificationIds: ["n-user-1", "n-vd1"],
            summary: "Notifications created.",
          }),
        ])
      );

      const out = await communicationAgentNode(baseNoState());
      expect(out.completedTasks).toContain("communication_agent");
      expect(out.workflowStatus).toBe("completed");
      expect(out.currentStage).toBe("completed");
    });

    it("fails when a vendor notification is missing or IDs are fabricated", async () => {
      mockExecuteTool.mockResolvedValueOnce(
        JSON.stringify({ success: true, notificationId: "n-user-1" })
      );
      queueLLM(
        llmResponse([
          toolCall("create_notification", {
            userId: "user-1",
            type: "booking_confirmed",
            title: "Booking confirmed",
            message: "Your booking is confirmed.",
          }),
        ]),
        llmResponse([
          toolCall("submit_communication_results", {
            createdNotificationIds: ["n-user-1", "n-fake"],
            summary: "Claimed done.",
          }),
        ])
      );

      const out = await communicationAgentNode(baseNoState());
      expect(out.failedTasks).toContain("communication_agent");
      expect(out.workflowStatus).toBe("error");
      expect(out.currentStage).toBe("communication");
      expect(out.lastError).toContain("Missing notification");
      expect(out.lastError).toContain("n-fake");
    });
  });

  describe("12. Logistics agent clock input validation", () => {
    it("normalizes invalid clock overrides and records corrections", async () => {
      const out = await logisticsAgentNode(
        createDefaultGraphState({
          workflowId: "wf-logistics-clock",
          eventRequirements: { eventType: "Corporate Summit", guestCount: 120, dateStr: "2026-12-20" },
          metadata: {
            loadInStartTime: "25:99",
            doorsOpenTime: "bad",
            eventStartTime: "19:00",
            curfewTime: "23:30",
            hasKeynote: false,
          },
        })
      );
      const artifact = out.artifacts?.[0];
      expect(artifact).toBeDefined();
      expect(artifact!.assumptions).toEqual(
        expect.arrayContaining([
          'Invalid loadInStartTime "25:99" replaced with 07:00.',
          'Invalid doorsOpenTime "bad" replaced with 18:00.',
        ])
      );
      expect(artifact!.metadata?.curfewTime).toBe("23:30");
      expect(typeof artifact!.metadata?.curfewCompliant).toBe("boolean");
      expect(artifact!.metadata?.conflictCount).toBeGreaterThanOrEqual(0);
    });
  });

  describe("13. Engineering verification metadata-driven physics scenario", () => {
    it("uses explicit multiPhysicsScenario inputs instead of illustrative placeholders", async () => {
      const out = await engineeringVerificationAgentNode(
        createDefaultGraphState({
          workflowId: "wf-eng-scenario",
          eventRequirements: {
            eventType: "Concert",
            guestCount: 200,
            spaceMode: "custom",
            dateStr: "2026-12-20",
            customSpace: {
              setting: "outdoor",
              lengthFt: 100,
              widthFt: 80,
              ceilingHeightFt: 20,
            },
          },
          budgetBreakdown: {
            totalEstimatedCost: 100000,
            lineItems: [],
            withinBudget: true,
            notes: "",
          },
          selectedVenueId: "custom-client-space",
          metadata: {
            includeMultiDisciplinePhysics: true,
            multiPhysicsScenario: {
              stagePayloadKg: 600,
              referenceSplAt1Meter_dBA: 126,
              targetFohSpl_dBA: 86,
              fohDistanceM: 12,
              audienceDepthM: 18,
              forecastWindSpeedKmph: 22,
              ceilingHeightM: 8,
            },
          },
        })
      );
      const artifact = out.artifacts?.find((a) => a.artifactId.startsWith("multi-physics-"));
      expect(artifact).toBeDefined();
      const parsed = JSON.parse(artifact!.content);
      expect(parsed.sampleInputs).toBe(false);
      expect(artifact!.metadata?.sampleInputs).toBe(false);
      expect(artifact!.summary).toContain("Event-scenario inputs supplied.");
      expect(parsed.scenarioInputs.stagePayloadKg).toBe(600);
      expect(parsed.scenarioInputs.referenceSpl).toBe(126);
      expect(parsed.scenarioInputs.targetFoh).toBe(86);
      expect(parsed.scenarioInputs.windSpeedKmph).toBe(22);
      expect(parsed.scenarioInputs.ceilingHeightM).toBe(8);
    });
  });
});
