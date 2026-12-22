import { createDefaultGraphState, type StateType } from "../graph/state";
import { eventIntakeAgentNode } from "../agents/event_intake_agent";
import { eventPlanningAgentNode } from "../agents/event_planning_agent";
import { venueAgentNode } from "../agents/venue_agent";
import { vendorAgentNode } from "../agents/vendor_agent";
import { serviceAgentNode } from "../agents/service_agent";
import { availabilityAgentNode } from "../agents/availability_agent";
import { budgetAgentNode } from "../agents/budget_agent";
import { communicationAgentNode } from "../agents/communication_agent";
import { engineeringVerificationAgentNode } from "../agents/engineering_verification_agent";
import { logisticsAgentNode } from "../agents/logistics_agent";
import { HumanMessage } from "@langchain/core/messages";

jest.mock("../services/agent_log_service", () => ({
  logAgentAction: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../services/agent_task_service", () => ({
  createAgentTask: jest.fn().mockResolvedValue("task-upgrade-test"),
  updateAgentTaskStatus: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../services/ai_plan_service", () => ({
  saveAIPlan: jest.fn().mockResolvedValue("plan-upgrade-test"),
}));

jest.mock("../config/firebase", () => ({
  db: {
    collection: () => ({
      doc: () => ({
        get: jest.fn().mockResolvedValue({ exists: false, data: () => ({}) }),
        update: jest.fn().mockResolvedValue(undefined),
      }),
    }),
  },
}));

// Track role routing + forced tool_choice invocations
const capturedRoles: Array<string | undefined> = [];
let llmMode: "plain_text_always" | "forced_retry_succeeds" | "intake_custom_space" | "budget_custom_space" =
  "plain_text_always";

jest.mock("../llm/provider", () => ({
  getLLMProvider: jest.fn().mockImplementation((opts?: any) => {
    capturedRoles.push(opts?.role);
    return {
      bindTools: (_tools: any[], bindOpts?: any) => ({
        invoke: jest.fn().mockImplementation(async () => {
          const forcedName = bindOpts?.tool_choice?.function?.name;

          if (llmMode === "intake_custom_space") {
            return {
              content: "",
              tool_calls: [
                {
                  id: "tc-intake",
                  name: "submit_intake_results",
                  args: {
                    extractedRequirements: {
                      eventType: "Wedding Reception",
                      guestCount: 180,
                      location: "Raipur",
                      dateStr: "2026-12-20",
                      spaceMode: "custom",
                      customSpace: {
                        setting: "indoor",
                        lengthFt: 80,
                        widthFt: 50,
                        ceilingHeightFt: 18,
                        notes: "Client private ballroom with side load-in door",
                      },
                    },
                    missingInformation: [],
                    nextQuestion: "Got it! Let's plan your reception in your 80x50 ft ballroom.",
                    isComplete: true,
                    confidence: 0.95,
                  },
                },
              ],
            };
          }

          if (llmMode === "budget_custom_space") {
            return {
              content: "",
              tool_calls: [
                {
                  id: "tc-budget",
                  name: "submit_budget_results",
                  args: {
                    selectedVenueId: "custom-client-space",
                    selectedVendorIds: ["vendor-av-1"],
                    recommendations: [
                      {
                        type: "vendor",
                        entityId: "vendor-av-1",
                        name: "Apex Sound & Lighting",
                        reason: "Fits indoor room",
                        estimatedCost: 150000,
                      },
                    ],
                    budgetBreakdown: {
                      totalEstimatedCost: 150000,
                      lineItems: [
                        {
                          category: "Audio",
                          vendorId: "vendor-av-1",
                          description: "Line Array PA System",
                          estimatedCost: 90000,
                          quantity: 2,
                        },
                        {
                          category: "Rigging",
                          vendorId: "vendor-av-1",
                          description: "Stage Truss & Lighting Hang",
                          estimatedCost: 60000,
                        },
                      ],
                      withinBudget: true,
                      notes: "Custom space rental is INR 0.",
                    },
                    budgetSufficient: true,
                  },
                },
              ],
            };
          }

          if (llmMode === "forced_retry_succeeds" && forcedName) {
            if (forcedName === "submit_event_plan_results") {
              return {
                content: "",
                tool_calls: [
                  {
                    id: "tc-forced-plan",
                    name: forcedName,
                    args: {
                      title: "Recovered Plan",
                      summary: "Recovered via forced tool_choice",
                      requiredServices: ["Audio"],
                      venueCharacteristics: ["Indoor"],
                      estimatedInitialBudget: 250000,
                      dependencies: [],
                    },
                  },
                ],
              };
            }
          }

          return {
            content: "Plain text without tool call.",
            tool_calls: [],
          };
        }),
      }),
    };
  }),
}));

describe("Agent Upgrades: Role Routing, Forced tool_choice, CustomSpace, and Engineering Layout", () => {
  beforeEach(() => {
    capturedRoles.length = 0;
    llmMode = "plain_text_always";
  });

  describe("1. Forced tool_choice retry & failure gating", () => {
    it("recovers when initial plain-text response is retried with forced tool_choice", async () => {
      llmMode = "forced_retry_succeeds";
      const state = createDefaultGraphState({
        workflowId: "wf-forced-ok",
        eventRequirements: { eventType: "Conference", guestCount: 120, location: "Mumbai" },
      });

      const res = await eventPlanningAgentNode(state);
      expect(res.completedTasks).toContain("event_planning_agent");
      expect(res.failedTasks ?? []).toHaveLength(0);
      expect(res.eventPlan?.title).toBe("Recovered Plan");
      expect(capturedRoles).toContain("planning");
    });

    it("gates failures across all 7 LLM agents when forced tool_choice produces no structured call", async () => {
      llmMode = "plain_text_always";
      const base = createDefaultGraphState({
        workflowId: "wf-fail-gate",
        eventRequirements: { eventType: "Conference", guestCount: 100, location: "Pune", spaceMode: "eventalogy_venue" },
        eventPlan: {
          title: "Test Plan",
          summary: "Summary",
          requiredServices: ["Audio"],
          venueCharacteristics: ["Hall"],
          estimatedInitialBudget: 100000,
          dependencies: [],
        },
        candidateVenues: [{ venueId: "v1", name: "Hall A", city: "Pune", capacity: 150, venueType: "Banquet" }],
        candidateVendors: [{ vendorId: "vd1", name: "AV Co", serviceCategory: "Audio", city: "Pune" }],
        availableVenueIds: ["v1"],
        availableVendorIds: ["vd1"],
        selectedVenueId: "v1",
        selectedVendorIds: ["vd1"],
      });

      const planRes = await eventPlanningAgentNode(base);
      expect(planRes.failedTasks).toContain("event_planning_agent");
      expect(planRes.completedTasks ?? []).not.toContain("event_planning_agent");
      expect(planRes.workflowStatus).toBe("error");

      const venueRes = await venueAgentNode(base);
      expect(venueRes.failedTasks).toContain("venue_agent");
      expect(venueRes.completedTasks ?? []).not.toContain("venue_agent");

      const vendorRes = await vendorAgentNode(base);
      expect(vendorRes.failedTasks).toContain("vendor_agent");
      expect(vendorRes.completedTasks ?? []).not.toContain("vendor_agent");

      const serviceRes = await serviceAgentNode(base);
      expect(serviceRes.failedTasks).toContain("service_agent");
      expect(serviceRes.completedTasks ?? []).not.toContain("service_agent");

      const availRes = await availabilityAgentNode(base);
      expect(availRes.failedTasks).toContain("availability_agent");
      expect(availRes.completedTasks ?? []).not.toContain("availability_agent");

      const budgetRes = await budgetAgentNode(base);
      expect(budgetRes.failedTasks).toContain("budget_agent");
      expect(budgetRes.completedTasks ?? []).not.toContain("budget_agent");

      const commRes = await communicationAgentNode(base);
      expect(commRes.failedTasks).toContain("communication_agent");
      expect(commRes.completedTasks ?? []).not.toContain("communication_agent");

      expect(capturedRoles).toEqual(
        expect.arrayContaining(["planning", "fast", "budget", "chat"])
      );
    });
  });

  describe("2. End-to-End customSpace handling (intake -> venue -> budget -> engineering -> logistics)", () => {
    it("extracts spaceMode/customSpace in intake, skips catalog search in venue, enriches specs in budget, and converts ft->m in engineering", async () => {
      llmMode = "intake_custom_space";
      const intakeState = createDefaultGraphState({
        workflowId: "wf-custom-1",
        userMessage: "We are hosting a wedding reception for 180 guests in our own indoor room (80 ft x 50 ft, 18 ft ceiling) in Raipur on 2026-12-20.",
        conversationHistory: [
          new HumanMessage(
            "We are hosting a wedding reception for 180 guests in our own indoor room (80 ft x 50 ft, 18 ft ceiling) in Raipur on 2026-12-20."
          ),
        ],
      });

      const intakeOut = await eventIntakeAgentNode(intakeState);
      expect(intakeOut.eventRequirements?.spaceMode).toBe("custom");
      expect(intakeOut.eventRequirements?.customSpace?.setting).toBe("indoor");
      expect(intakeOut.eventRequirements?.customSpace?.lengthFt).toBe(80);
      expect(intakeOut.eventRequirements?.customSpace?.widthFt).toBe(50);
      expect(intakeOut.eventRequirements?.customSpace?.ceilingHeightFt).toBe(18);
      expect(capturedRoles).toContain("chat");

      // Venue agent skips catalog search when spaceMode === "custom"
      const venueOut = await venueAgentNode(
        createDefaultGraphState({
          workflowId: "wf-custom-1",
          eventRequirements: intakeOut.eventRequirements!,
        })
      );
      expect(venueOut.completedTasks).toContain("venue_agent");
      expect(venueOut.selectedVenueId).toBe("custom-client-space");
      expect(venueOut.candidateVenues?.[0]?.basePrice).toBe(0);

      // Budget agent preserves custom space and derives electricalSpec / riggingSpec
      llmMode = "budget_custom_space";
      const budgetOut = await budgetAgentNode(
        createDefaultGraphState({
          workflowId: "wf-custom-1",
          eventRequirements: intakeOut.eventRequirements!,
          candidateVenues: venueOut.candidateVenues!,
          availableVenueIds: ["custom-client-space"],
          candidateVendors: [{ vendorId: "vendor-av-1", name: "Apex Sound & Lighting", serviceCategory: "Audio", city: "Raipur" }],
          availableVendorIds: ["vendor-av-1"],
        })
      );
      expect(budgetOut.completedTasks).toContain("budget_agent");
      expect(budgetOut.selectedVenueId).toBe("custom-client-space");
      // Budget agent must NOT fabricate electrical/rigging specs from keywords.
      expect(budgetOut.budgetBreakdown?.lineItems[0]?.electricalSpec).toBeUndefined();
      expect(budgetOut.budgetBreakdown?.lineItems[1]?.riggingSpec).toBeUndefined();

      // Engineering verification converts ft -> m, skips indoor wind load, runs 2D solver & 3D scene with exact dimensions
      const engOut = await engineeringVerificationAgentNode(
        createDefaultGraphState({
          workflowId: "wf-custom-1",
          eventRequirements: intakeOut.eventRequirements!,
          selectedVenueId: "custom-client-space",
          budgetBreakdown: budgetOut.budgetBreakdown!,
          metadata: {
            includeSpatialCadLayout: true,
            includeMultiDisciplinePhysics: true,
            include3dScene: true,
          },
        })
      );

      expect(engOut.completedTasks).toContain("engineering_verification_agent");

      const layoutArt = engOut.artifacts?.find((a) => a.artifactId.startsWith("spatial-layout-"));
      expect(layoutArt).toBeDefined();
      expect(layoutArt?.metadata?.roomLengthM).toBeCloseTo(80 * 0.3048, 1);
      expect(layoutArt?.metadata?.roomWidthM).toBeCloseTo(50 * 0.3048, 1);
      expect(layoutArt?.metadata?.constraintValidation).toBeDefined();
      expect(layoutArt?.metadata?.constraintValidation.totalElementsChecked).toBeGreaterThan(0);

      const sceneArt = engOut.artifacts?.find((a) => a.artifactId.startsWith("spatial-3d-"));
      expect(sceneArt).toBeDefined();
      const sceneJson = JSON.parse(sceneArt!.content);
      expect(sceneJson.roomDepthM).toBeCloseTo(80 * 0.3048, 1);
      expect(sceneJson.roomWidthM).toBeCloseTo(50 * 0.3048, 1);
      expect(sceneJson.roomHeightM).toBeCloseTo(18 * 0.3048, 1);

      const multiPhysicsArt = engOut.artifacts?.find((a) => a.artifactId.startsWith("multi-physics-"));
      expect(multiPhysicsArt).toBeDefined();
      const mpJson = JSON.parse(multiPhysicsArt!.content);
      expect(mpJson.windAudit.skippedReason).toContain("indoor custom space");
      expect(multiPhysicsArt!.summary).toContain("N/A (INDOOR)");

      // Logistics agent marks status success even with conflicts and preserves custom space assumptions
      const logOut = await logisticsAgentNode(
        createDefaultGraphState({
          workflowId: "wf-custom-1",
          eventRequirements: intakeOut.eventRequirements!,
          budgetBreakdown: budgetOut.budgetBreakdown!,
          metadata: { setupWindowHours: 1 }, // intentionally tight to trigger conflict
        })
      );
      expect(logOut.agentHistory?.[0]?.status).toBe("success");
      expect(logOut.artifacts?.[0]?.assumptions?.some((a) => a.includes("Client custom indoor space"))).toBe(true);
    });
  });

  describe("3. VenueSpatialEgressSpec lengthM/widthM -> 3D scene & eventType seating", () => {
    it("reads lengthM/widthM from VenueSpatialEgressSpec instead of falling back to 25x40x6m and sets wedding seating to dining_banquet", async () => {
      const engOut = await engineeringVerificationAgentNode(
        createDefaultGraphState({
          workflowId: "wf-venue-dims-1",
          eventRequirements: {
            eventType: "Royal Wedding Banquet",
            guestCount: 200,
          },
          metadata: {
            includeSpatialCadLayout: true,
            include3dScene: true,
            venueSpatialEgressSpecification: {
              source: "Measured Hall Spec",
              lengthM: 34,
              widthM: 19,
              ceilingHeightM: 8.5,
              areaM2: 646,
              exits: [{ id: "EX-1", label: "South Exit", clearWidthM: 2.4, isClearAndUnobstructed: true }],
            },
          },
        })
      );

      const lifeSafetyArt = engOut.artifacts?.find((a) => a.artifactId.startsWith("life-safety-egress-"));
      expect(lifeSafetyArt?.content).toContain("dining_banquet");

      const sceneArt = engOut.artifacts?.find((a) => a.artifactId.startsWith("spatial-3d-"));
      const sceneJson = JSON.parse(sceneArt!.content);
      expect(sceneJson.roomDepthM).toBe(34);
      expect(sceneJson.roomWidthM).toBe(19);
      expect(sceneJson.roomHeightM).toBe(8.5);
    });
  });
});
