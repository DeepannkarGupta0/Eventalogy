let mockRequestUser: any = { uid: "user-p0-1", email: "user@eventology.in" };

jest.mock("../middleware/auth", () => ({
  verifyFirebaseToken: (req: any, _res: any, next: any) => {
    req.user = mockRequestUser;
    next();
  },
}));

const mockFirestoreDocs: Record<string, Record<string, any>> = {
  events: {
    "evt-p0-1": {
      eventId: "evt-p0-1",
      customerId: "user-p0-1",
      userId: "user-p0-1",
      title: "P0 Test Event",
      status: "draft",
    },
  },
};

jest.mock("../config/firebase", () => ({
  db: {
    collection: (colName: string) => ({
      doc: (docId: string) => ({
        get: jest.fn().mockImplementation(async () => {
          const docData = mockFirestoreDocs[colName]?.[docId];
          return {
            exists: !!docData,
            id: docId,
            data: () => docData,
          };
        }),
        set: jest.fn().mockImplementation(async (data: any, options?: any) => {
          if (!mockFirestoreDocs[colName]) mockFirestoreDocs[colName] = {};
          if (options?.merge && mockFirestoreDocs[colName][docId]) {
            mockFirestoreDocs[colName][docId] = {
              ...mockFirestoreDocs[colName][docId],
              ...data,
            };
          } else {
            mockFirestoreDocs[colName][docId] = { ...data };
          }
        }),
      }),
    }),
  },
}));

jest.mock("../llm/provider", () => ({
  getLLMProvider: jest.fn(),
}));

jest.mock("../services/agent_log_service", () => ({
  logAgentAction: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../services/agent_task_service", () => ({
  createAgentTask: jest.fn().mockResolvedValue("mock-task-p0"),
  updateAgentTaskStatus: jest.fn().mockResolvedValue(undefined),
}));

import express from "express";
import axios from "axios";
import { Server } from "http";
import {
  RESET_LIST_SENTINEL,
  taskListReducer,
  createDefaultGraphState,
  type CustomSpaceSpec,
  type ProductionArtifact,
} from "../graph/state";
import { orchestratorAgentNode } from "../agents/orchestrator_agent";
import { computeSafeEndTimeIso, bookingAgentNode } from "../agents/booking_agent";
import { agentRouter } from "../api/agent_routes";
import { eventologyAgentApp } from "../graph";
import { getLLMProvider } from "../llm/provider";

describe("P0 Orchestration, State, Routes & Booking Date Fixes", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
    mockRequestUser = { uid: "user-p0-1", email: "user@eventology.in" };
  });

  describe("1. state.ts RESET_LIST_SENTINEL & CustomSpaceSpec", () => {
    it("unions items normally and replaces when RESET_LIST_SENTINEL is at index 0", () => {
      const unioned = taskListReducer(["a", "b"], ["b", "c"]);
      expect(unioned).toEqual(["a", "b", "c"]);

      const replaced = taskListReducer(["a", "b", "c"], [RESET_LIST_SENTINEL, "a", "c", "a"]);
      expect(replaced).toEqual(["a", "c"]);

      const cleared = taskListReducer(["a", "b"], [RESET_LIST_SENTINEL]);
      expect(cleared).toEqual([]);
    });

    it("supports spaceMode and CustomSpaceSpec on EventRequirements", () => {
      const customSpace: CustomSpaceSpec = {
        setting: "semi_covered",
        lengthFt: 60,
        widthFt: 40,
        ceilingHeightFt: 14,
        photoNames: ["courtyard.jpg"],
        photoUrls: ["https://example.com/courtyard.jpg"],
        notes: "Stone pillars on west side",
      };
      const state = createDefaultGraphState({
        eventRequirements: {
          eventType: "Wedding",
          guestCount: 180,
          spaceMode: "custom",
          customSpace,
        },
      });
      expect(state.eventRequirements.spaceMode).toBe("custom");
      expect(state.eventRequirements.customSpace?.setting).toBe("semi_covered");
      expect(state.eventRequirements.customSpace?.lengthFt).toBe(60);
    });
  });

  describe("2. orchestrator_agent.ts Fixes", () => {
    it("handles unsupported booking modification without conversationHistory push crash", async () => {
      (getLLMProvider as jest.Mock).mockReturnValue({
        bindTools: jest.fn().mockReturnValue({
          invoke: jest.fn().mockResolvedValue({
            tool_calls: [
              {
                name: "submit_reassessment_results",
                args: {
                  requiresChange: true,
                  reasoning: "User tried to change date after booking",
                  updatedRequirements: { dateStr: "2027-01-15" },
                  invalidatedStages: ["availability"],
                  isUnsupportedModification: true,
                },
              },
            ],
          }),
        }),
      });

      const state = createDefaultGraphState({
        workflowId: "wf-locked-crash-fix",
        intakeComplete: true,
        userMessage: "Move the wedding to Jan 15",
        createdBookingIds: ["bk-001"],
        completedTasks: ["event_intake_agent", "booking_agent", "communication_agent"],
        workflowStatus: "completed",
      });

      const updates = await orchestratorAgentNode(state);
      expect(updates.conversationHistory).toHaveLength(1);
      expect(String((updates.conversationHistory![0] as any).content)).toContain("already been finalized");
    });

    it("prefixes invalidated completedTasks and cleared failedTasks with RESET_LIST_SENTINEL and preserves customSpace", async () => {
      (getLLMProvider as jest.Mock).mockReturnValue({
        bindTools: jest.fn().mockReturnValue({
          invoke: jest.fn().mockResolvedValue({
            tool_calls: [
              {
                name: "submit_reassessment_results",
                args: {
                  requiresChange: true,
                  reasoning: "Guest count increased",
                  updatedRequirements: { guestCount: 350 },
                  invalidatedStages: ["budget"],
                  isUnsupportedModification: false,
                },
              },
            ],
          }),
        }),
      });

      const state = createDefaultGraphState({
        workflowId: "wf-reset-sentinel",
        intakeComplete: true,
        userMessage: "Increase guests to 350",
        eventRequirements: {
          eventType: "Gala",
          guestCount: 200,
          spaceMode: "custom",
          customSpace: { setting: "indoor", lengthFt: 80, widthFt: 50, notes: "Existing pillar note" },
        },
        eventPlan: {
          title: "Gala",
          summary: "Gala",
          requiredServices: ["Audio"],
          venueCharacteristics: [],
          estimatedInitialBudget: 500000,
          dependencies: [],
        },
        completedTasks: [
          "event_intake_agent",
          "event_planning_agent",
          "venue_agent",
          "vendor_agent",
          "service_agent",
          "availability_agent",
          "budget_agent",
        ],
        failedTasks: ["budget_agent"],
      });

      const updates = await orchestratorAgentNode(state);
      expect(updates.completedTasks![0]).toBe(RESET_LIST_SENTINEL);
      expect(updates.completedTasks).not.toContain("budget_agent");
      expect(taskListReducer(state.completedTasks, updates.completedTasks)).not.toContain("budget_agent");
      expect(updates.failedTasks).toEqual([RESET_LIST_SENTINEL]);
      expect(taskListReducer(state.failedTasks, updates.failedTasks)).toEqual([]);
      expect(updates.eventRequirements?.spaceMode).toBe("custom");
      expect(updates.eventRequirements?.customSpace?.notes).toBe("Existing pillar note");
    });

    it("avoids partial specialist_search deadlock by dispatching only missing specialists or advancing when exhausted", async () => {
      const basePlan = {
        title: "Plan",
        summary: "Plan",
        requiredServices: ["Decor"],
        venueCharacteristics: [],
        estimatedInitialBudget: 100000,
        dependencies: [],
      };

      // Case A: 2 of 3 completed -> dispatch single missing specialist directly
      const twoDone = createDefaultGraphState({
        intakeComplete: true,
        eventPlan: basePlan,
        completedTasks: ["event_intake_agent", "event_planning_agent", "venue_agent", "service_agent"],
      });
      const resA = await orchestratorAgentNode(twoDone);
      expect(resA.currentAgent).toBe("vendor_agent");
      expect(resA.currentStage).toBe("specialist_search");

      // Case B: 1 of 3 completed -> specialist_search (graph filters out completed)
      const oneDone = createDefaultGraphState({
        intakeComplete: true,
        eventPlan: basePlan,
        completedTasks: ["event_intake_agent", "event_planning_agent", "venue_agent"],
      });
      const resB = await orchestratorAgentNode(oneDone);
      expect(resB.currentAgent).toBe("specialist_search");
      expect(resB.currentStage).toBe("specialist_search");

      // Case C: partial completion with retries exhausted -> advance cleanly to availability_agent
      const exhausted = createDefaultGraphState({
        intakeComplete: true,
        eventPlan: basePlan,
        completedTasks: ["event_intake_agent", "event_planning_agent", "venue_agent"],
        retryCount: 3,
      });
      const resC = await orchestratorAgentNode(exhausted);
      expect(resC.currentAgent).toBe("availability_agent");
      expect(resC.currentStage).toBe("availability");
    });
  });

  describe("3. agent_routes.ts prepareChatExecution & artifact sync on approve", () => {
    let app: express.Express;
    let server: Server;
    let baseURL: string;

    beforeAll((done) => {
      app = express();
      app.use(express.json());
      app.use("/api/agent", agentRouter);
      server = app.listen(0, () => {
        const port = (server.address() as any).port;
        baseURL = `http://localhost:${port}/api/agent`;
        done();
      });
    });

    afterAll((done) => {
      server.close(done);
    });

    it("preserves spaceMode, customSpace, and message notes in prepareChatExecution without blanking userMessage", async () => {
      const invokeSpy = jest.spyOn(eventologyAgentApp, "invoke").mockResolvedValue({
        workflowId: "wf-seeded",
        conversationId: "wf-seeded",
        eventId: "evt-p0-1",
        workflowStatus: "active",
        currentStage: "planning",
        currentAgent: "event_planning_agent",
        intakeComplete: true,
        eventRequirements: {},
        conversationHistory: [],
        artifacts: [],
      } as any);

      const message =
        "Create a full production plan from my 5-step brief:\n" +
        "Space Mode: Custom / Own Space (indoor, Length 55ft × Width 35ft × Roof Height 15ft)\n" +
        "Custom Space Notes: Chandelier hook in center\n" +
        "Additional Vision & Notes: Warm ivory draping";

      await axios.post(`${baseURL}/chat`, {
        eventId: "evt-p0-1",
        message,
        initialRequirements: {
          eventType: "Reception",
          location: "Raipur",
          guestCount: 150,
          dateStr: "2026-12-22",
          spaceMode: "custom",
          customSpace: {
            environment: "indoor",
            lengthFt: 55,
            widthFt: 35,
            ceilingHeightFt: 15,
            notes: "Chandelier hook in center",
          },
        },
      });

      expect(invokeSpy).toHaveBeenCalledTimes(1);
      const initialStateArg = invokeSpy.mock.calls[0][0] as any;
      expect(initialStateArg.userMessage).toBe(message);
      expect(initialStateArg.eventRequirements.spaceMode).toBe("custom");
      expect(initialStateArg.eventRequirements.customSpace).toEqual(
        expect.objectContaining({
          setting: "indoor",
          lengthFt: 55,
          widthFt: 35,
          ceilingHeightFt: 15,
          notes: "Chandelier hook in center",
        })
      );
      expect(initialStateArg.eventRequirements.preferences).toContain("Warm ivory draping");
    });

    it("syncs artifacts back to events/{eventId} on POST /approve and POST /approve/stream", async () => {
      const sampleArtifact: ProductionArtifact = {
        artifactId: "art-sync-1",
        type: "event_brief",
        title: "Synced Event Brief",
        summary: "Summary",
        version: 1,
        format: "markdown",
        mimeType: "text/markdown",
        content: "# Synced Brief",
        status: "approved",
        requiresReview: false,
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
      };

      jest.spyOn(eventologyAgentApp, "getState").mockResolvedValue({
        values: {
          workflowId: "wf-sync-1",
          userId: "user-p0-1",
          eventId: "evt-p0-1",
          approvalStatus: "approved",
          artifacts: [sampleArtifact],
        },
        tasks: [],
      } as any);

      jest.spyOn(eventologyAgentApp, "invoke").mockResolvedValue({
        workflowId: "wf-sync-1",
        userId: "user-p0-1",
        eventId: "evt-p0-1",
        approvalStatus: "approved",
        artifacts: [sampleArtifact],
        conversationHistory: [],
      } as any);

      const approveRes = await axios.post(`${baseURL}/approve`, {
        conversationId: "wf-sync-1",
        approved: true,
        note: "Looks great",
      });
      expect(approveRes.status).toBe(200);
      expect(mockFirestoreDocs.events["evt-p0-1"].artifacts).toHaveLength(1);
      expect(mockFirestoreDocs.events["evt-p0-1"].artifacts[0].artifactId).toBe("art-sync-1");

      // Clear artifacts and verify /approve/stream syncs them back
      mockFirestoreDocs.events["evt-p0-1"].artifacts = [];
      jest.spyOn(eventologyAgentApp, "stream").mockImplementation(async function* () {
        yield ["values", { workflowId: "wf-sync-1", eventId: "evt-p0-1", artifacts: [sampleArtifact] }];
      } as any);

      const streamRes = await axios.post(`${baseURL}/approve/stream`, {
        conversationId: "wf-sync-1",
        approved: true,
      });
      expect(streamRes.status).toBe(200);
      expect(mockFirestoreDocs.events["evt-p0-1"].artifacts).toHaveLength(1);
      expect(mockFirestoreDocs.events["evt-p0-1"].artifacts[0].artifactId).toBe("art-sync-1");
    });
  });

  describe("4. booking_agent.ts safe date helper", () => {
    it("falls back cleanly on non-ISO date strings without throwing RangeError", async () => {
      expect(() => computeSafeEndTimeIso("next weekend")).not.toThrow();
      expect(() => computeSafeEndTimeIso("TBD")).not.toThrow();
      expect(() => computeSafeEndTimeIso("")).not.toThrow();
      expect(computeSafeEndTimeIso("2026-12-20")).toBe("2026-12-20T08:00:00.000Z");
      expect(computeSafeEndTimeIso("20/12/2026")).toBe("2026-12-20T08:00:00.000Z");

      (getLLMProvider as jest.Mock).mockReturnValue({
        bindTools: jest.fn().mockReturnValue({
          invoke: jest.fn().mockResolvedValue({
            tool_calls: [
              {
                name: "submit_booking_results",
                args: {
                  createdEventId: "evt-non-iso",
                  createdEnquiryIds: [],
                  createdBookingIds: [],
                  createdAllocationIds: [],
                  summary: "Handled non-ISO date cleanly",
                  skippedItems: [],
                },
              },
            ],
          }),
        }),
      });

      const state = createDefaultGraphState({
        approvalStatus: "approved",
        eventRequirements: {
          eventType: "Birthday",
          guestCount: 60,
          dateStr: "next weekend",
        },
      });
      const res = await bookingAgentNode(state);
      expect(res.completedTasks).toContain("booking_agent");
      expect(res.eventId).toBe("evt-non-iso");
    });
  });
});
