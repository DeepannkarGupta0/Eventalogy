import { HumanMessage } from "@langchain/core/messages";
import { createDefaultGraphState } from "../graph/state";

jest.mock("../services/agent_log_service", () => ({
  logAgentAction: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../services/design/design_service", () => ({
  DesignService: {
    generateAndSave: jest.fn().mockResolvedValue({
      design: {
        designId: "dsn_chat_001",
        ownerId: "user_chat_owner",
        eventTitle: "Chat Wedding",
        eventType: "wedding",
        eventTypeLabel: "Wedding",
        layoutMode: "banquet",
        guestCount: 120,
        seatedCapacity: 96,
        room: { lengthM: 12.19, widthM: 9.14, ceilingHeightM: 4, openSky: false },
        validation: { passed: true, errorCount: 0, warningCount: 1, issues: [] },
        requiresReview: true,
        version: 1,
        revision: 1,
        bom: [],
      },
      historyEntryId: "hist_chat_001",
    }),
    getDesign: jest.fn(),
  },
}));

import { DesignService } from "../services/design/design_service";
import {
  detectSpacePlanIntent,
  spacePlannerAgentNode,
} from "../agents/space_planner_agent";
import { sanitizeSpacePlanRequest } from "../api/agent_routes";

describe("Space Planner chat tool wiring", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("detects explicit space/floor plan requests without matching generic planning chatter", () => {
    expect(detectSpacePlanIntent("Please create a floor plan for 120 guests")).toBe(true);
    expect(detectSpacePlanIntent("Can you make a banquet layout draft?")).toBe(true);
    expect(detectSpacePlanIntent("Plan a wedding for 300 guests in Mumbai")).toBe(false);
  });

  it("sanitizes structured space plan requests and rejects arbitrary owner fields", () => {
    const sanitized = sanitizeSpacePlanRequest({
      action: "create_draft",
      ownerId: "attacker",
      eventType: "wedding",
      guestCount: 120,
      lengthM: 12,
      widthM: 9,
      layoutMode: "BANQUET",
      openSky: true,
      nasty: { nested: true },
    });
    expect(sanitized).toEqual({
      action: "create_draft",
      eventType: "wedding",
      guestCount: 120,
      lengthM: 12,
      widthM: 9,
      layoutMode: "banquet",
      openSky: true,
    });
    expect(sanitized).not.toHaveProperty("ownerId");
    expect(sanitizeSpacePlanRequest({ action: "delete_all" })).toBeUndefined();
  });

  it("auto-calls owner-scoped create_space_plan_draft tool from graph state and emits a draft artifact", async () => {
    const state = createDefaultGraphState({
      workflowId: "wf-chat-space-1",
      userId: "user_chat_owner",
      eventId: "evt_chat_1",
      userMessage: "Make a banquet floor plan for the wedding",
      currentStage: "planning",
      eventRequirements: {
        eventType: "Wedding",
        eventTitle: "Chat Wedding",
        guestCount: 120,
        customSpace: { lengthFt: 40, widthFt: 30, ceilingHeightFt: 13, setting: "indoor" },
      },
      metadata: { userRole: "user" },
    });

    const out = await spacePlannerAgentNode(state);
    expect(DesignService.generateAndSave).toHaveBeenCalledTimes(1);
    const [ownerId, rawBody] = (DesignService.generateAndSave as jest.Mock).mock.calls[0];
    expect(ownerId).toBe("user_chat_owner");
    expect(rawBody.guestCount).toBe(120);
    expect(rawBody.room.lengthM).toBeCloseTo(12.19, 2);
    expect(rawBody.room.widthM).toBeCloseTo(9.14, 2);
    expect(rawBody.room.ceilingHeightM).toBeCloseTo(3.96, 2);
    expect(rawBody.layoutMode).toBe("banquet");

    expect(out.metadata?.spacePlanToolStatus).toBe("completed");
    expect(out.metadata?.spacePlanDesignId).toBe("dsn_chat_001");
    expect(out.artifacts).toHaveLength(1);
    expect(out.artifacts?.[0].type).toBe("spatial_layout");
    expect(out.artifacts?.[0].status).toBe("draft");
    expect(out.artifacts?.[0].requiresReview).toBe(true);
    expect(out.artifacts?.[0].metadata?.designId).toBe("dsn_chat_001");
  });

  it("skips honestly when room dimensions are missing and never invents geometry", async () => {
    const state = createDefaultGraphState({
      workflowId: "wf-chat-space-2",
      userId: "user_chat_owner",
      userMessage: "Make a floor plan for my event",
      currentStage: "planning",
      eventRequirements: { eventType: "Wedding", guestCount: 120 },
    });

    const out = await spacePlannerAgentNode(state);
    expect(DesignService.generateAndSave).not.toHaveBeenCalled();
    expect(out.metadata?.spacePlanToolStatus).toBe("skipped");
    expect(out.artifacts).toBeUndefined();
  });

  it("auto-triggers from orchestrator for a floor plan request", async () => {
    const { orchestratorAgentNode } = await import("../agents/orchestrator_agent");
    const state = createDefaultGraphState({
      workflowId: "wf-chat-space-3",
      userId: "user_chat_owner",
      userMessage: "Create a floor plan for my banquet",
      currentStage: "planning",
      intakeComplete: true,
      conversationHistory: [new HumanMessage("Create a floor plan for my banquet")],
      completedTasks: ["event_intake_agent"],
      metadata: { source: "5_step_planner", userRole: "user" },
    });

    const out = await orchestratorAgentNode(state);
    expect(out.currentAgent).toBe("space_planner_agent");
  });
});
