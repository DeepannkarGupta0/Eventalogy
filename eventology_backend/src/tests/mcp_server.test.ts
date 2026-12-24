let mockAuthUser: any = { uid: "mcp-planner-001", email: "planner@eventology.in" };

jest.mock("../config/firebase", () => ({
  db: {},
  hasFirestoreCredentials: false,
  isEmulatorMode: false,
}));

jest.mock("../middleware/auth", () => ({
  verifyFirebaseToken: (req: any, res: any, next: any) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Missing or invalid Authorization header" });
    }
    req.user = mockAuthUser;
    next();
  },
}));

jest.mock("../graph", () => ({
  eventologyAgentApp: {
    getState: jest.fn().mockResolvedValue({ values: null }),
    invoke: jest.fn().mockResolvedValue({
      workflowId: "wf-mcp-mock",
      conversationId: "conv-mcp-mock",
      eventId: "evt_mock_plan_01",
      conversationHistory: [
        { type: "ai", content: "Prepared corporate summit shortlist and ₹12,50,000 production budget." },
      ],
      eventRequirements: { eventType: "Corporate Summit", city: "Mumbai", guestCount: 300 },
      budgetBreakdown: { totalEstimatedCost: 1250000 },
      recommendations: [{ title: "Grand Hyatt Ballroom", score: 0.96 }],
      candidateVenues: [],
      candidateVendors: [],
      currentStage: "planning",
    }),
  },
}));

import express from "express";
import axios from "axios";
import http, { Server } from "http";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import {
  mcpRouter,
  mcpWellKnownRouter,
  connectorKeysRouter,
} from "../api/mcp_routes";
import { ConnectorKeyService } from "../services/connector_key_service";

const app = express();
app.use(express.json());
app.use("/api/connectors", connectorKeysRouter);
app.use("/mcp", mcpRouter);
app.use("/.well-known", mcpWellKnownRouter);

let server: Server;
let baseUrl: string;

beforeAll((done) => {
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

describe("Eventalogy MCP Server, Connector Keys & Transport Suite", () => {
  beforeEach(() => {
    ConnectorKeyService.resetMemoryStore();
    mockAuthUser = { uid: "mcp-planner-001", email: "planner@eventology.in" };
  });

  describe("1. Discovery Metadata & Connector API Keys CRUD", () => {
    it("exposes public discovery metadata at /.well-known/mcp.json", async () => {
      const res = await axios.get(`${baseUrl}/.well-known/mcp.json`, { proxy: false });
      expect(res.status).toBe(200);
      expect(res.data.name).toBe("Eventalogy MCP Server");
      expect(res.data.transports.streamableHttp).toContain("/mcp");
      expect(res.data.transports.sse).toContain("/mcp/sse");
      expect(res.data.transports.stdioPackage).toBe("@eventology/mcp");

      const toolNames = res.data.tools.map((t: any) => t.name);
      expect(toolNames).toEqual(
        expect.arrayContaining([
          "search_venues",
          "validate_spatial_egress",
          "generate_floorplan_xml",
          "generate_stage_cues",
          "create_event_workspace",
          "prepare_booking_checkout",
          "plan_event_with_agent",
        ])
      );
      expect(res.data.tools).toHaveLength(21);
      expect(res.data.studioUrl).toBe("https://eventology-website.vercel.app/studio");

      // Verify reverse-proxy HTTPS headers emit https:// origin URLs
      const proxiedRes = await axios.get(`${baseUrl}/.well-known/mcp.json`, {
        headers: {
          "x-forwarded-proto": "https",
          Host: "eventology-backend-kffn.onrender.com",
        },
        proxy: false,
      });
      expect(proxiedRes.data.transports.streamableHttp).toBe("https://eventology-backend-kffn.onrender.com/mcp");
      expect(proxiedRes.data.transports.sse).toBe("https://eventology-backend-kffn.onrender.com/mcp/sse");
      expect(proxiedRes.data.authentication.keysApiEndpoint).toBe(
        "https://eventology-backend-kffn.onrender.com/api/connectors/keys"
      );
    });

    it("creates, lists, and revokes scoped evt_mcp_ API keys", async () => {
      const createRes = await axios.post(
        `${baseUrl}/api/connectors/keys`,
        { name: "Antigravity Desktop" },
        {
          headers: { Authorization: "Bearer firebase-jwt-mock" },
          proxy: false,
        }
      );

      expect(createRes.status).toBe(201);
      expect(createRes.data.success).toBe(true);
      expect(createRes.data.apiKey).toMatch(/^evt_mcp_/);
      expect(createRes.data.key.keyId).toMatch(/^ck_/);
      expect(createRes.data.key.keyHash).toBeUndefined();

      const listRes = await axios.get(`${baseUrl}/api/connectors/keys`, {
        headers: { Authorization: "Bearer firebase-jwt-mock" },
        proxy: false,
      });
      expect(listRes.status).toBe(200);
      expect(listRes.data.keys).toHaveLength(1);
      expect(listRes.data.keys[0].name).toBe("Antigravity Desktop");
      expect(listRes.data.keys[0].keyHash).toBeUndefined();

      // Another user cannot revoke this key
      mockAuthUser = { uid: "other-user-999", email: "other@eventology.in" };
      const forbiddenRevoke = await axios.delete(
        `${baseUrl}/api/connectors/keys/${createRes.data.key.keyId}`,
        {
          headers: { Authorization: "Bearer firebase-jwt-mock" },
          validateStatus: () => true,
          proxy: false,
        }
      );
      expect(forbiddenRevoke.status).toBe(403);

      // Owner can revoke
      mockAuthUser = { uid: "mcp-planner-001", email: "planner@eventology.in" };
      const revokeRes = await axios.delete(
        `${baseUrl}/api/connectors/keys/${createRes.data.key.keyId}`,
        {
          headers: { Authorization: "Bearer firebase-jwt-mock" },
          proxy: false,
        }
      );
      expect(revokeRes.status).toBe(200);
      expect(revokeRes.data.status).toBe("revoked");

      const verifyRevoked = await ConnectorKeyService.verifyKey(createRes.data.apiKey);
      expect(verifyRevoked.valid).toBe(false);
    });
  });

  describe("2. MCP Authentication Enforcement", () => {
    it("rejects unauthenticated requests to POST /mcp with 401", async () => {
      const res = await axios.post(
        `${baseUrl}/mcp`,
        { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
        { validateStatus: () => true, proxy: false }
      );
      expect(res.status).toBe(401);
    });

    it("rejects invalid evt_mcp_ keys on POST /mcp and GET /mcp/sse with 401", async () => {
      const postRes = await axios.post(
        `${baseUrl}/mcp`,
        { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
        {
          headers: { Authorization: "Bearer evt_mcp_invalid_secret" },
          validateStatus: () => true,
          proxy: false,
        }
      );
      expect(postRes.status).toBe(401);

      const sseRes = await axios.get(`${baseUrl}/mcp/sse`, {
        headers: { Authorization: "Bearer evt_mcp_invalid_secret" },
        validateStatus: () => true,
        proxy: false,
      });
      expect(sseRes.status).toBe(401);
    });
  });

  describe("3. Streamable HTTP MCP Client (tools/list & tools/call)", () => {
    it("connects via StreamableHTTPClientTransport, lists tools, and executes engineering + handoff tools", async () => {
      const { rawKey } = await ConnectorKeyService.createKey({
        userId: "mcp-planner-001",
        name: "Test Client",
      });

      const client = new Client(
        { name: "jest-mcp-client", version: "1.0.0" },
        { capabilities: {} }
      );
      const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
        requestInit: {
          headers: {
            Authorization: `Bearer ${rawKey}`,
          },
        },
      });

      await client.connect(transport);

      try {
        // 1. tools/list
        const listResult = await client.listTools();
        const names = listResult.tools.map((t) => t.name);
        expect(names).toContain("search_venues");
        expect(names).toContain("validate_spatial_egress");
        expect(names).toContain("generate_floorplan_xml");
        expect(names).toContain("generate_stage_cues");
        expect(names).toContain("create_event_workspace");
        expect(names).toContain("prepare_booking_checkout");
        expect(names).toContain("plan_event_with_agent");

        // 2. validate_spatial_egress
        const egressRes = await client.callTool({
          name: "validate_spatial_egress",
          arguments: {
            venueName: "Grand Corporate Ballroom",
            hallLengthM: 30,
            hallWidthM: 20,
            occupancyType: "assembly_dining",
            hasAutomaticSprinklers: true,
            customOccupantLoad: 300,
            doors: [
              { id: "D1", label: "North Main Exit", wall: "north", clearWidthM: 2.4, swingDirection: "outward" },
              { id: "D2", label: "South Concourse Exit", wall: "south", clearWidthM: 2.4, swingDirection: "outward" },
            ],
          },
        });
        const egressText = (egressRes.content[0] as any).text;
        const egressJson = JSON.parse(egressText);
        expect(egressJson.overallCompliance).toBe("APPROVED_NBC_2016");
        expect(egressJson.stampedProof.certificateId).toMatch(/^EV-CERT-NBC-/);

        // 3. generate_floorplan_xml
        const floorRes = await client.callTool({
          name: "generate_floorplan_xml",
          arguments: {
            venueId: "v_grand_01",
            venueName: "Grand Corporate Ballroom",
            hallLengthM: 30,
            hallWidthM: 20,
            guestCount: 240,
            arrangement: "conference_tables",
            includeStage: true,
            exits: [
              { id: "EX1", label: "North Exit", wall: "north", clearWidthM: 2.4 },
              { id: "EX2", label: "South Exit", wall: "south", clearWidthM: 2.4 },
            ],
          },
        });
        const floorJson = JSON.parse((floorRes.content[0] as any).text);
        expect(floorJson.xml).toContain("<mxGraphModel");
        expect(floorJson.embedUrl).toContain("diagrams.net");

        // 4. generate_stage_cues
        const cueRes = await client.callTool({
          name: "generate_stage_cues",
          arguments: {
            scheduledStartIso: "2026-12-20T18:00:00Z",
            actualCurrentIso: "2026-12-20T18:10:00Z",
            curfewDeadlineIso: "2026-12-20T19:00:00Z",
            fps: 25,
            cues: [
              {
                id: "c1",
                cueNumber: "LX-101",
                title: "Keynote Intro",
                department: "lighting",
                durationSec: 1200,
                isLockedDuration: true,
                actionDescription: "Stage wash + keynote spotlight",
              },
              {
                id: "c2",
                cueNumber: "AUD-102",
                title: "Panel Q&A",
                department: "audio",
                durationSec: 2400,
                isOptional: false,
                actionDescription: "Open 4 wireless lavs",
              },
            ],
          },
        });
        const cueJson = JSON.parse((cueRes.content[0] as any).text);
        expect(cueJson.smpteCues).toHaveLength(2);
        expect(cueJson.smpteCues[0].startTimecode).toBe("00:00:00:00");

        // 5. create_event_workspace
        const wsRes = await client.callTool({
          name: "create_event_workspace",
          arguments: {
            title: "Q4 Enterprise Leadership Summit",
            eventDateStr: "2026-12-20",
            city: "Mumbai",
            eventType: "Corporate Summit",
            guestCount: 250,
            budget: 1500000,
          },
        });
        const wsJson = JSON.parse((wsRes.content[0] as any).text);
        expect(wsJson.success).toBe(true);
        expect(wsJson.eventId).toMatch(/^evt_mcp_/);
        expect(wsJson.studioUrl).toContain(`/my-events/${wsJson.eventId}`);

        // 6. prepare_booking_checkout (two-step human-approved checkout, never auto-charges)
        const checkoutRes = await client.callTool({
          name: "prepare_booking_checkout",
          arguments: {
            eventId: wsJson.eventId,
            venueId: "v_mayfair_raipur",
            bookingDateStr: "2026-12-20",
            estimatedAmountInr: 250000,
          },
        });
        const checkoutJson = JSON.parse((checkoutRes.content[0] as any).text);
        expect(checkoutJson.success).toBe(true);
        expect(checkoutJson.status).toBe("pending_approval");
        expect(checkoutJson.paymentStatus).toBe("unpaid");
        expect(checkoutJson.autoCharged).toBe(false);
        expect(checkoutJson.requiresHumanApproval).toBe(true);
        expect(checkoutJson.checkoutUrl).toContain(`checkoutBookingId=${checkoutJson.bookingId}`);

        // 7. plan_event_with_agent
        const planRes = await client.callTool({
          name: "plan_event_with_agent",
          arguments: {
            brief: "Plan a 300-guest corporate summit in Mumbai on 2026-12-20",
          },
        });
        const planJson = JSON.parse((planRes.content[0] as any).text);
        expect(planJson.eventId).toBe("evt_mock_plan_01");
        expect(planJson.studioUrl).toContain("/my-events/evt_mock_plan_01");
      } finally {
        await client.close();
      }
    });
  });

  describe("4. Stateless JSON-RPC POST & Legacy SSE Endpoint", () => {
    it("supports stateless JSON-RPC POST /mcp with valid evt_mcp_ API key", async () => {
      const { rawKey } = await ConnectorKeyService.createKey({
        userId: "mcp-planner-002",
        name: "Stateless Caller",
      });

      const listRes = await axios.post(
        `${baseUrl}/mcp`,
        { jsonrpc: "2.0", id: 10, method: "tools/list", params: {} },
        {
          headers: {
            Authorization: `Bearer ${rawKey}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          proxy: false,
        }
      );

      expect(listRes.status).toBe(200);
      expect(listRes.data.result.tools.length).toBeGreaterThanOrEqual(20);
    });

    it("enforces connector scopes on write/planning tools", async () => {
      const { rawKey } = await ConnectorKeyService.createKey({
        userId: "mcp-readonly-001",
        name: "Read-Only Key",
        scopes: ["mcp:read"],
      });

      const writeAttempt = await axios.post(
        `${baseUrl}/mcp`,
        {
          jsonrpc: "2.0",
          id: 11,
          method: "tools/call",
          params: {
            name: "create_event_workspace",
            arguments: {
              title: "Unauthorized Write",
              eventDateStr: "2026-12-20",
            },
          },
        },
        {
          headers: {
            Authorization: `Bearer ${rawKey}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          proxy: false,
        }
      );

      expect(writeAttempt.status).toBe(200);
      expect(writeAttempt.data.result.isError).toBe(true);
      expect(writeAttempt.data.result.content[0].text).toContain("lacks required scope");
    });

    it("opens SSE stream on GET /mcp/sse with valid API key and emits endpoint event", async () => {
      const { rawKey } = await ConnectorKeyService.createKey({
        userId: "mcp-planner-003",
        name: "SSE Client",
      });

      const firstChunk = await new Promise<string>((resolve, reject) => {
        const req = http.get(
          `${baseUrl}/mcp/sse`,
          {
            headers: {
              Authorization: `Bearer ${rawKey}`,
              Accept: "text/event-stream",
            },
          },
          (res) => {
            expect(res.statusCode).toBe(200);
            expect(res.headers["content-type"]).toContain("text/event-stream");
            res.on("data", (chunk) => {
              const text = chunk.toString("utf-8");
              if (text.includes("event: endpoint")) {
                req.destroy();
                resolve(text);
              }
            });
          }
        );
        req.on("error", reject);
        setTimeout(() => {
          req.destroy();
          reject(new Error("Timed out waiting for SSE endpoint event"));
        }, 4000);
      });

      expect(firstChunk).toContain("event: endpoint");
      expect(firstChunk).toContain("/mcp/messages?sessionId=");
    });
  });
});
