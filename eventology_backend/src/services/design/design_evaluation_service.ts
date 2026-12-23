/**
 * Deterministic golden-set evaluation + customer feedback loop for Space Plans.
 * Safe to run repeatedly: does not call external LLMs or invent data.
 */

import { db } from "../../config/firebase";
import { DesignPlan, DesignPlanRequest } from "./design_types";
import { calculateSeatedCapacity, generateDesignPlan } from "./design_planner";
import { buildPlanCritique, buildSafetyScreening } from "./design_planning_extras";

export interface GoldenScenario {
  id: string;
  label: string;
  request: DesignPlanRequest;
  expectShortfall?: boolean;
}

export const GOLDEN_SCENARIOS: GoldenScenario[] = [
  {
    id: "wedding-banquet-120",
    label: "Wedding banquet - 120 guests",
    request: { eventType: "wedding", guestCount: 120, room: { lengthM: 26, widthM: 24 } },
  },
  {
    id: "wedding-cabaret-open",
    label: "Open-ground wedding cabaret - 180 guests",
    request: { eventType: "wedding", guestCount: 180, layoutMode: "cabaret", room: { lengthM: 34, widthM: 28, openSky: true } },
  },
  {
    id: "wedding-small-honest",
    label: "Cramped wedding reports capacity shortfall honestly",
    request: { eventType: "wedding", guestCount: 400, room: { lengthM: 18, widthM: 16 } },
    expectShortfall: true,
  },
  {
    id: "conference-theatre-240",
    label: "Corporate conference theatre - 240 guests",
    request: { eventType: "corporate_conference", guestCount: 240, room: { lengthM: 24, widthM: 24 } },
  },
  {
    id: "conference-classroom-100",
    label: "Corporate classroom training - 100 guests",
    request: { eventType: "corporate_conference", guestCount: 100, layoutMode: "classroom", room: { lengthM: 26, widthM: 20 } },
  },
  {
    id: "birthday-cocktail-150",
    label: "Birthday cocktail standing - 150 guests",
    request: { eventType: "birthday", guestCount: 150, layoutMode: "cocktail", room: { lengthM: 30, widthM: 24 } },
  },
  {
    id: "birthday-exhibition-200",
    label: "Exhibition / expo - 200 visitors",
    request: { eventType: "corporate_conference", guestCount: 200, layoutMode: "exhibition", room: { lengthM: 34, widthM: 28 } },
  },
  {
    id: "corporate-no-stage",
    label: "Conference without stage - 80 guests",
    request: { eventType: "corporate_conference", guestCount: 80, room: { lengthM: 20, widthM: 18 }, stageRequired: false },
  },
  {
    id: "birthday-open-grass",
    label: "Open-ground birthday - 90 guests",
    request: { eventType: "birthday", guestCount: 90, room: { lengthM: 26, widthM: 22, openSky: true } },
  },
];

export interface ScenarioEvaluation {
  id: string;
  label: string;
  score: number;
  passed: boolean;
  checks: Array<{ name: string; passed: boolean; detail: string }>;
  validationPassed: boolean;
  errorCount: number;
  warningCount: number;
  capacity: number;
  guests: number;
  critiqueScore: number;
}

export interface GoldenEvaluationRun {
  runId?: string;
  runAt: string;
  total: number;
  passedCount: number;
  averageScore: number;
  allPassed: boolean;
  scenarios: ScenarioEvaluation[];
  failureClusters: Array<{ check: string; count: number }>;
}

function evaluateScenario(scenario: GoldenScenario): ScenarioEvaluation {
  const checks: Array<{ name: string; passed: boolean; detail: string }> = [];
  let plan: DesignPlan;
  try {
    plan = generateDesignPlan(scenario.request);
  } catch (err: any) {
    return {
      id: scenario.id,
      label: scenario.label,
      score: 0,
      passed: false,
      checks: [{ name: "generation", passed: false, detail: err?.message ?? "Generation failed" }],
      validationPassed: false,
      errorCount: 1,
      warningCount: 0,
      capacity: 0,
      guests: scenario.request.guestCount,
      critiqueScore: 0,
    };
  }

  const issues = plan.validation.issues;
  const errorCodes = issues.filter((i) => i.severity === "error").map((i) => i.code);
  const expectedGeometry = scenario.expectShortfall
    ? errorCodes.includes("CAPACITY_SHORTFALL") && errorCodes.every((c) => c === "CAPACITY_SHORTFALL")
    : plan.validation.passed;
  checks.push({
    name: "geometry",
    passed: expectedGeometry,
    detail: plan.validation.passed ? "No geometry conflicts" : errorCodes.join(",") || "errors",
  });

  const capacityComputed = calculateSeatedCapacity(plan.objects);
  const capacityMatches = capacityComputed === plan.seatedCapacity;
  checks.push({
    name: "capacity_matches_objects",
    passed: capacityMatches,
    detail: `${plan.seatedCapacity} vs ${capacityComputed}`,
  });

  const capacityHonest = scenario.expectShortfall
    ? plan.seatedCapacity < scenario.request.guestCount
    : plan.seatedCapacity >= scenario.request.guestCount;
  checks.push({
    name: "capacity_honest",
    passed: capacityHonest,
    detail: `${plan.seatedCapacity}/${scenario.request.guestCount}`,
  });

  const uniqueIds = new Set(plan.objects.map((o) => o.id)).size === plan.objects.length;
  checks.push({ name: "unique_object_ids", passed: uniqueIds, detail: `${plan.objects.length} objects` });

  const bomConsistent = plan.bom.every((line) => {
    if (!Number.isFinite(line.quantity) || line.quantity <= 0) return false;
    if (line.unitPricePaise !== null) {
      return line.lineTotalPaise === Math.round(line.quantity * line.unitPricePaise);
    }
    return line.lineTotalPaise === null;
  });
  checks.push({ name: "bom_consistent", passed: bomConsistent, detail: `${plan.bom.length} line(s)` });

  const safety = buildSafetyScreening(plan);
  const critique = buildPlanCritique(plan, safety);
  const safetyHonest = plan.requiresReview === true && plan.disclaimer.length > 20 && critique.score > 0;
  checks.push({ name: "safety_disclaimer", passed: safetyHonest, detail: `critique ${critique.score}` });

  if (plan.room.openSky) {
    const openSkyNoted = plan.assumptions.some((a) => /open ground|open-sky/i.test(a));
    checks.push({ name: "open_ground_noted", passed: openSkyNoted, detail: "assumption present" });
  }

  const score = Math.round((checks.filter((c) => c.passed).length / checks.length) * 100);
  return {
    id: scenario.id,
    label: scenario.label,
    score,
    passed: checks.every((c) => c.passed),
    checks,
    validationPassed: plan.validation.passed,
    errorCount: plan.validation.errorCount,
    warningCount: plan.validation.warningCount,
    capacity: plan.seatedCapacity,
    guests: scenario.request.guestCount,
    critiqueScore: critique.score,
  };
}

export function runGoldenSetEvaluation(): GoldenEvaluationRun {
  const scenarios = GOLDEN_SCENARIOS.map((s) => evaluateScenario(s));
  const passedCount = scenarios.filter((s) => s.passed).length;
  const averageScore = scenarios.length
    ? Math.round(scenarios.reduce((sum, s) => sum + s.score, 0) / scenarios.length)
    : 0;
  const clusterMap = new Map<string, number>();
  for (const s of scenarios) {
    for (const c of s.checks) {
      if (!c.passed) clusterMap.set(c.name, (clusterMap.get(c.name) ?? 0) + 1);
    }
  }
  return {
    runAt: new Date().toISOString(),
    total: scenarios.length,
    passedCount,
    averageScore,
    allPassed: passedCount === scenarios.length,
    scenarios,
    failureClusters: Array.from(clusterMap.entries())
      .map(([check, count]) => ({ check, count }))
      .sort((a, b) => b.count - a.count),
  };
}

export class DesignEvaluationService {
  static async storeEvaluationRun(run: GoldenEvaluationRun): Promise<string> {
    const ref = db.collection("event_design_evaluation_runs").doc();
    await ref.set({ ...run, runId: ref.id });
    return ref.id;
  }

  static async latestEvaluationRun(): Promise<GoldenEvaluationRun | null> {
    const snap = await db.collection("event_design_evaluation_runs").limit(50).get();
    const runs: GoldenEvaluationRun[] = [];
    snap.forEach((doc: any) => {
      const data = doc.data();
      runs.push({ ...data, runId: doc.id });
    });
    runs.sort((a, b) => String(b.runAt ?? "").localeCompare(String(a.runAt ?? "")));
    return runs[0] ?? null;
  }

  static async recordFeedback(
    plan: DesignPlan & { designId: string; ownerId?: string },
    actorId: string,
    raw: { decision?: unknown; reason?: unknown; tags?: unknown }
  ): Promise<{ feedbackId: string; decision: string; createdAt: string }> {
    const decision = typeof raw.decision === "string" ? raw.decision.trim().toLowerCase() : "";
    if (!["accepted", "edited", "rejected"].includes(decision)) {
      const err: any = new Error("decision must be one of: accepted, edited, rejected.");
      err.status = 400;
      err.code = "FEEDBACK_INVALID";
      throw err;
    }
    const reason =
      typeof raw.reason === "string" ? raw.reason.trim().slice(0, 500) : "";
    const tags = Array.isArray(raw.tags)
      ? Array.from(new Set(raw.tags.filter((t) => typeof t === "string").map((t) => t.trim()).filter(Boolean))).slice(0, 10)
      : [];
    const ref = db.collection("event_design_feedback").doc();
    const feedbackId = ref.id;
    const createdAt = new Date().toISOString();
    await ref.set({
      feedbackId,
      designId: plan.designId,
      ownerId: plan.ownerId ?? null,
      actorId,
      version: plan.version,
      revision: plan.revision,
      eventType: plan.eventType,
      layoutMode: plan.layoutMode,
      decision,
      reason,
      tags,
      critiqueScore: buildPlanCritique(plan).score,
      createdAt,
    });
    return { feedbackId, decision, createdAt };
  }

  static async feedbackSummary(): Promise<{
    total: number;
    byDecision: Record<string, number>;
    topTags: Array<{ tag: string; count: number }>;
    averageCritiqueScore: number | null;
  }> {
    const snap = await db.collection("event_design_feedback").limit(500).get();
    const byDecision: Record<string, number> = { accepted: 0, edited: 0, rejected: 0 };
    const tagCounts = new Map<string, number>();
    let total = 0;
    let scoreSum = 0;
    let scoreCount = 0;
    snap.forEach((doc: any) => {
      const data = doc.data();
      total++;
      byDecision[data.decision] = (byDecision[data.decision] ?? 0) + 1;
      if (Array.isArray(data.tags)) {
        for (const tag of data.tags) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
      }
      if (typeof data.critiqueScore === "number") {
        scoreSum += data.critiqueScore;
        scoreCount++;
      }
    });
    return {
      total,
      byDecision,
      topTags: Array.from(tagCounts.entries())
        .map(([tag, count]) => ({ tag, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10),
      averageCritiqueScore: scoreCount ? Math.round(scoreSum / scoreCount) : null,
    };
  }
}
