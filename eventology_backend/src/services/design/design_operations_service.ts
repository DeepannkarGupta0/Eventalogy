/**
 * Bridges saved Space Plans to existing deterministic logistics + technical review queues.
 * Draft/planning only: never auto-approves, books, or treats a plan as certified.
 */

import { DesignPlan } from "./design_types";
import { getPlanDetails } from "./design_planning_extras";
import { CPMSchedulerService, CPMTask, RunOfShowService, RunOfShowCueSheet, ROSAct, ROSCue } from "../logistics";
import {
  EngineeringHoldService,
  TechnicalReviewCategory,
  TechnicalReviewRecord,
  TechnicalReviewerRole,
} from "../engineering_hold_service";
import { db } from "../../config/firebase";
import { LiveOperationsService } from "../logistics/live_operations_service";
import { VendorRfqService, BomLineItem } from "../vendor_rfq_service";
import type { ProductionArtifact } from "../../graph/state";

export interface DesignLogisticsDraft {
  loadInSchedule: ReturnType<typeof CPMSchedulerService.calculateSchedule>;
  runOfShow: RunOfShowCueSheet;
  assumptions: string[];
}

export function buildDesignLogisticsDraft(plan: DesignPlan): DesignLogisticsDraft {
  const hasRigging =
    plan.objects.some((o) => o.layer === "rigging") ||
    plan.bom.some((b) => /truss|rigging|hoist/i.test(`${b.itemType} ${b.label}`));
  const hasHeavyAudio = plan.bom.some((b) => /speaker|subwoofer|audio|pa\b/i.test(`${b.itemType} ${b.label}`));
  const hasVideoWall = plan.bom.some((b) => /led|video|screen/i.test(`${b.itemType} ${b.label}`));
  const hasLightingTruss = plan.bom.some((b) => /light|truss|foh/i.test(`${b.itemType} ${b.label}`));
  const hasCatering =
    plan.objects.some((o) => o.layer === "catering") ||
    plan.bom.some((b) => /catering|buffet|bar|counter/i.test(`${b.itemType} ${b.label}`));

  const rawTasks: CPMTask[] = CPMSchedulerService.generateStandardLoadInTasks({
    hasRigging,
    hasHeavyAudio,
    hasVideoWall,
    hasLightingTruss,
    hasCatering,
    guestCount: plan.guestCount,
    // Standard preliminary load-in window assumption; confirm with venue/logistics team.
    accessWindowMinutes: 180,
  });
  const loadInSchedule = CPMSchedulerService.calculateSchedule(rawTasks, 180);
  const eventType = plan.eventType;
  const runOfShow = RunOfShowService.generateStandardRunOfShow({
    title: plan.eventTitle || `${plan.eventTypeLabel} Space Plan`,
    doorsOpenTime: "18:00",
    eventStartTime: "19:00",
    curfewTime: "22:00",
    hasDinner: eventType === "wedding" || eventType === "birthday",
    hasKeynote: eventType === "corporate_conference",
    hasAwards: eventType === "corporate_conference",
    hasLiveMusic: true,
  });
  return {
    loadInSchedule,
    runOfShow,
    assumptions: [
      "Standard load-in access window assumed as 180 minutes; confirm with venue.",
      "Run-of-Show times assume doors 18:00, start 19:00, curfew 22:00; confirm with venue curfew and client programme.",
      "CPM task durations are standard planning estimates, not confirmed vendor schedules.",
    ],
  };
}

function buildHolds(plan: DesignPlan): TechnicalReviewRecord[] {
  const details = getPlanDetails(plan);
  const now = new Date().toISOString();
  const findings = details.safety.findings.filter(
    (f) => f.severity === "error" || f.severity === "warning"
  );
  if (findings.length === 0) return [];
  const designId = plan.designId || plan.workflowId || "draft";
  const categories = new Map<TechnicalReviewCategory, string[]>();
  for (const f of findings) {
    let category: TechnicalReviewCategory = "fire_life_safety";
    if (/OPEN_GROUND|RIGGING|STAGE|WIND|WEATHER/i.test(f.code)) {
      category = "structural_rigging";
    } else if (/POWER|ELECTRIC|AISLE/i.test(f.code)) {
      category = "fire_life_safety";
    }
    const list = categories.get(category) ?? [];
    list.push(`${f.severity.toUpperCase()} [${f.code}]: ${f.message}`);
    categories.set(category, list);
  }
  const roleFor: Record<TechnicalReviewCategory, TechnicalReviewerRole> = {
    fire_life_safety: "fire_safety_engineer",
    structural_rigging: "structural_engineer",
    electrical_load: "electrical_engineer",
  };
  return Array.from(categories.entries()).map(([category, items]) => {
    const holdId = `design-${designId}-v${plan.version}-${plan.revision}-${category}`;
    return {
      holdId,
      taskId: `task_${holdId}`,
      workflowId: plan.workflowId || `design:${designId}`,
      eventId: plan.eventId ?? null,
      venueId: plan.venueId ?? null,
      category,
      requiredRole: roleFor[category],
      artifactId: `event-design-${designId}-v${plan.version}`,
      artifactVersion: plan.version,
      triggeringStatus: "requires_review",
      title: `Space plan review required: ${plan.eventTitle || plan.eventTypeLabel} (v${plan.version}/r${plan.revision})`,
      findings: items,
      unresolvedItems: [
        "Qualified professional must review the plan and any referenced evidence before approval.",
        "This request is preliminary and does not certify fire safety, structural or electrical compliance.",
      ],
      provenance: {
        ruleVersion: "EVENT-DESIGN-2026-V1",
        sourceCitation: plan.room.source,
        evaluatedAt: now,
      },
      status: "pending",
      createdAt: now,
      updatedAt: now,
      history: [{ status: "pending", timestamp: now, note: "Created from Space Planner safety screening" }],
    };
  });
}

export async function syncDesignTechnicalReviews(plan: DesignPlan): Promise<{
  requested: boolean;
  holds: TechnicalReviewRecord[];
  note: string;
}> {
  const holds = buildHolds(plan);
  if (holds.length === 0) {
    return {
      requested: false,
      holds: [],
      note: "No warnings or errors requiring technical review were found in the current plan.",
    };
  }
  const workflowId = plan.workflowId || `design:${plan.designId || "draft"}`;
  const synced = await EngineeringHoldService.syncHoldsToAgentTasks(workflowId, holds);
  return {
    requested: true,
    holds: synced,
    note: "Technical review requests recorded; qualified human sign-off is still required and no booking approval was granted.",
  };
}

function formatClockFromMinutes(baseHour: number, baseMinute: number, offsetMin: number): string {
  const total = (((baseHour * 60 + baseMinute + offsetMin) % 1440) + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;
}

function actForSegment(segmentId: string): ROSAct {
  switch (segmentId) {
    case "load-in":
      return "load_in";
    case "av-check":
      return "sound_check";
    case "briefing":
      return "pre_show";
    case "doors":
      return "doors_open";
    case "break":
      return "intermission";
    case "load-out":
      return "strike_load_out";
    default:
      return "act_1";
  }
}

/**
 * Converts the deterministic Space Planner Run-of-Show draft into the cue-sheet
 * shape used by Live Operations. Times are preliminary (doors 18:00 anchor) and
 * require human review before a live show.
 */
export function buildCueSheetFromDesignPlan(plan: DesignPlan): RunOfShowCueSheet {
  const details = getPlanDetails(plan);
  const now = new Date().toISOString();
  const cues: ROSCue[] = details.runOfShow.segments.map((seg, idx) => ({
    cueId: `design-${plan.designId || "draft"}-${seg.id}`,
    cueNumber: `CUE-${String(idx + 1).padStart(2, "0")}`,
    act: actForSegment(seg.id),
    scheduledTime: formatClockFromMinutes(18, 0, seg.startMin),
    durationSeconds: Math.max(0, Math.round(seg.durationMin * 60)),
    title: seg.label,
    actionSummary: seg.cue,
    stageCue: seg.zone,
    operator: seg.owner,
    prerequisites: seg.linkedObjectIds.length > 0 ? [`Linked layout objects: ${seg.linkedObjectIds.join(", ")}`] : [],
    contingencyAction: "Hold and confirm with the event manager before continuing.",
  }));
  return {
    version: 1,
    title: `${plan.eventTitle || plan.eventTypeLabel} - Run of Show (preliminary from Space Plan)`,
    doorsOpenTime: "18:00:00",
    eventStartTime: "19:00:00",
    curfewTime: "22:00:00",
    totalCues: cues.length,
    cues,
    contingencyCount: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export function buildDesignRfqBomItems(plan: DesignPlan): BomLineItem[] {
  return plan.bom.map((line) => ({
    itemName: line.label || line.itemType,
    category: "Other",
    quantity: Math.max(1, Math.round(line.quantity)),
    unit: line.unit || "unit",
    ...(line.unitPricePaise !== null && line.unitPricePaise !== undefined
      ? { estimatedUnitCostPaise: Math.round(line.unitPricePaise) }
      : {}),
    notes: line.pricingStatus === "catalog_priced"
      ? `Catalog-priced from Space Plan BOM (${line.itemType})`
      : `Preliminary Space Plan BOM line (${line.itemType}); pricing requires vendor quotes.`,
  }));
}

/**
 * Creates (or refreshes) a DRAFT procurement batch from the plan BOM. Packages
 * remain in "draft" status and are never dispatched to vendors automatically.
 */
export async function syncDesignProcurementDraft(plan: DesignPlan): Promise<{
  rfqBatchId: string;
  workflowId: string;
  packageCount: number;
  totalEstimatedCostPaise: number;
  status: "draft";
  note: string;
}> {
  const designId = plan.designId || plan.workflowId || "draft";
  const workflowId = plan.workflowId || plan.eventId || `design-${designId}`;
  const bomLineItems = buildDesignRfqBomItems(plan);
  const rfqBatchId = `rfq-draft-${designId}-v${plan.version}r${plan.revision}`;
  const note = bomLineItems.length > 0
    ? "Procurement draft packages created from the BOM. They are not dispatched; human review is required before requesting vendor quotes."
    : "No BOM lines were available to build procurement drafts.";
  if (bomLineItems.length === 0) {
    return {
      rfqBatchId,
      workflowId,
      packageCount: 0,
      totalEstimatedCostPaise: 0,
      status: "draft",
      note,
    };
  }
  const result = await VendorRfqService.createDraftRfqBatch({
    workflowId,
    rfqBatchId,
    bomLineItems,
    eventName: plan.eventTitle || `${plan.eventTypeLabel} Space Plan`,
    venueName: plan.venueName,
    guestCount: plan.guestCount,
    // Planning deadline placeholder is intentionally blank; confirm with the event schedule.
    deliveryDeadlineIso: "",
    linkedArtifactId: `space-plan-${designId}`,
    sourceDesignId: designId,
    sourceDesignVersion: plan.version,
    sourceDesignRevision: plan.revision,
    nowIso: plan.updatedAt,
  });
  return {
    rfqBatchId: result.rfqBatchId,
    workflowId,
    packageCount: result.totalPackages,
    totalEstimatedCostPaise: result.totalEstimatedCostPaise,
    status: "draft",
    note,
  };
}

export interface DesignOperationalLinkResult {
  eventLinked: boolean;
  eventNote: string;
  liveOps: {
    created: boolean;
    sessionId?: string;
    skippedReason?: string;
  };
  procurement: Awaited<ReturnType<typeof syncDesignProcurementDraft>>;
}

/**
 * Syncs the deterministic plan outputs into the event record, Live Operations
 * (if no session exists yet), and a draft procurement batch. Never overwrites a
 * running live session, never dispatches RFQs, and never approves a booking.
 */
export async function syncDesignOperationalLinks(plan: DesignPlan): Promise<DesignOperationalLinkResult> {
  const details = getPlanDetails(plan);
  const logisticsDraft = buildDesignLogisticsDraft(plan);
  const designId = plan.designId || plan.workflowId || "draft";
  const artifactId = `space-plan-${designId}`;

  let eventLinked = false;
  let eventNote = "Plan is not linked to an event yet.";
  let eventWorkflowId: string | undefined;

  if (plan.eventId) {
    try {
      const eventRef = db.collection("events").doc(plan.eventId);
      const eventSnap = await eventRef.get();
      if (eventSnap.exists) {
        const existing = eventSnap.data() || {};
        eventWorkflowId = typeof existing.workflowId === "string" ? existing.workflowId : undefined;
        const existingReqs =
          existing.requirements && typeof existing.requirements === "object" ? existing.requirements : {};
        const existingArtifacts = Array.isArray(existingReqs.artifacts) ? existingReqs.artifacts : [];
        const nowIso = new Date().toISOString();
        const spacePlanArtifact: ProductionArtifact = {
          artifactId,
          type: "spatial_layout",
          title: `Space Plan Draft: ${plan.eventTitle || plan.eventTypeLabel}`,
          summary: `Preliminary ${plan.layoutMode} layout for ${plan.guestCount} guests (v${plan.version}/r${plan.revision}). ${plan.validation.errorCount} errors, ${plan.validation.warningCount} warnings. Requires human review.`,
          version: plan.version,
          format: "json",
          mimeType: "application/json",
          content: JSON.stringify(
            {
              designId: plan.designId,
              version: plan.version,
              revision: plan.revision,
              layoutMode: plan.layoutMode,
              guestCount: plan.guestCount,
              seatedCapacity: plan.seatedCapacity,
              room: plan.room,
              validation: plan.validation,
              stagePlot: details.stagePlot,
              runOfShow: details.runOfShow,
              safety: details.safety,
              critique: details.critique,
              disclaimer: plan.disclaimer,
            },
            null,
            2
          ),
          status: "draft",
          requiresReview: true,
          sources: [
            {
              title: "Eventalogy deterministic Space Planner",
              sourceType: "calculation",
              entityId: plan.designId,
              notes: "Preliminary layout; not a certified engineering or safety document.",
            },
          ],
          metadata: {
            designId: plan.designId,
            eventId: plan.eventId,
            version: plan.version,
            revision: plan.revision,
            layoutMode: plan.layoutMode,
            validationPassed: plan.validation.passed,
          },
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        const artifacts = existingArtifacts.filter((a: any) => a?.artifactId !== artifactId);
        artifacts.push(spacePlanArtifact);
        const spacePlanLink = {
          designId: plan.designId,
          version: plan.version,
          revision: plan.revision,
          layoutMode: plan.layoutMode,
          guestCount: plan.guestCount,
          seatedCapacity: plan.seatedCapacity,
          validationPassed: plan.validation.passed,
          requiresReview: true,
          updatedAt: nowIso,
        };
        await eventRef.set(
          {
            requirements: {
              ...existingReqs,
              artifacts,
              spacePlan: spacePlanLink,
            },
            spacePlan: spacePlanLink,
            stagePlot: details.stagePlot,
            runOfShowDraft: details.runOfShow,
            logisticsDraft,
            updatedAt: new Date(),
          },
          { merge: true }
        );
        eventLinked = true;
        eventNote = "Space plan, stage plot, Run-of-Show draft and logistics draft linked to the event.";
      } else {
        eventNote = "Event document was not found; plan outputs were not linked to an event.";
      }
    } catch (err: any) {
      eventNote = `Could not link plan to event: ${err?.message || "unknown error"}`;
    }
  }

  let liveOps: DesignOperationalLinkResult["liveOps"];
  if (!plan.eventId || !eventLinked) {
    liveOps = {
      created: false,
      skippedReason: "Plan is not linked to an existing event, so no live Run-of-Show session was created.",
    };
  } else {
    const existingSession = LiveOperationsService.getSession(plan.eventId);
    if (existingSession) {
      liveOps = {
        created: false,
        sessionId: existingSession.sessionId,
        skippedReason: "An existing live Run-of-Show session was preserved and not overwritten.",
      };
    } else {
      const cueSheet = buildCueSheetFromDesignPlan(plan);
      if (cueSheet.cues.length === 0) {
        liveOps = {
          created: false,
          skippedReason: "The plan Run-of-Show draft has no cues to load into Live Operations.",
        };
      } else {
        const session = LiveOperationsService.createSession(plan.eventId, cueSheet);
        liveOps = { created: true, sessionId: session.sessionId };
      }
    }
  }

  const planForProcurement: DesignPlan = {
    ...plan,
    workflowId: plan.workflowId || eventWorkflowId || plan.eventId || `design-${designId}`,
  };
  const procurement = await syncDesignProcurementDraft(planForProcurement);

  return {
    eventLinked,
    eventNote,
    liveOps,
    procurement,
  };
}
