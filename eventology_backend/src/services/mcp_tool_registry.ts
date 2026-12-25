import { randomUUID } from "crypto";
import { z } from "zod";
import { HumanMessage } from "@langchain/core/messages";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { db, hasFirestoreCredentials, isEmulatorMode } from "../config/firebase";
import { eventologyAgentApp } from "../graph";
import { createDefaultGraphState } from "../graph/state";
import { availabilityService } from "./availability_service";
import { SpatialEgressEngine } from "./spatial/spatial_egress_engine";
import { SpatialLayoutGenerator } from "./spatial/spatial_layout_generator";
import { DrawIoXmlSerializer } from "./spatial/drawio_xml_serializer";
import { StageCueEngine, type LiveCue } from "./ops/stage_cue_engine";
import {
  searchVenuesTool,
  getVenueDetailsTool,
  getVenuePricingTool,
} from "../tools/venues";
import {
  searchVendorsByServiceTool,
  getVendorDetailsTool,
  getVendorPricingTool,
} from "../tools/vendors";
import {
  getAllCategoriesTool,
  getEventTypesTool,
  getLocationsTool,
  getPackagesTool,
  getPackagePricingTool,
} from "../tools/services";
import {
  checkVenueAvailabilityTool,
  checkVendorAvailabilityTool,
} from "../tools/availability";
import { createEnquiryTool } from "../tools/bookings";
import { generateConceptVisualTool } from "../tools/visual_generation";
import { buildStudioLink } from "../utils/studio_links";

export interface McpAuthContext {
  userId: string | null;
  authMethod: "api_key" | "firebase" | "anonymous";
  keyId?: string;
  scopes?: string[];
}

export interface McpToolMetadata {
  name: string;
  category: "discovery" | "engineering" | "planning" | "handoff";
  description: string;
  requiresAuth: boolean;
}

const STUDIO_BASE_URL = (process.env.EVENTOLOGY_APP_URL || "https://eventology-website.vercel.app/studio").replace(/\/+$/, "");

// In-memory workspace/draft booking fallback when Firestore is offline/test
const inMemoryDraftEvents = new Map<string, any>();
const inMemoryDraftBookings = new Map<string, any>();

function shouldUseFirestore(): boolean {
  if (!hasFirestoreCredentials || !db || typeof db.collection !== "function") {
    return false;
  }
  const isRealFirestore = db.constructor?.name === "Firestore";
  if (process.env.NODE_ENV === "test" && !isEmulatorMode && isRealFirestore) {
    return false;
  }
  return true;
}

export function buildStudioEventUrl(eventId: string, query?: Record<string, string>): string {
  return buildStudioLink(`/my-events/${encodeURIComponent(eventId)}`, query);
}

function textResult(payload: unknown, isError = false) {
  const text = typeof payload === "string" ? payload : JSON.stringify(payload, null, 2);
  return {
    ...(isError ? { isError: true } : {}),
    content: [{ type: "text" as const, text }],
  };
}

function parseJsonOrString(raw: unknown): unknown {
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

function requireUser(context: McpAuthContext): string | null {
  if (!context.userId || !context.userId.trim()) {
    return null;
  }
  return context.userId.trim();
}

function requireScope(
  context: McpAuthContext,
  allowedScopes: Array<"mcp:read" | "mcp:plan" | "mcp:write">
): string | null {
  const userId = requireUser(context);
  if (!userId) {
    return "Authentication required. Provide a valid Bearer evt_mcp_... API key or Firebase token.";
  }
  if (Array.isArray(context.scopes) && context.scopes.length > 0) {
    const hasScope = allowedScopes.some((s) => context.scopes!.includes(s));
    if (!hasScope) {
      return `Forbidden: Connector key lacks required scope (${allowedScopes.join(" or ")}).`;
    }
  }
  return null;
}

export const MCP_TOOL_CATALOG: McpToolMetadata[] = [
  { name: "list_event_types", category: "discovery", description: "List supported corporate and social event types.", requiresAuth: false },
  { name: "list_locations", category: "discovery", description: "List active cities/locations supported by Eventalogy.", requiresAuth: false },
  { name: "list_service_categories", category: "discovery", description: "List active production and hospitality service categories.", requiresAuth: false },
  { name: "search_venues", category: "discovery", description: "Search verified venues by city, capacity, and venue type.", requiresAuth: false },
  { name: "get_venue_details", category: "discovery", description: "Get full technical and amenity details for a venue.", requiresAuth: false },
  { name: "get_venue_pricing", category: "discovery", description: "Get pricing ranges and model for a venue.", requiresAuth: false },
  { name: "search_vendors", category: "discovery", description: "Search production crews and vendors by service category.", requiresAuth: false },
  { name: "get_vendor_details", category: "discovery", description: "Get full profile details for a vendor.", requiresAuth: false },
  { name: "get_vendor_pricing", category: "discovery", description: "Get pricing details for a vendor.", requiresAuth: false },
  { name: "get_packages", category: "discovery", description: "Get bundled event packages.", requiresAuth: false },
  { name: "get_package_pricing", category: "discovery", description: "Get pricing and inclusions for a package.", requiresAuth: false },
  { name: "check_venue_availability", category: "discovery", description: "Check authoritative venue availability for a date.", requiresAuth: false },
  { name: "check_vendor_availability", category: "discovery", description: "Check authoritative vendor availability for a date.", requiresAuth: false },
  { name: "validate_spatial_egress", category: "engineering", description: "Run deterministic NBC 2016 / NFPA 101 life-safety egress verification.", requiresAuth: false },
  { name: "generate_floorplan_xml", category: "engineering", description: "Generate deterministic Draw.io mxGraphModel XML floorplan and embed URL.", requiresAuth: false },
  { name: "generate_stage_cues", category: "engineering", description: "Generate SMPTE show cues and curfew time-compression schedule.", requiresAuth: false },
  { name: "generate_concept_visual", category: "engineering", description: "Generate a photorealistic 8K event production concept render.", requiresAuth: true },
  { name: "plan_event", category: "planning", description: "Create an Eventalogy event plan with recommendations and budget.", requiresAuth: true },
  { name: "create_event_workspace", category: "handoff", description: "Create a draft corporate event workspace and return its Eventalogy Studio URL.", requiresAuth: true },
  { name: "create_vendor_enquiry", category: "handoff", description: "Send a non-binding availability enquiry to a vendor for an event.", requiresAuth: true },
  { name: "prepare_booking_checkout", category: "handoff", description: "Validate availability and create a pending checkout URL for human approval (never auto-charges).", requiresAuth: true },
];

export function createEventalogyMcpServer(context: McpAuthContext): McpServer {
  const server = new McpServer(
    {
      name: "eventology-mcp",
      version: "1.0.0",
    },
    {
      capabilities: {
        tools: {},
      },
      instructions:
        "Eventalogy MCP Server exposes deterministic corporate event discovery, NBC 2016 spatial safety proofs, Draw.io floorplans, show-cue timing, structured event planning, and two-step human-approved checkout links.",
    }
  );

  // â”€â”€â”€ 1. Discovery & Pricing (Read-Only) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  server.registerTool(
    "list_event_types",
    {
      title: "List Event Types",
      description: "Returns active event types supported by Eventalogy (e.g., Corporate Summit, Product Launch, Gala).",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => {
      const raw = await getEventTypesTool.invoke({});
      return textResult(parseJsonOrString(raw));
    }
  );

  server.registerTool(
    "list_locations",
    {
      title: "List Locations",
      description: "Returns active cities and states supported by Eventalogy.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => {
      const raw = await getLocationsTool.invoke({});
      return textResult(parseJsonOrString(raw));
    }
  );

  server.registerTool(
    "list_service_categories",
    {
      title: "List Service Categories",
      description: "Returns active service and production crew categories in Eventalogy.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => {
      const raw = await getAllCategoriesTool.invoke({});
      return textResult(parseJsonOrString(raw));
    }
  );

  server.registerTool(
    "search_venues",
    {
      title: "Search Venues",
      description: "Search verified Eventalogy venues by city, capacity range, and venue type.",
      inputSchema: {
        city: z.string().optional().describe("City name to filter by"),
        minCapacity: z.number().optional().describe("Minimum guest capacity required"),
        maxCapacity: z.number().optional().describe("Maximum guest capacity needed"),
        venueType: z.string().optional().describe("Venue type ID or category e.g. vt_banquet, vt_resort"),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      const raw = await searchVenuesTool.invoke(args);
      return textResult(parseJsonOrString(raw));
    }
  );

  server.registerTool(
    "get_venue_details",
    {
      title: "Get Venue Details",
      description: "Retrieve full specifications, amenities, and spatial metadata for a venue by ID.",
      inputSchema: {
        venueId: z.string().describe("Firestore document ID of the venue"),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ venueId }) => {
      const raw = await getVenueDetailsTool.invoke({ venueId });
      return textResult(parseJsonOrString(raw));
    }
  );

  server.registerTool(
    "get_venue_pricing",
    {
      title: "Get Venue Pricing",
      description: "Retrieve pricing range and model for a specific venue.",
      inputSchema: {
        venueId: z.string().describe("Firestore document ID of the venue"),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ venueId }) => {
      const raw = await getVenuePricingTool.invoke({ venueId });
      return textResult(parseJsonOrString(raw));
    }
  );

  server.registerTool(
    "search_vendors",
    {
      title: "Search Vendors",
      description: "Search active production crews and vendors by service category (e.g., AV Production, Catering, Staging, Photography).",
      inputSchema: {
        serviceCategory: z.string().describe("Service category name e.g. Catering, Photography, AV Production"),
        city: z.string().optional().describe("Optional city filter"),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      const raw = await searchVendorsByServiceTool.invoke(args);
      return textResult(parseJsonOrString(raw));
    }
  );

  server.registerTool(
    "get_vendor_details",
    {
      title: "Get Vendor Details",
      description: "Retrieve full profile and portfolio metadata for a vendor by ID.",
      inputSchema: {
        vendorId: z.string().describe("Firestore document ID of the vendor"),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ vendorId }) => {
      const raw = await getVendorDetailsTool.invoke({ vendorId });
      return textResult(parseJsonOrString(raw));
    }
  );

  server.registerTool(
    "get_vendor_pricing",
    {
      title: "Get Vendor Pricing",
      description: "Retrieve rate range, base day rate, and pricing model for a vendor.",
      inputSchema: {
        vendorId: z.string().describe("Firestore document ID of the vendor"),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ vendorId }) => {
      const raw = await getVendorPricingTool.invoke({ vendorId });
      return textResult(parseJsonOrString(raw));
    }
  );

  server.registerTool(
    "get_packages",
    {
      title: "Get Packages",
      description: "Retrieve bundled corporate or social event packages.",
      inputSchema: {
        eventType: z.string().optional().describe("Optional event type filter"),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      const raw = await getPackagesTool.invoke(args);
      return textResult(parseJsonOrString(raw));
    }
  );

  server.registerTool(
    "get_package_pricing",
    {
      title: "Get Package Pricing",
      description: "Retrieve price and inclusions for a specific bundled package.",
      inputSchema: {
        packageId: z.string().describe("Firestore package document ID"),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ packageId }) => {
      const raw = await getPackagePricingTool.invoke({ packageId });
      return textResult(parseJsonOrString(raw));
    }
  );

  server.registerTool(
    "check_venue_availability",
    {
      title: "Check Venue Availability",
      description: "Check authoritative venue availability on an ISO date (YYYY-MM-DD), including turnaround buffers and capacity.",
      inputSchema: {
        venueId: z.string().describe("Firestore venue ID"),
        dateStr: z.string().describe("Event date in ISO format (e.g. 2026-12-20)"),
        durationHours: z.number().optional().describe("Event duration in hours (default 4)"),
        quantity: z.number().optional().describe("Capacity units needed (default 1)"),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      const raw = await checkVenueAvailabilityTool.invoke(args);
      return textResult(parseJsonOrString(raw));
    }
  );

  server.registerTool(
    "check_vendor_availability",
    {
      title: "Check Vendor Availability",
      description: "Check authoritative vendor crew availability on an ISO date (YYYY-MM-DD).",
      inputSchema: {
        vendorId: z.string().describe("Firestore vendor ID"),
        dateStr: z.string().describe("Event date in ISO format (e.g. 2026-12-20)"),
        durationHours: z.number().optional().describe("Duration in hours (default 4)"),
        quantity: z.number().optional().describe("Crew units needed (default 1)"),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      const raw = await checkVendorAvailabilityTool.invoke(args);
      return textResult(parseJsonOrString(raw));
    }
  );

  // â”€â”€â”€ 2. Deterministic Engineering & Production â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  server.registerTool(
    "validate_spatial_egress",
    {
      title: "Validate Spatial Egress (NBC 2016 / NFPA 101)",
      description:
        "Deterministic NBC 2016 Part 4 & NFPA 101 life-safety egress verification: computes occupant load, required exit count/width, diagonal remoteness, travel distance, evacuation clearance time, and cryptographic verification certificate.",
      inputSchema: {
        venueName: z.string().optional().describe("Venue or hall name"),
        hallLengthM: z.number().positive().describe("Hall length in meters"),
        hallWidthM: z.number().positive().describe("Hall width in meters"),
        occupancyType: z
          .enum([
            "assembly_concentrated",
            "assembly_dining",
            "assembly_standing",
            "exhibition",
            "outdoor_lawn",
          ])
          .describe("Occupancy layout classification"),
        hasAutomaticSprinklers: z.boolean().optional().default(false),
        customOccupantLoad: z.number().int().positive().optional(),
        doors: z
          .array(
            z.object({
              id: z.string(),
              label: z.string(),
              wall: z.enum(["north", "south", "east", "west"]),
              clearWidthM: z.number().positive(),
              swingDirection: z.enum(["inward", "outward"]),
              startPointM: z.object({ x: z.number(), y: z.number() }).optional(),
              endPointM: z.object({ x: z.number(), y: z.number() }).optional(),
              isSubstandardAssemblyDoor: z.boolean().optional(),
            })
          )
          .min(1)
          .describe("Exit doorways around the hall perimeter"),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      const report = SpatialEgressEngine.evaluateEgress({
        venueName: args.venueName,
        hallLengthM: args.hallLengthM,
        hallWidthM: args.hallWidthM,
        occupancyType: args.occupancyType,
        hasAutomaticSprinklers: args.hasAutomaticSprinklers,
        customOccupantLoad: args.customOccupantLoad,
        doors: args.doors.map((d) => ({
          id: d.id,
          label: d.label,
          wall: d.wall,
          clearWidthM: d.clearWidthM,
          swingDirection: d.swingDirection,
          startPointM: d.startPointM ? { x: d.startPointM.x, y: d.startPointM.y } : undefined,
          endPointM: d.endPointM ? { x: d.endPointM.x, y: d.endPointM.y } : undefined,
          isSubstandardAssemblyDoor: d.isSubstandardAssemblyDoor,
        })),
      });
      return textResult(report);
    }
  );

  server.registerTool(
    "generate_floorplan_xml",
    {
      title: "Generate Draw.io Floorplan XML",
      description:
        "Deterministically builds a scaled 2D spatial layout model and serializes it to industry-standard Draw.io (diagrams.net) mxGraphModel XML plus an interactive embed URL.",
      inputSchema: {
        venueId: z.string().default("custom-venue"),
        venueName: z.string().describe("Venue name for drawing title block"),
        workflowId: z.string().optional().describe("Optional workflow or event ID"),
        hallLengthM: z.number().positive().describe("Hall length in meters"),
        hallWidthM: z.number().positive().describe("Hall width in meters"),
        guestCount: z.number().int().positive().describe("Declared guest/occupant count"),
        arrangement: z
          .enum([
            "conference_tables",
            "theatre_chairs_only",
            "dining_banquet",
            "standing_reception",
            "fixed_seating",
          ])
          .optional()
          .default("conference_tables"),
        includeStage: z.boolean().optional().default(true),
        stageWidthM: z.number().positive().optional(),
        stageDepthM: z.number().positive().optional(),
        exits: z
          .array(
            z.object({
              id: z.string(),
              label: z.string(),
              wall: z.enum(["north", "south", "east", "west"]).optional(),
              clearWidthM: z.number().positive(),
            })
          )
          .min(1)
          .describe("Exit doorways for floorplan annotation"),
        scalePxPerMeter: z.number().positive().optional().default(40),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      try {
        const layout = SpatialLayoutGenerator.generateLayout({
          venueId: args.venueId,
          venueName: args.venueName,
          workflowId: args.workflowId || `wf-mcp-${Date.now().toString(36)}`,
          declaredOccupantCount: args.guestCount,
          spatialSpec: {
            source: "MCP Spatial Spec Input",
            lengthM: args.hallLengthM,
            widthM: args.hallWidthM,
            areaM2: Number((args.hallLengthM * args.hallWidthM).toFixed(2)),
            hasTheatricalStage: args.includeStage,
            exits: args.exits.map((ex) => ({
              id: ex.id,
              label: ex.wall ? `${ex.wall} ${ex.label}` : ex.label,
              wall: ex.wall,
              clearWidthM: ex.clearWidthM,
              isDirectToOutsideOrProtectedExit: true,
              isClearAndUnobstructed: true,
            })),
          },
          stageSpec: args.includeStage
            ? {
                widthM: args.stageWidthM ?? Math.min(12, Number((args.hallLengthM * 0.45).toFixed(2))),
                depthM: args.stageDepthM ?? Math.min(6, Number((args.hallWidthM * 0.2).toFixed(2))),
                heightM: 1.2,
              }
            : undefined,
          seatingSpec: {
            arrangement: args.arrangement,
            declaredOccupantCount: args.guestCount,
          },
        });

        const drawio = DrawIoXmlSerializer.serialize(layout, args.scalePxPerMeter);
        return textResult({
          venueName: layout.venueName,
          scalePxPerMeter: drawio.scalePxPerMeter,
          totalEntities: drawio.totalEntities,
          byteSize: drawio.byteSize,
          embedUrl: drawio.embedUrl,
          preliminaryDisclaimer: layout.preliminaryDisclaimer,
          xml: drawio.xml,
        });
      } catch (err: any) {
        return textResult({ error: err.message || "Floorplan generation failed." }, true);
      }
    }
  );

  server.registerTool(
    "generate_stage_cues",
    {
      title: "Generate Stage Cues & Curfew Compression",
      description:
        "Generates SMPTE timecoded show-caller cues and runs deterministic curfew time-compression analysis when an event schedule faces delays.",
      inputSchema: {
        scheduledStartIso: z.string().describe("Scheduled show start time in ISO format"),
        actualCurrentIso: z.string().optional().describe("Actual current/start time in ISO format (defaults to scheduledStartIso)"),
        curfewDeadlineIso: z.string().describe("Hard municipal/venue curfew deadline in ISO format"),
        fps: z.union([z.literal(24), z.literal(25), z.literal(30)]).optional().default(25),
        safetyBufferSec: z.number().int().nonnegative().optional().default(180),
        cues: z
          .array(
            z.object({
              id: z.string(),
              cueNumber: z.string(),
              title: z.string(),
              department: z.enum([
                "lighting",
                "audio",
                "video",
                "pyro",
                "stage_management",
                "talent",
                "broadcast",
              ]),
              durationSec: z.number().int().positive(),
              isLockedDuration: z.boolean().optional(),
              isOptional: z.boolean().optional(),
              actionDescription: z.string(),
            })
          )
          .min(1),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      const scheduledStartTimeMs = new Date(args.scheduledStartIso).getTime();
      const actualCurrentTimeMs = new Date(args.actualCurrentIso || args.scheduledStartIso).getTime();
      const curfewDeadlineTimeMs = new Date(args.curfewDeadlineIso).getTime();

      if ([scheduledStartTimeMs, actualCurrentTimeMs, curfewDeadlineTimeMs].some(Number.isNaN)) {
        return textResult({ error: "Invalid ISO timestamp provided for schedule or curfew." }, true);
      }

      const liveCues: LiveCue[] = args.cues.map((c) => ({
        id: c.id,
        cueNumber: c.cueNumber,
        title: c.title,
        department: c.department,
        durationSec: c.durationSec,
        isLockedDuration: c.isLockedDuration,
        isOptional: c.isOptional,
        actionDescription: c.actionDescription,
        status: "standby",
      }));

      const compression = StageCueEngine.calculateCurfewCompression({
        scheduledStartTimeMs,
        actualCurrentTimeMs,
        curfewDeadlineTimeMs,
        cues: liveCues,
        safetyBufferSec: args.safetyBufferSec,
      });

      let runningOffsetSec = 0;
      const smpteCues = compression.adjustedCues.map((adj) => {
        const meta = args.cues.find((c) => c.id === adj.id);
        const startTimecode = StageCueEngine.framesToTimecode(runningOffsetSec * args.fps, args.fps);
        runningOffsetSec += adj.compressedDurationSec;
        const endTimecode = StageCueEngine.framesToTimecode(runningOffsetSec * args.fps, args.fps);
        return {
          ...adj,
          title: meta?.title,
          department: meta?.department,
          startTimecode,
          endTimecode,
        };
      });

      return textResult({
        ...compression,
        fps: args.fps,
        smpteCues,
      });
    }
  );

  server.registerTool(
    "generate_concept_visual",
    {
      title: "Generate Concept Visual",
      description: "Generate a photorealistic 8K concept render for an event design element.",
      inputSchema: {
        eventType: z.string(),
        category: z.enum(["stage", "mandap", "entrance", "table_decor", "lighting_mood", "floral", "venue_styling"]),
        themeDescription: z.string(),
        colorPalette: z.array(z.string()).optional(),
        guestCount: z.number().optional(),
        venueStyle: z.string().optional(),
        aspectRatio: z.enum(["16:9", "4:3", "1:1", "9:16"]).optional().default("16:9"),
        workflowId: z.string().optional(),
      },
      annotations: { readOnlyHint: false },
    },
    async (args) => {
      const authError = requireScope(context, ["mcp:plan", "mcp:write"]);
      if (authError) {
        return textResult({ error: authError }, true);
      }
      const raw = await generateConceptVisualTool.invoke({
        ...args,
        workflowId: args.workflowId || `mcp-vis-${Date.now().toString(36)}`,
      });
      return textResult(parseJsonOrString(raw));
    }
  );

  // â”€â”€â”€ 3. Planning & Handoff Actions (Authenticated) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  server.registerTool(
    "plan_event",
    {
      title: "Plan Event with Eventalogy",
      description:
        "Creates an Eventalogy plan with venue/vendor matches, budget breakdown, and an Eventalogy Studio URL.",
      inputSchema: {
        brief: z.string().describe("Corporate or event planning brief (city, date, guests, budget, requirements)"),
        eventId: z.string().optional().describe("Optional existing eventId to attach the planning session to"),
        conversationId: z.string().optional().describe("Optional conversationId to resume"),
      },
      annotations: { readOnlyHint: false },
    },
    async (args) => {
      const authError = requireScope(context, ["mcp:plan", "mcp:write"]);
      if (authError) {
        return textResult({ error: authError }, true);
      }
      const userId = requireUser(context)!;

      const conversationId = args.conversationId || `mcp-${randomUUID()}`;
      const config = { configurable: { thread_id: conversationId } };
      const initialState = createDefaultGraphState({
        workflowId: conversationId,
        conversationId,
        userId,
        eventId: args.eventId ?? null,
        currentAgent: "event_intake_agent",
        currentStage: "intake",
        userMessage: args.brief,
        conversationHistory: [new HumanMessage(args.brief)],
        metadata: {
          channel: "mcp",
          authMethod: context.authMethod,
          keyId: context.keyId,
        },
      });

      const finalState: any = await eventologyAgentApp.invoke(initialState, config);
      const history: any[] = finalState?.conversationHistory ?? [];
      let summaryText = "";
      for (let i = history.length - 1; i >= 0; i--) {
        const msg = history[i];
        const msgType = msg?._getType?.() || msg?.type || msg?.role;
        if (msgType === "ai" || msgType === "assistant") {
          const content = typeof msg.content === "string"
            ? msg.content
            : Array.isArray(msg.content)
            ? msg.content.map((p: any) => (typeof p === "string" ? p : p?.text ?? "")).join("")
            : "";
          if (content.trim()) {
            summaryText = content;
            break;
          }
        }
      }
      if (!summaryText) {
        const stage = finalState?.currentStage ?? "intake";
        const status = finalState?.workflowStatus ?? "active";
        const vendorCount = (finalState?.candidateVendors ?? []).length;
        const total = finalState?.budgetBreakdown?.totalEstimatedCost;
        summaryText = `Event workflow '${status}' at stage '${stage}' with ${vendorCount} vendor candidate(s).${total ? ` Estimated total: INR ${total}.` : ""}`;
      }

      const resolvedEventId = finalState?.eventId || args.eventId || null;
      return textResult({
        conversationId,
        workflowId: finalState?.workflowId || conversationId,
        eventId: resolvedEventId,
        studioUrl: resolvedEventId
          ? buildStudioEventUrl(resolvedEventId)
          : buildStudioLink("/planner"),
        summaryText,
        eventRequirements: finalState?.eventRequirements ?? {},
        budgetBreakdown: finalState?.budgetBreakdown ?? null,
        recommendations: finalState?.recommendations ?? [],
        candidateVenues: (finalState?.candidateVenues ?? []).slice(0, 5),
        candidateVendors: (finalState?.candidateVendors ?? []).slice(0, 5),
        currentStage: finalState?.currentStage ?? "intake",
      });
    }
  );

  server.registerTool(
    "create_event_workspace",
    {
      title: "Create Event Workspace",
      description:
        "Creates a draft corporate event workspace in Eventalogy and returns its eventId and direct Eventalogy Studio URL.",
      inputSchema: {
        title: z.string().min(2).describe("Corporate or social event title"),
        eventDateStr: z.string().describe("Event date in ISO format (e.g. 2026-12-20)"),
        city: z.string().optional().describe("Event city"),
        eventType: z.string().optional().describe("Event type (e.g. Corporate Summit, Product Launch)"),
        guestCount: z.number().int().positive().optional().describe("Expected guest count"),
        budget: z.number().nonnegative().optional().describe("Estimated budget in INR"),
        requirements: z.record(z.string(), z.any()).optional().describe("Additional requirements metadata"),
      },
      annotations: { readOnlyHint: false },
    },
    async (args) => {
      const authError = requireScope(context, ["mcp:write"]);
      if (authError) {
        return textResult({ error: authError }, true);
      }
      const userId = requireUser(context)!;

      const parsedDate = new Date(args.eventDateStr);
      if (Number.isNaN(parsedDate.getTime())) {
        return textResult({ error: `Invalid eventDateStr '${args.eventDateStr}'. Expected ISO date.` }, true);
      }

      const eventId = `evt_mcp_${randomUUID().slice(0, 12)}`;
      const nowIso = new Date().toISOString();
      const docPayload = {
        eventId,
        customerId: userId,
        userId,
        title: args.title,
        city: args.city ?? null,
        eventType: args.eventType ?? "Corporate Event",
        eventDateStr: args.eventDateStr,
        guestCount: args.guestCount ?? null,
        budget: args.budget ?? null,
        requirements: {
          ...(args.requirements ?? {}),
          ...(args.city ? { city: args.city } : {}),
          ...(args.eventType ? { eventType: args.eventType } : {}),
          source: "mcp_connector",
        },
        status: "draft",
        paymentStatus: "unpaid",
        createdAtIso: nowIso,
      };

      inMemoryDraftEvents.set(eventId, docPayload);

      if (shouldUseFirestore()) {
        try {
          await db.collection("events").doc(eventId).set({
            ...docPayload,
            eventDate: Timestamp.fromDate(parsedDate),
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          });
        } catch {
          // In-memory fallback retained
        }
      }

      return textResult({
        success: true,
        eventId,
        title: args.title,
        status: "draft",
        studioUrl: buildStudioEventUrl(eventId),
      });
    }
  );

  server.registerTool(
    "create_vendor_enquiry",
    {
      title: "Create Vendor Enquiry",
      description: "Send a non-binding availability and quote enquiry to a vendor for an existing event.",
      inputSchema: {
        eventId: z.string().describe("Eventalogy event ID"),
        vendorId: z.string().describe("Target vendor ID"),
        serviceId: z.string().describe("Service ID being enquired about"),
        message: z.string().describe("Human-readable enquiry brief"),
        requestedDateStr: z.string().describe("Requested service date in ISO format"),
      },
      annotations: { readOnlyHint: false },
    },
    async (args) => {
      const authError = requireScope(context, ["mcp:write"]);
      if (authError) {
        return textResult({ error: authError }, true);
      }
      const userId = requireUser(context)!;

      const raw = await createEnquiryTool.invoke({
        eventId: args.eventId,
        customerId: userId,
        vendorId: args.vendorId,
        serviceId: args.serviceId,
        message: args.message,
        requestedDateStr: args.requestedDateStr,
      });

      const parsed = parseJsonOrString(raw) as any;
      return textResult({
        ...((typeof parsed === "object" && parsed) || { result: parsed }),
        studioUrl: buildStudioEventUrl(args.eventId),
      });
    }
  );

  server.registerTool(
    "prepare_booking_checkout",
    {
      title: "Prepare Booking Checkout (Two-Step Human Approval)",
      description:
        "Validates venue/vendor availability and creates a PENDING booking draft + Eventalogy Studio checkout URL for human review and payment sign-off. NEVER auto-charges or finalizes escrow payment.",
      inputSchema: {
        eventId: z.string().describe("Eventalogy event ID owned by the authenticated user"),
        venueId: z.string().optional().describe("Venue ID to prepare booking for"),
        vendorId: z.string().optional().describe("Vendor ID to prepare booking for"),
        serviceId: z.string().optional().describe("Service ID if booking a vendor service"),
        packageId: z.string().optional().describe("Package ID if booking a package"),
        bookingDateStr: z.string().describe("Event/booking date in ISO format"),
        estimatedAmountInr: z.number().positive().optional().describe("Optional quoted amount in INR if not derived from catalog"),
      },
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async (args) => {
      const authError = requireScope(context, ["mcp:write"]);
      if (authError) {
        return textResult({ error: authError }, true);
      }
      const userId = requireUser(context)!;

      if (!args.venueId && !args.vendorId && !args.packageId) {
        return textResult({ error: "Provide at least one of venueId, vendorId, or packageId." }, true);
      }

      const parsedDate = new Date(args.bookingDateStr);
      if (Number.isNaN(parsedDate.getTime())) {
        return textResult({ error: `Invalid bookingDateStr '${args.bookingDateStr}'.` }, true);
      }

      // Verify event ownership if record exists
      let eventRecord = inMemoryDraftEvents.get(args.eventId) || null;
      if (!eventRecord && shouldUseFirestore()) {
        try {
          const evSnap = await db.collection("events").doc(args.eventId).get();
          if (evSnap.exists) {
            eventRecord = evSnap.data();
          }
        } catch {
          // Ignore
        }
      }

      if (!eventRecord) {
        return textResult(
          { error: `Event '${args.eventId}' was not found. Create the event workspace first or pass an existing eventId.` },
          true
        );
      }
      const owner = eventRecord.customerId || eventRecord.userId;
      if (owner && owner !== userId) {
        return textResult({ error: `Unauthorized: event '${args.eventId}' belongs to another user.` }, true);
      }

      // Step 1: Validate availability if venueId or vendorId provided
      const targetEntityId = args.vendorId || args.venueId;
      let availabilitySummary: any = { isAvailable: true, checked: false };
      if (targetEntityId) {
        try {
          const avail = await availabilityService.checkAvailability({
            vendorId: targetEntityId,
            requestedDate: args.bookingDateStr,
            durationHours: 4,
            quantity: 1,
          });
          availabilitySummary = {
            checked: true,
            isAvailable: avail.isAvailable,
            conflictReason: avail.conflictReason ?? null,
          };
          if (!avail.isAvailable) {
            return textResult(
              {
                success: false,
                status: "unavailable",
                eventId: args.eventId,
                conflictReason: avail.conflictReason || "Selected date is unavailable.",
                studioUrl: buildStudioEventUrl(args.eventId),
              },
              true
            );
          }
        } catch {
          // If Firestore is offline in test mode, proceed as unverified availability draft
          availabilitySummary = { checked: false, isAvailable: true };
        }
      }

      // Step 2: Derive server-side price where possible
      let amountInr = args.estimatedAmountInr ?? 0;
      if (shouldUseFirestore() && amountInr <= 0) {
        try {
          if (args.packageId) {
            const pSnap = await db.collection("packages").doc(args.packageId).get();
            if (pSnap.exists) amountInr = Number(pSnap.data()?.price ?? 0);
          } else if (args.venueId) {
            const vSnap = await db.collection("venues").doc(args.venueId).get();
            if (vSnap.exists) amountInr = Number(vSnap.data()?.basePrice ?? vSnap.data()?.priceFrom ?? 0);
          } else if (args.vendorId) {
            const vdSnap = await db.collection("vendors").doc(args.vendorId).get();
            if (vdSnap.exists) {
              const d = vdSnap.data()!;
              amountInr = Number(
                d.basePrice ?? (typeof d.baseDayRatePaise === "number" ? d.baseDayRatePaise / 100 : 0)
              );
            }
          }
        } catch {
          // Fallback to provided amount
        }
      }

      const bookingId = `bk_draft_${randomUUID().slice(0, 12)}`;
      const amountPaise = Math.max(0, Math.round(amountInr * 100));
      const draftBooking = {
        bookingId,
        eventId: args.eventId,
        customerId: userId,
        venueId: args.venueId ?? null,
        vendorId: args.vendorId ?? null,
        serviceId: args.serviceId ?? null,
        packageId: args.packageId ?? null,
        amount: amountInr,
        amountInPaise: amountPaise,
        currency: "INR",
        status: "pending_approval",
        paymentStatus: "unpaid",
        requiresHumanApproval: true,
        bookingDateStr: args.bookingDateStr,
        source: "mcp_two_step_checkout",
        createdAtIso: new Date().toISOString(),
      };

      inMemoryDraftBookings.set(bookingId, draftBooking);

      if (shouldUseFirestore()) {
        try {
          await db.collection("bookings").doc(bookingId).set({
            ...draftBooking,
            bookingDate: Timestamp.fromDate(parsedDate),
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          });
        } catch {
          // Retain memory draft
        }
      }

      const checkoutUrl = buildStudioEventUrl(args.eventId, {
        checkoutBookingId: bookingId,
      });

      return textResult({
        success: true,
        bookingId,
        eventId: args.eventId,
        status: "pending_approval",
        paymentStatus: "unpaid",
        requiresHumanApproval: true,
        autoCharged: false,
        amount: amountInr,
        currency: "INR",
        availability: availabilitySummary,
        checkoutUrl,
        studioUrl: buildStudioEventUrl(args.eventId),
        message:
          "Pending checkout draft created. Open the Eventalogy Studio checkoutUrl to review terms and authorize payment.",
      });
    }
  );

  return server;
}
