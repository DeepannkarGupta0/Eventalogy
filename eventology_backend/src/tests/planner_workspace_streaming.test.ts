import express from "express";
import axios from "axios";
import { Server } from "http";
import { HumanMessage } from "@langchain/core/messages";

const mockEventSet = jest.fn().mockResolvedValue({});
const mockEventGet = jest.fn().mockResolvedValue({ exists: false });

const mockDb = {
  collection: jest.fn((name: string) => ({
    doc: jest.fn((_id?: string) => ({
      get: name === "events" ? mockEventGet : jest.fn().mockResolvedValue({ exists: false }),
      set: name === "events" ? mockEventSet : jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
      id: _id || "mock-doc-id",
    })),
    where: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    get: jest.fn().mockResolvedValue({ docs: [], empty: true }),
    add: jest.fn().mockResolvedValue({ id: "mock-added-id" }),
  })),
};

jest.mock("../config/firebase", () => ({
  db: mockDb,
  hasFirestoreCredentials: false,
  isEmulatorMode: false,
}));

jest.mock("../middleware/auth", () => ({
  verifyFirebaseToken: (req: any, _res: any, next: any) => {
    req.user = { uid: req.headers["x-test-uid"] || "planner-user-1" };
    next();
  },
}));

const mockGraphInvoke = jest.fn();
const mockGraphStream = jest.fn();
const mockGraphGetState = jest.fn();

jest.mock("../graph", () => ({
  eventologyAgentApp: {
    invoke: (...args: any[]) => mockGraphInvoke(...args),
    stream: (...args: any[]) => mockGraphStream(...args),
    getState: (...args: any[]) => mockGraphGetState(...args),
  },
}));

let mockLLMInvoke = jest.fn();
jest.mock("../llm/provider", () => ({
  getLLMProvider: jest.fn(() => ({
    bindTools: jest.fn(() => ({
      invoke: (...args: any[]) => mockLLMInvoke(...args),
    })),
  })),
}));

jest.mock("../services/agent_log_service", () => ({
  logAgentAction: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../services/agent_task_service", () => ({
  createAgentTask: jest.fn().mockResolvedValue("task-mock-1"),
  updateAgentTaskStatus: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../services/ai_plan_service", () => ({
  saveAIPlan: jest.fn().mockResolvedValue("ai-plan-mock-1"),
}));

jest.mock("../services/visual/image_generation_service", () => ({
  imageGenerationService: {
    generate: jest.fn().mockResolvedValue({
      success: true,
      imageUrl: "https://cdn.eventology.in/renders/launch-concept.webp",
      promptUsed: "8K custom event render",
      modelUsed: "mock-imagen",
      widthPx: 1280,
      heightPx: 720,
      category: "stage",
      aspectRatio: "16:9",
    }),
  },
}));

import {
  agentRouter,
  extractPublicState,
  normalizeInitialRequirements,
  prepareChatExecution,
} from "../api/agent_routes";
import { eventIntakeAgentNode } from "../agents/event_intake_agent";
import { eventPlanningAgentNode } from "../agents/event_planning_agent";
import { createDefaultGraphState } from "../graph/state";

function parseSseFrames(raw: string): Array<{ event: string; data: any }> {
  const frames: Array<{ event: string; data: any }> = [];
  const blocks = raw.split(/\r?\n\r?\n/).filter((b) => b.trim().length > 0);
  for (const block of blocks) {
    let event = "message";
    const dataLines: string[] = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith("event:")) {
        event = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }
    const dataStr = dataLines.join("\n");
    let data: any = dataStr;
    try {
      data = JSON.parse(dataStr);
    } catch {
      // keep raw string
    }
    frames.push({ event, data });
  }
  return frames;
}

describe("5-Step Planner Seeding, Custom Requirements & AI Workspace SSE Streaming", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockEventGet.mockResolvedValue({ exists: false });
    mockEventSet.mockResolvedValue({});
    mockGraphGetState.mockResolvedValue({ values: null, tasks: [] });
  });

  describe("1. normalizeInitialRequirements & prepareChatExecution", () => {
    it("seeds complete 5-step planner state with custom eventType, State->City, custom services, and customSpace", async () => {
      const prepared = await prepareChatExecution({
        message: "Create a full production plan from my 5-step brief",
        userId: "planner-user-1",
        eventId: "evt-planner-01",
        initialRequirements: {
          eventType: "Product Launch Afterparty",
          eventTitle: "Nova AI Midnight Launch",
          location: "Raipur",
          state: "Chhattisgarh",
          country: "India",
          area: "Nava Raipur",
          fullLocation: "Nava Raipur, Raipur, Chhattisgarh, India",
          spaceMode: "custom",
          customSpace: {
            environment: "Rooftop",
            lengthFt: 80,
            widthFt: 50,
            ceilingHeightFt: 16,
            photoNames: ["rooftop-view.jpg"],
            photoUrls: ["https://cdn.eventology.in/spaces/rooftop.jpg"],
            notes: "Open terrace overlooking lake; needs wind ballast",
          },
          dateStr: "2026-12-20",
          guestCount: 220,
          budgetStr: "Flexible / Request Quote",
          preferences: ["Custom Rooftop Space", "Drone Light Show", "Specialty Mixology Bar"],
        },
      });

      expect(prepared.ok).toBe(true);
      const state = prepared.data!.initialState;

      expect(state.intakeComplete).toBe(true);
      expect(state.currentAgent).toBe("orchestrator_agent");
      expect(state.currentStage).toBe("planning");
      expect(state.userMessage).toContain("Create a full production plan");
      expect(state.completedTasks).toEqual(["event_intake_agent"]);
      expect(state.eventId).toBe("evt-planner-01");

      expect(state.eventRequirements.eventType).toBe("Product Launch Afterparty");
      expect(state.eventRequirements.eventTitle).toBe("Nova AI Midnight Launch");
      expect(state.eventRequirements.location).toBe("Raipur");
      expect(state.eventRequirements.state).toBe("Chhattisgarh");
      expect(state.eventRequirements.fullLocation).toBe("Nava Raipur, Raipur, Chhattisgarh, India");
      expect(state.eventRequirements.guestCount).toBe(220);
      expect(state.eventRequirements.preferences).toEqual([
        "Custom Rooftop Space",
        "Drone Light Show",
        "Specialty Mixology Bar",
      ]);
      expect(state.eventRequirements.customSpace).toEqual({
        environment: "Rooftop",
        lengthFt: 80,
        widthFt: 50,
        ceilingHeightFt: 16,
        photoNames: ["rooftop-view.jpg"],
        photoUrls: ["https://cdn.eventology.in/spaces/rooftop.jpg"],
        notes: "Open terrace overlooking lake; needs wind ballast",
      });

      expect(state.metadata.source).toBe("5_step_planner");
      expect(state.metadata.state).toBe("Chhattisgarh");
      expect(state.metadata.fullLocation).toBe("Nava Raipur, Raipur, Chhattisgarh, India");
      expect(state.metadata.spaceMode).toBe("custom");
      expect(state.metadata.customSpace).toEqual(state.eventRequirements.customSpace);
      // Heavy optional artifacts are OFF by default and must be requested explicitly
      expect(state.metadata.includeSpatialCadLayout).toBe(false);
      expect(state.metadata.includeConceptVisual).toBe(false);
      expect(state.metadata.includeMultiDisciplinePhysics).toBe(false);
      expect(state.metadata.include3dScene).toBe(false);
    });

    it("derives location from city, synthesizes fullLocation from State->City, and parses numeric guestCount + customServices", async () => {
      const normalized = normalizeInitialRequirements({
        eventType: "  Civic Hackathon  ",
        city: "Bhilai",
        state: "Chhattisgarh",
        country: "India",
        dateStr: "2026-11-15",
        guestCount: "350" as any,
        preferences: ["High-Speed Wi-Fi"],
        customServices: ["24h Espresso Bar", "High-Speed Wi-Fi"],
      });

      expect(normalized.eventType).toBe("Civic Hackathon");
      expect(normalized.location).toBe("Bhilai");
      expect(normalized.city).toBe("Bhilai");
      expect(normalized.state).toBe("Chhattisgarh");
      expect(normalized.fullLocation).toBe("Bhilai, Chhattisgarh, India");
      expect(normalized.guestCount).toBe(350);
      expect(normalized.preferences).toEqual(["High-Speed Wi-Fi", "24h Espresso Bar"]);

      const prepared = await prepareChatExecution({
        message: "Run hackathon plan",
        userId: "planner-user-1",
        initialRequirements: normalized,
      });

      expect(prepared.ok).toBe(true);
      expect(prepared.data!.initialState.intakeComplete).toBe(true);
      expect(prepared.data!.initialState.metadata.source).toBe("5_step_planner");
    });

    it("falls back to event_intake_agent when initialRequirements is incomplete", async () => {
      const prepared = await prepareChatExecution({
        message: "Help me plan an alumni gala in Kochi",
        userId: "planner-user-1",
        initialRequirements: {
          eventType: "Alumni Gala",
          city: "Kochi",
          state: "Kerala",
        },
      });

      expect(prepared.ok).toBe(true);
      const state = prepared.data!.initialState;
      expect(state.intakeComplete).toBe(false);
      expect(state.currentAgent).toBe("event_intake_agent");
      expect(state.currentStage).toBe("intake");
      expect(state.userMessage).toBe("Help me plan an alumni gala in Kochi");
      expect(state.completedTasks).toEqual([]);
      expect(state.metadata.source).toBe("chat_stream");
      expect(state.eventRequirements.fullLocation).toBe("Kochi, Kerala");
    });

    it("enforces event ownership on new chats and workflow ownership on continuations", async () => {
      mockEventGet.mockResolvedValueOnce({
        exists: true,
        data: () => ({ customerId: "other-user" }),
      });

      const forbiddenEvent = await prepareChatExecution({
        message: "Hi",
        userId: "planner-user-1",
        eventId: "evt-foreign",
      });
      expect(forbiddenEvent).toEqual({
        ok: false,
        status: 403,
        error: "Access denied. You do not own this event.",
      });

      mockGraphGetState.mockResolvedValueOnce({ values: null });
      const notFound = await prepareChatExecution({
        message: "Continue",
        conversationId: "conv-missing",
        userId: "planner-user-1",
      });
      expect(notFound.ok).toBe(false);
      expect(notFound.status).toBe(404);

      mockGraphGetState.mockResolvedValueOnce({
        values: { workflowId: "conv-owned", userId: "planner-user-1", eventId: "evt-1" },
      });
      const mismatchedEvent = await prepareChatExecution({
        message: "Continue",
        conversationId: "conv-owned",
        userId: "planner-user-1",
        eventId: "evt-2",
      });
      expect(mismatchedEvent.ok).toBe(false);
      expect(mismatchedEvent.status).toBe(400);
    });
  });

  describe("2. extractPublicState candidateVenues / candidateVendors & requirements", () => {
    it("slices candidateVenues to 12 and candidateVendors to 20 while preserving counts and custom requirements", () => {
      const candidateVenues = Array.from({ length: 15 }, (_, i) => ({
        venueId: `v-${i + 1}`,
        name: `Venue ${i + 1}`,
        city: "Raipur",
        capacity: 300,
        venueType: "Resort",
      }));
      const candidateVendors = Array.from({ length: 24 }, (_, i) => ({
        vendorId: `ven-${i + 1}`,
        name: `Vendor ${i + 1}`,
        serviceCategory: "Catering",
        city: "Raipur",
      }));

      const pub = extractPublicState({
        workflowId: "wf-pub-1",
        conversationId: "conv-pub-1",
        workflowStatus: "active",
        currentStage: "specialist_search",
        currentAgent: "orchestrator_agent",
        intakeComplete: true,
        eventRequirements: {
          eventType: "Art & Tech Biennale",
          state: "Karnataka",
          city: "Mysuru",
          location: "Mysuru",
          fullLocation: "Mysuru, Karnataka, India",
          preferences: ["Projection Mapping", "Custom Soundscape"],
          customSpace: { environment: "Outdoor", lengthFt: 100, widthFt: 70 },
        },
        candidateVenues,
        candidateVendors,
        availableVenueIds: ["v-1", "v-2"],
        availableVendorIds: ["ven-1"],
      });

      expect(pub.candidateVenueCount).toBe(15);
      expect(pub.candidateVendorCount).toBe(24);
      expect(pub.candidateVenues).toHaveLength(12);
      expect(pub.candidateVenues[0].venueId).toBe("v-1");
      expect(pub.candidateVenues[11].venueId).toBe("v-12");
      expect(pub.candidateVendors).toHaveLength(20);
      expect(pub.candidateVendors[19].vendorId).toBe("ven-20");
      expect(pub.eventRequirements.eventType).toBe("Art & Tech Biennale");
      expect(pub.eventRequirements.state).toBe("Karnataka");
      expect(pub.eventRequirements.customSpace.lengthFt).toBe(100);
    });
  });

  describe("3. SSE Streaming Endpoints (/chat/stream, /approve/stream) & /chat binding", () => {
    let app: express.Express;
    let server: Server;
    let baseUrl: string;

    beforeAll((done) => {
      app = express();
      app.use(express.json());
      app.use("/api/agent", agentRouter);
      server = app.listen(0, "127.0.0.1", () => {
        const addr = server.address() as any;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        done();
      });
    });

    afterAll((done) => {
      if (typeof (server as any).closeAllConnections === "function") {
        (server as any).closeAllConnections();
      }
      server.close(done);
    });

    it("POST /api/agent/chat/stream streams started, node_update, state_update, complete events and binds eventId", async () => {
      async function* fakeStream() {
        yield [
          "updates",
          {
            orchestrator_agent: {
              currentAgent: "event_planning_agent",
              currentStage: "planning",
              workflowStatus: "active",
            },
          },
        ];
        yield [
          "values",
          {
            workflowId: "wf-stream-1",
            conversationId: "wf-stream-1",
            workflowStatus: "active",
            currentStage: "planning",
            currentAgent: "event_planning_agent",
            intakeComplete: true,
            eventRequirements: {
              eventType: "Founder Fireside Mixer",
              location: "Indore",
              state: "Madhya Pradesh",
              fullLocation: "Indore, Madhya Pradesh, India",
              guestCount: 120,
              dateStr: "2026-12-10",
            },
            candidateVenues: [{ venueId: "v-ind-1", name: "Indore Loft", city: "Indore", capacity: 150, venueType: "Loft" }],
            candidateVendors: [],
            conversationHistory: [new HumanMessage("Plan my mixer")],
          },
        ];
      }

      mockGraphStream.mockResolvedValueOnce(fakeStream());
      mockGraphGetState.mockResolvedValueOnce({
        values: {
          workflowId: "wf-stream-1",
          conversationId: "wf-stream-1",
          workflowStatus: "active",
          currentStage: "planning",
          currentAgent: "orchestrator_agent",
          intakeComplete: true,
          candidateVenues: [{ venueId: "v-ind-1", name: "Indore Loft" }],
          candidateVendors: [],
          conversationHistory: [],
        },
        tasks: [],
      });

      const res = await axios.post(
        `${baseUrl}/api/agent/chat/stream`,
        {
          message: "Plan my founder fireside mixer",
          eventId: "evt-stream-99",
          initialRequirements: {
            eventType: "Founder Fireside Mixer",
            city: "Indore",
            state: "Madhya Pradesh",
            country: "India",
            guestCount: 120,
            dateStr: "2026-12-10",
            preferences: ["Acoustic Trio"],
          },
        },
        { responseType: "text", proxy: false }
      );

      expect(res.status).toBe(200);
      expect(res.headers["content-type"]).toContain("text/event-stream");

      // Verify seeded initialState passed into stream
      const [streamedInitialState] = mockGraphStream.mock.calls[0];
      expect(streamedInitialState.intakeComplete).toBe(true);
      expect(streamedInitialState.metadata.source).toBe("5_step_planner");
      expect(streamedInitialState.eventRequirements.eventType).toBe("Founder Fireside Mixer");
      expect(streamedInitialState.eventRequirements.fullLocation).toBe("Indore, Madhya Pradesh, India");

      // Verify eventId binding
      expect(mockEventSet).toHaveBeenCalledWith(
        expect.objectContaining({
          conversationId: streamedInitialState.conversationId,
          workflowId: streamedInitialState.workflowId,
        }),
        { merge: true }
      );

      const frames = parseSseFrames(res.data);
      const eventNames = frames.map((f) => f.event);
      expect(eventNames).toEqual(["started", "node_update", "state_update", "complete"]);
      expect(frames[1].data.node).toBe("orchestrator_agent");
      expect(frames[1].data.nextAgent).toBe("event_planning_agent");
      expect(frames[2].data.state.candidateVenues).toHaveLength(1);
      expect(frames[3].data.success).toBe(true);
      expect(frames[3].data.interrupted).toBe(false);
    });

    it("POST /api/agent/approve/stream validates ownership and streams approval resumption", async () => {
      mockGraphGetState
        .mockResolvedValueOnce({
          values: { workflowId: "conv-app-1", userId: "planner-user-1", eventId: "evt-app-1" },
          tasks: [],
        })
        .mockResolvedValueOnce({
          values: {
            workflowId: "conv-app-1",
            conversationId: "conv-app-1",
            userId: "planner-user-1",
            approvalStatus: "approved",
            workflowStatus: "completed",
            currentStage: "completed",
            conversationHistory: [],
          },
          tasks: [],
        });

      async function* approveStream() {
        yield [
          "updates",
          {
            approval_agent: {
              currentAgent: "booking_agent",
              currentStage: "booking",
              workflowStatus: "active",
            },
          },
        ];
      }
      mockGraphStream.mockResolvedValueOnce(approveStream());

      const res = await axios.post(
        `${baseUrl}/api/agent/approve/stream`,
        { conversationId: "conv-app-1", approved: true, note: "Proceed with booking" },
        { responseType: "text", proxy: false }
      );

      expect(res.status).toBe(200);
      const frames = parseSseFrames(res.data);
      expect(frames.map((f) => f.event)).toEqual(["started", "node_update", "complete"]);
      expect(frames[1].data.node).toBe("approval_agent");
      expect(frames[2].data.state.approvalStatus).toBe("approved");
      expect(mockEventSet).toHaveBeenCalledWith(
        expect.objectContaining({ conversationId: "conv-app-1", workflowId: "conv-app-1" }),
        { merge: true }
      );
    });
  });

  describe("4. eventIntakeAgentNode & eventPlanningAgentNode Custom Planner Support", () => {
    it("eventIntakeAgentNode preserves custom eventType, State->City, preferences, and customSpace even on fallback", async () => {
      // Simulate LLM returning plain text instead of calling submit_intake_results
      mockLLMInvoke.mockResolvedValue({
        content: "Great, I have all the details for your Indie Film Screening in Shillong!",
        tool_calls: [],
      });

      const state = createDefaultGraphState({
        workflowId: "wf-intake-custom",
        eventRequirements: {
          eventType: "Indie Film Screening",
          city: "Shillong",
          location: "Shillong",
          state: "Meghalaya",
          country: "India",
          fullLocation: "Shillong, Meghalaya, India",
          dateStr: "2026-11-28",
          guestCount: 90,
          preferences: ["4K Laser Projector", "Acoustic Carpet"],
          customSpace: {
            environment: "Indoor",
            lengthFt: 45,
            widthFt: 30,
            ceilingHeightFt: 12,
            notes: "Blackout drapes needed",
          },
        },
        conversationHistory: [new HumanMessage("Let's finalize this screening")],
      });

      const out = await eventIntakeAgentNode(state);
      expect(out.intakeComplete).toBe(true);
      expect(out.eventRequirements?.eventType).toBe("Indie Film Screening");
      expect(out.eventRequirements?.state).toBe("Meghalaya");
      expect(out.eventRequirements?.city).toBe("Shillong");
      expect(out.eventRequirements?.fullLocation).toBe("Shillong, Meghalaya, India");
      expect(out.eventRequirements?.preferences).toEqual(["4K Laser Projector", "Acoustic Carpet"]);
      expect(out.eventRequirements?.customSpace?.notes).toBe("Blackout drapes needed");
    });

    it("eventPlanningAgentNode includes custom eventType, fullLocation, customSpace, and custom services in brief and emits concept_visual", async () => {
      mockLLMInvoke.mockResolvedValueOnce({
        content: "",
        tool_calls: [
          {
            id: "tc-plan-1",
            name: "submit_event_plan_results",
            args: {
              title: "Nova AI Midnight Launch Plan",
              summary: "Bespoke rooftop product launch afterparty in Nava Raipur.",
              requiredServices: ["Stage & Lighting", "Drone Light Show", "Specialty Mixology Bar"],
              venueCharacteristics: ["Custom Rooftop Space (80ft x 50ft x 16ft)"],
              estimatedInitialBudget: 950000,
              dependencies: ["Wind ballast verification for rooftop truss"],
            },
          },
        ],
      });

      const state = createDefaultGraphState({
        workflowId: "wf-plan-custom",
        eventId: "evt-custom-1",
        eventRequirements: {
          eventType: "Product Launch Afterparty",
          eventTitle: "Nova AI Midnight Launch",
          location: "Raipur",
          city: "Raipur",
          state: "Chhattisgarh",
          country: "India",
          fullLocation: "Nava Raipur, Raipur, Chhattisgarh, India",
          spaceMode: "custom",
          customSpace: {
            environment: "Rooftop",
            lengthFt: 80,
            widthFt: 50,
            ceilingHeightFt: 16,
            photoNames: ["terrace.jpg"],
            notes: "Open terrace overlooking lake",
          },
          dateStr: "2026-12-20",
          guestCount: 220,
          budgetStr: "Flexible / Request Quote",
          preferences: ["Drone Light Show", "Specialty Mixology Bar"],
        },
        metadata: {
          source: "5_step_planner",
          includeConceptVisual: true,
        },
      });

      const out = await eventPlanningAgentNode(state);
      expect(out.eventPlan?.title).toBe("Nova AI Midnight Launch Plan");
      expect(out.artifacts).toHaveLength(2);

      const brief = out.artifacts![0];
      expect(brief.type).toBe("event_brief");
      expect(brief.content).toContain("Product Launch Afterparty");
      expect(brief.content).toContain("Nova AI Midnight Launch");
      expect(brief.content).toContain("Nava Raipur, Raipur, Chhattisgarh, India");
      expect(brief.content).toContain("80 ft (L) × 50 ft (W) × 16 ft (H)");
      expect(brief.content).toContain("Open terrace overlooking lake");
      expect(brief.content).toContain("Drone Light Show");
      expect(brief.content).toContain("Specialty Mixology Bar");
      expect(brief.metadata?.state).toBe("Chhattisgarh");
      expect(brief.metadata?.customSpace).toBeDefined();

      const concept = out.artifacts![1];
      expect(concept.type).toBe("concept_visual");
      expect(concept.contentUrl).toBe("https://cdn.eventology.in/renders/launch-concept.webp");
    });
  });
});
