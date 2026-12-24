/**
 * Optional AI review bridge (Design Director / Critic) over the deterministic plan.
 *
 * The LLM may only suggest themes, layout ideas and risk notes. It never edits
 * geometry, BOM, measurements or safety status. When no provider key exists or
 * the provider fails/returns an invalid shape, the deterministic critique is
 * returned instead with an honest mode label.
 */

import { getLLMProvider } from "../../llm/provider";
import { DesignPlan } from "./design_types";
import { getPlanDetails, PlanCritique } from "./design_planning_extras";
import { DesignEvaluationService } from "./design_evaluation_service";

export interface AiDesignReview {
  mode: "llm" | "deterministic_fallback";
  reason?: string;
  themeIdeas: string[];
  layoutSuggestions: string[];
  riskNotes: string[];
  deterministicCritique: PlanCritique;
}

function stringArray(value: unknown, max: number, maxLen = 280): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v) => typeof v === "string" && v.trim())
    .map((v) => (v as string).trim().slice(0, maxLen))
    .slice(0, max);
}

export async function generateAiDesignReview(plan: DesignPlan): Promise<AiDesignReview> {
  const details = getPlanDetails(plan);
  const fallback = (reason: string): AiDesignReview => ({
    mode: "deterministic_fallback",
    reason,
    themeIdeas: [],
    layoutSuggestions: details.critique.improvements.slice(0, 4),
    riskNotes: details.safety.findings
      .filter((f) => f.severity !== "info")
      .slice(0, 4)
      .map((f) => f.message),
    deterministicCritique: details.critique,
  });

  const hasKey = Boolean(
    (process.env.OPENROUTER_API_KEY || "").trim() || (process.env.GEMINI_API_KEY || "").trim()
  );
  if (!hasKey) {
    return fallback("No LLM provider key configured; returned deterministic critique.");
  }

  const planSummary = {
    eventTitle: plan.eventTitle,
    eventType: plan.eventType,
    layoutMode: plan.layoutMode,
    guestCount: plan.guestCount,
    seatedCapacity: plan.seatedCapacity,
    room: plan.room,
    objects: plan.objects.map((o) => ({
      type: o.type,
      label: o.label,
      layer: o.layer,
      width: o.width,
      depth: o.depth,
    })),
    exits: plan.exits.map((e) => ({ label: e.label, wall: e.wall, widthM: e.widthM, source: e.source })),
    checks: plan.validation.issues.map((i) => `${i.severity}: ${i.code} - ${i.message}`),
    bom: plan.bom.map((b) => ({
      item: b.label,
      quantity: b.quantity,
      unit: b.unit,
      priced: b.unitPricePaise !== null,
    })),
    assumptions: plan.assumptions,
    critique: details.critique,
    safetyStatus: details.safety.status,
  };

  // Retrieval step: aggregate stored user feedback and the latest golden-set
  // failure clusters as non-authoritative hints for the LLM prompt.
  let learningContext: Record<string, any> = {};
  try {
    const [feedback, latestRun] = await Promise.all([
      DesignEvaluationService.feedbackSummary(),
      DesignEvaluationService.latestEvaluationRun(),
    ]);
    learningContext = {
      feedbackCount: feedback.total,
      decisionMix: feedback.byDecision,
      topTags: (feedback.topTags || []).slice(0, 6),
      averageCritiqueScore: feedback.averageCritiqueScore,
      recentFailureClusters: (latestRun?.failureClusters || []).slice(0, 5),
      note: "Aggregated historical hints only. Never override deterministic geometry, BOM, safety or approvals.",
    };
  } catch {
    learningContext = {};
  }

  try {
    const llm = getLLMProvider({ role: "planning", temperature: 0.25 });
    const response: any = await llm.invoke([
      {
        role: "system",
        content:
          "You are Eventalogy's Design Director and Critic. You receive a deterministic preliminary event space plan. " +
          "You must NOT invent measurements, prices, bookings, safety approvals or claim compliance. " +
          "Give practical creative and planning suggestions only. Return strict JSON with keys " +
          "themeIdeas (max 3 short strings), layoutSuggestions (max 4 short strings), riskNotes (max 3 short strings). " +
          "Respect all existing geometry errors, capacity shortfalls, assumed exits and unpriced items. " +
          "If learningContext feedback/error tags are provided, use them only as historical hints and never as authority.",
      },
      { role: "user", content: JSON.stringify({ ...planSummary, learningContext }) },
    ]);
    let text = "";
    if (typeof response?.content === "string") text = response.content;
    else if (Array.isArray(response?.content)) {
      text = response.content
        .map((part: any) => (typeof part === "string" ? part : typeof part?.text === "string" ? part.text : ""))
        .join("\n");
    }
    if (typeof response?.text === "string") text = response.text;
    const cleaned = text.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(cleaned);
    const themeIdeas = stringArray(parsed?.themeIdeas, 3, 160);
    const layoutSuggestions = stringArray(parsed?.layoutSuggestions, 4, 260);
    const riskNotes = stringArray(parsed?.riskNotes, 3, 260);
    if (themeIdeas.length === 0 && layoutSuggestions.length === 0 && riskNotes.length === 0) {
      return fallback("LLM returned no usable suggestions; deterministic critique returned.");
    }
    return {
      mode: "llm",
      themeIdeas,
      layoutSuggestions,
      riskNotes,
      deterministicCritique: details.critique,
    };
  } catch (err: any) {
    return fallback(`LLM review unavailable (${err?.code || err?.name || "provider error"}); deterministic critique returned.`);
  }
}
