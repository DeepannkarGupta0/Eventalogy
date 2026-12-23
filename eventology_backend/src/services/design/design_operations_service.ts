/**
 * Bridges saved Space Plans to existing deterministic logistics + technical review queues.
 * Draft/planning only: never auto-approves, books, or treats a plan as certified.
 */

import { DesignPlan } from "./design_types";
import { getPlanDetails } from "./design_planning_extras";
import { CPMSchedulerService, CPMTask, RunOfShowService, RunOfShowCueSheet } from "../logistics";
import {
  EngineeringHoldService,
  TechnicalReviewCategory,
  TechnicalReviewRecord,
  TechnicalReviewerRole,
} from "../engineering_hold_service";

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
