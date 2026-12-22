import {
  RESET_LIST_SENTINEL,
  artifactsReducer,
  replaceTechnicalReviewsReducer,
  createDefaultGraphState,
  type ProductionArtifact,
} from "../graph/state";
import { orchestratorAgentNode } from "../agents/orchestrator_agent";
import { budgetAgentNode, parseBudgetInr } from "../agents/budget_agent";
import { bookingAgentNode } from "../agents/booking_agent";
import { sanitizeArtifactOptions } from "../api/agent_routes";
import { getLLMProvider } from "../llm/provider";

jest.mock("../middleware/auth", () => ({
  verifyFirebaseToken: (req: any, _res: any, next: any) => next(),
}));

jest.mock("../config/firebase", () => ({
  db: {
    collection: () => ({
      doc: () => ({
        get: jest.fn().mockResolvedValue({ exists: false, data: () => undefined }),
        set: jest.fn().mockResolvedValue(undefined),
        update: jest.fn().mockResolvedValue(undefined),
      }),
      where: () => ({
        get: jest.fn().mockResolvedValue({ empty: true, docs: [] }),
        limit: () => ({
          get: jest.fn().mockResolvedValue({ empty: true, docs: [] }),
        }),
      }),
    }),
  },
}));

jest.mock("../services/agent_log_service", () => ({
  logAgentAction: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../services/agent_task_service", () => ({
  createAgentTask: jest.fn().mockResolvedValue("task-wave1"),
  updateAgentTaskStatus: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../services/ai_plan_service", () => ({
  saveAIPlan: jest.fn().mockResolvedValue("plan-wave1"),
}));

jest.mock("../llm/provider", () => ({
  getLLMProvider: jest.fn(),
}));

const samplePlan = {
  title: "Plan",
  summary: "Plan",
  requiredServices: ["Audio"],
  venueCharacteristics: [],
  estimatedInitialBudget: 100000,
  dependencies: [],
};

function mockToolSubmit(toolName: string, args: any) {
  (getLLMProvider as jest.Mock).mockReturnValue({
    bindTools: jest.fn().mockReturnValue({
      invoke: jest.fn().mockResolvedValue({
        content: "",
        tool_calls: [{ id: "tc-1", name: toolName, args }],
      }),
    }),
  });
}

describe("Wave 1 Agent Hardening (deadlock, holds, booking, budget, defaults)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("A1/A2 state reducers", () => {
    it("artifactsReducer clears stale metadata when an artifact is regenerated cleanly", () => {
      const staleBom: ProductionArtifact = {
        artifactId: "bom-wf-1-v1",
        type: "equipment_bom",
        title: "BOM",
        summary: "Old BOM",
        version: 1,
        format: "json",
        mimeType: "application/json",
        content: "[]",
        status: "requires_review",
        requiresReview: true,
        metadata: {
          workflowId: "wf-1",
          stale: true,
          invalidationReason: "guest count changed",
          keepMe: "yes",
        },
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
      };

      const regenerated: ProductionArtifact = {
        ...staleBom,
        summary: "Fresh BOM",
        content: '[{"category":"Audio","estimatedCost":100}]',
        status: "draft",
        metadata: { workflowId: "wf-1", itemCount: 1 },
        updatedAt: "2026-12-22T00:00:00.000Z",
      };

      const reduced = artifactsReducer([staleBom], regenerated);
      expect(reduced).toHaveLength(1);
      expect(reduced[0].status).toBe("draft");
      expect(reduced[0].metadata?.stale).toBeUndefined();
      expect(reduced[0].metadata?.invalidationReason).toBeUndefined();
      expect(reduced[0].metadata?.keepMe).toBe("yes");
      expect(reduced[0].metadata?.itemCount).toBe(1);
    });

    it("replaceTechnicalReviewsReducer drops holds that fresh verification no longer requires", () => {
      const holdA: any = { holdId: "hold-a", status: "stale", category: "fire_life_safety" };
      const holdB: any = { holdId: "hold-b", status: "pending", category: "electrical_load" };
      const replaced = replaceTechnicalReviewsReducer([holdA, holdB], [holdB]);
      expect(replaced).toHaveLength(1);
      expect(replaced[0].holdId).toBe("hold-b");
      expect(replaceTechnicalReviewsReducer([holdA, holdB], [])).toEqual([]);
    });
  });

  describe("A1 orchestrator reassessment invalidation & approval loop guard", () => {
    it("clears logistics and cascade stages on budget invalidation and resets selection/metadata", async () => {
      mockToolSubmit("submit_reassessment_results", {
        requiresChange: true,
        reasoning: "Guest count increased",
        updatedRequirements: { guestCount: 350 },
        invalidatedStages: ["budget"],
        isUnsupportedModification: false,
      });

      const state = createDefaultGraphState({
        workflowId: "wf-cascade-1",
        intakeComplete: true,
        userMessage: "Make it 350 guests",
        eventRequirements: { eventType: "Gala", guestCount: 200 },
        eventPlan: samplePlan as any,
        candidateVenues: [{ venueId: "v1", name: "Hall", city: "Pune", capacity: 300, venueType: "Banquet" }],
        candidateVendors: [{ vendorId: "vd1", name: "AV", serviceCategory: "Audio", city: "Pune" }],
        availableVenueIds: ["v1"],
        availableVendorIds: ["vd1"],
        budgetBreakdown: {
          totalEstimatedCost: 100000,
          lineItems: [],
          withinBudget: true,
          notes: "old",
        },
        selectedVenueId: "v1",
        selectedVendorIds: ["vd1"],
        recommendations: [{ type: "venue", entityId: "v1", name: "Hall", reason: "ok", estimatedCost: 100000 }],
        approvalStatus: "none",
        completedTasks: [
          "event_intake_agent",
          "event_planning_agent",
          "venue_agent",
          "vendor_agent",
          "service_agent",
          "availability_agent",
          "budget_agent",
          "engineering_verification_agent",
          "technical_review_agent",
          "logistics_agent",
          "approval_agent",
        ],
        metadata: { logisticsPlan: { summary: { totalLoadInHours: 6 } }, approvalBlockCount: 2 },
      });

      const updates = await orchestratorAgentNode(state);
      expect(updates.completedTasks?.[0]).toBe(RESET_LIST_SENTINEL);
      expect(updates.completedTasks).not.toContain("budget_agent");
      expect(updates.completedTasks).not.toContain("engineering_verification_agent");
      expect(updates.completedTasks).not.toContain("technical_review_agent");
      expect(updates.completedTasks).not.toContain("logistics_agent");
      expect(updates.completedTasks).not.toContain("approval_agent");
      expect(updates.budgetBreakdown).toBeNull();
      expect(updates.selectedVenueId).toBeNull();
      expect(updates.selectedVendorIds).toEqual([]);
      expect(updates.recommendations).toEqual([]);
      expect(updates.approvalStatus).toBe("none");
      expect(updates.technicalReviewStatus).toBe("none");
      expect(updates.metadata?.logisticsPlan).toBeUndefined();
      expect(updates.metadata?.approvalBlockCount).toBe(0);
      expect(updates.currentAgent).toBe("budget_agent");
    });

    it("cascades planning invalidation to specialists, availability, budget and logistics", async () => {
      mockToolSubmit("submit_reassessment_results", {
        requiresChange: true,
        reasoning: "Changed theme",
        updatedRequirements: {},
        invalidatedStages: ["planning"],
        isUnsupportedModification: false,
      });

      const state = createDefaultGraphState({
        workflowId: "wf-cascade-2",
        intakeComplete: true,
        userMessage: "Change the plan",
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
      });

      const updates = await orchestratorAgentNode(state);
      expect(updates.eventPlan).toBeNull();
      expect(updates.completedTasks).not.toContain("event_planning_agent");
      expect(updates.completedTasks).not.toContain("venue_agent");
      expect(updates.completedTasks).not.toContain("availability_agent");
      expect(updates.completedTasks).not.toContain("budget_agent");
      expect(updates.completedTasks).not.toContain("logistics_agent");
    });

    it("stops instead of looping when approval keeps getting blocked by oversight", async () => {
      const state = createDefaultGraphState({
        workflowId: "wf-loop-guard",
        intakeComplete: true,
        eventRequirements: { eventType: "Gala", guestCount: 200 },
        eventPlan: samplePlan as any,
        budgetBreakdown: { totalEstimatedCost: 100000, lineItems: [], withinBudget: true, notes: "" },
        approvalStatus: "none",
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
        metadata: {
          approvalBlockCount: 2,
          curatorOversight: { blockingReason: "[LOGISTICS_SCHEDULE_STALE] stale schedule" },
        },
      });

      const res = await orchestratorAgentNode(state);
      expect(res.currentAgent).toBe("__end__");
      expect(res.workflowStatus).toBe("error");
      expect(res.lastError).toContain("Approval blocked");
      expect(res.lastError).toContain("stale schedule");
    });
  });

  describe("A4 budget honesty & deterministic validation", () => {
    const baseBudgetState = () =>
      createDefaultGraphState({
        workflowId: "wf-budget-1",
        eventRequirements: { eventType: "Gala", guestCount: 100, spaceMode: "eventalogy_venue", budgetStr: "1 lakh" },
        candidateVenues: [{ venueId: "v1", name: "Hall", city: "Pune", capacity: 200, venueType: "Banquet" }],
        availableVenueIds: ["v1"],
        candidateVendors: [{ vendorId: "vd1", name: "AV Co", serviceCategory: "Audio", city: "Pune" }],
        availableVendorIds: ["vd1"],
      });

    it("rejects LLM-selected vendors that are not in the available list", async () => {
      mockToolSubmit("submit_budget_results", {
        selectedVenueId: "v1",
        selectedVendorIds: ["ghost-vendor"],
        recommendations: [],
        budgetBreakdown: {
          totalEstimatedCost: 1000,
          lineItems: [{ category: "Audio", description: "PA", estimatedCost: 1000 }],
          withinBudget: true,
          notes: "",
        },
        budgetSufficient: true,
      });

      const res = await budgetAgentNode(baseBudgetState());
      expect(res.failedTasks).toContain("budget_agent");
      expect(res.completedTasks ?? []).not.toContain("budget_agent");
      expect(res.lastError).toContain("Budget validation failed");
      expect(res.lastError).toContain("ghost-vendor");
    });

    it("rejects negative/non-numeric line item costs", async () => {
      mockToolSubmit("submit_budget_results", {
        selectedVenueId: "v1",
        selectedVendorIds: ["vd1"],
        recommendations: [],
        budgetBreakdown: {
          totalEstimatedCost: 1000,
          lineItems: [{ category: "Audio", description: "PA", estimatedCost: -5 }],
          withinBudget: true,
          notes: "",
        },
        budgetSufficient: true,
      });

      const res = await budgetAgentNode(baseBudgetState());
      expect(res.failedTasks).toContain("budget_agent");
      expect(res.lastError).toContain("estimatedCost");
    });

    it("recomputes totals deterministically, ignores fabricated specs, and applies parsed budget threshold", async () => {
      mockToolSubmit("submit_budget_results", {
        selectedVenueId: "v1",
        selectedVendorIds: ["vd1"],
        recommendations: [{ type: "vendor", entityId: "vd1", name: "AV Co", reason: "ok", estimatedCost: 110000 }],
        budgetBreakdown: {
          totalEstimatedCost: 90000, // wrong LLM total
          lineItems: [
            { category: "Audio", description: "Line Array PA System", estimatedCost: 60000, quantity: 2 },
            { category: "Rigging", description: "Stage Truss & Lighting Hang", estimatedCost: 50000 },
          ],
          withinBudget: true, // wrong for 1 lakh budget
          notes: "quote",
        },
        budgetSufficient: true,
      });

      const res = await budgetAgentNode(baseBudgetState());
      expect(res.failedTasks ?? []).toHaveLength(0);
      expect(res.completedTasks).toContain("budget_agent");
      expect(res.budgetBreakdown?.totalEstimatedCost).toBe(110000);
      expect(res.budgetBreakdown?.withinBudget).toBe(false);
      expect(res.budgetBreakdown?.overageAmount).toBe(10000);
      expect(res.budgetSufficient).toBe(false);
      // No fabricated electrical/rigging specs
      expect((res.budgetBreakdown?.lineItems[0] as any)?.electricalSpec).toBeUndefined();
      expect((res.budgetBreakdown?.lineItems[1] as any)?.riggingSpec).toBeUndefined();
    });

    it("parses common INR budget strings", () => {
      expect(parseBudgetInr("₹5,00,000")).toBe(500000);
      expect(parseBudgetInr("5 lakh")).toBe(500000);
      expect(parseBudgetInr("50k")).toBe(50000);
      expect(parseBudgetInr("2.5 crore")).toBe(25000000);
      expect(parseBudgetInr("Flexible / Request Quote")).toBeUndefined();
    });
  });

  describe("A3 booking verification", () => {
    it("fails cleanly instead of reporting success when the LLM never submits results", async () => {
      (getLLMProvider as jest.Mock).mockReturnValue({
        bindTools: jest.fn().mockReturnValue({
          invoke: jest.fn().mockResolvedValue({ content: "I could not do it.", tool_calls: [] }),
        }),
      });

      const state = createDefaultGraphState({
        workflowId: "wf-book-fail",
        approvalStatus: "approved",
        eventRequirements: { eventType: "Birthday", guestCount: 60, dateStr: "2026-12-20" },
      });
      const res = await bookingAgentNode(state);
      expect(res.failedTasks).toContain("booking_agent");
      expect(res.completedTasks ?? []).not.toContain("booking_agent");
      expect(res.workflowStatus).toBe("error");
      expect(res.lastError).toContain("failed to invoke submit_booking_results");
    });

    it("rejects LLM-claimed booking IDs when no create tools actually ran for an approval", async () => {
      mockToolSubmit("submit_booking_results", {
        createdEventId: "evt-fake",
        createdEnquiryIds: ["enq-fake"],
        createdBookingIds: ["bk-fake"],
        createdAllocationIds: ["alloc-fake"],
        summary: "Done",
        skippedItems: [],
      });

      const state = createDefaultGraphState({
        workflowId: "wf-book-verify",
        approvalStatus: "approved",
        eventRequirements: { eventType: "Birthday", guestCount: 60, dateStr: "2026-12-20" },
        pendingApprovals: [
          {
            approvalId: "approval_1",
            workflowId: "wf-book-verify",
            summary: "Approved",
            recommendedVenueId: "v1",
            recommendedVenueName: "Hall",
            recommendedVendors: [
              { vendorId: "vd1", name: "AV Co", serviceCategory: "Audio", estimatedCost: 50000 },
            ],
            totalEstimatedCost: 100000,
            budgetBreakdown: null,
            status: "approved",
          },
        ],
      });

      const res = await bookingAgentNode(state);
      expect(res.failedTasks).toContain("booking_agent");
      expect(res.completedTasks ?? []).not.toContain("booking_agent");
      expect(res.workflowStatus).toBe("error");
      expect(res.lastError).toContain("Booking verification failed");
    });
  });

  describe("A5 optional artifact flags default off", () => {
    it("defaults every heavy artifact flag to false", () => {
      expect(sanitizeArtifactOptions(undefined)).toEqual({
        includeSpatialCadLayout: false,
        exportDxf: false,
        includeSpecialistArtifacts: false,
        includeMultiDisciplinePhysics: false,
        includeConceptVisual: false,
        include3dScene: false,
      });
    });

    it("honors explicit booleans and ignores unknown keys / non-booleans", () => {
      expect(
        sanitizeArtifactOptions({
          includeSpatialCadLayout: true,
          includeConceptVisual: "yes",
          notAFlag: true,
          exportDxf: 1,
        })
      ).toEqual({
        includeSpatialCadLayout: true,
        exportDxf: false,
        includeSpecialistArtifacts: false,
        includeMultiDisciplinePhysics: false,
        includeConceptVisual: false,
        include3dScene: false,
      });
    });
  });
});
