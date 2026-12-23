/**
 * Owner-scoped Space Planner actions exposed to chat agents and authenticated tool routes.
 * Tools never accept arbitrary owner IDs; scope is bound from the authenticated user.
 * Creates drafts and suggestions only — never bookings, payments or approvals.
 */

import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { DesignInputError, DesignPlan } from "./design_types";
import { DesignService, RawDesignRequest } from "./design_service";
import { getPlanDetails } from "./design_planning_extras";
import { generateAiDesignReview } from "./design_ai_review_service";
import { StoredDesign } from "./design_service";

function assertPlanAccess(plan: StoredDesign | null, userId: string, role?: string): StoredDesign {
  if (!plan) {
    throw new DesignInputError("Space plan was not found.", "DESIGN_NOT_FOUND", 404);
  }
  if (plan.ownerId !== userId && role !== "admin") {
    throw new DesignInputError("You do not have access to this space plan.", "DESIGN_FORBIDDEN", 403);
  }
  return plan;
}

function briefSummary(plan: DesignPlan & { designId?: string }) {
  return {
    designId: plan.designId,
    eventTitle: plan.eventTitle,
    eventType: plan.eventType,
    layoutMode: plan.layoutMode,
    guestCount: plan.guestCount,
    seatedCapacity: plan.seatedCapacity,
    validationPassed: plan.validation.passed,
    errorCount: plan.validation.errorCount,
    warningCount: plan.validation.warningCount,
    requiresReview: plan.requiresReview,
    version: plan.version,
    revision: plan.revision,
    bomLineCount: plan.bom.length,
    topIssues: plan.validation.issues.slice(0, 5).map((i) => `${i.severity}: ${i.message}`),
  };
}

export async function createSpacePlanDraftForUser(
  userId: string,
  rawBody: RawDesignRequest
): Promise<ReturnType<typeof briefSummary> & { historyEntryId: string }> {
  if (!userId || typeof userId !== "string") {
    throw new DesignInputError("Sign in to create a space plan draft.", "AUTH_REQUIRED", 401);
  }
  const result = await DesignService.generateAndSave(userId, rawBody);
  return { ...briefSummary(result.design), historyEntryId: result.historyEntryId };
}

export async function getSpacePlanSummaryForUser(
  userId: string,
  role: string | undefined,
  designId: string
) {
  const plan = assertPlanAccess(await DesignService.getDesign(designId), userId, role);
  const details = getPlanDetails(plan);
  return {
    ...briefSummary(plan),
    stagePlotPresent: details.stagePlot.stagePresent,
    stageZoneCount: details.stagePlot.zones.length,
    runOfShowSegments: details.runOfShow.segments.length,
    safetyStatus: details.safety.status,
    critiqueScore: details.critique.score,
    critiqueGrade: details.critique.grade,
    improvements: details.critique.improvements.slice(0, 4),
    safetyFindings: details.safety.findings.slice(0, 5).map((f) => `${f.severity}: ${f.message}`),
  };
}

export async function suggestSpacePlanEditsForUser(
  userId: string,
  role: string | undefined,
  designId: string
) {
  const plan = assertPlanAccess(await DesignService.getDesign(designId), userId, role);
  const review = await generateAiDesignReview(plan);
  return { designId, mode: review.mode, review };
}

/** LangChain tool factory for agent graphs. Owner is bound by the caller from auth state. */
export function createSpacePlanTools(ownerId: string, role?: string) {
  return [
    tool(
      async (input) => {
        try {
          const result = await createSpacePlanDraftForUser(ownerId, {
            eventType: input.eventType,
            guestCount: input.guestCount,
            layoutMode: input.layoutMode,
            eventTitle: input.eventTitle,
            room: {
              lengthM: input.lengthM,
              widthM: input.widthM,
              ...(input.ceilingHeightM !== undefined ? { ceilingHeightM: input.ceilingHeightM } : {}),
              ...(input.openSky ? { openSky: true } : {}),
            },
            stageRequired: input.stageRequired,
            eventId: input.eventId,
          });
          return JSON.stringify({ ok: true, draft: result });
        } catch (err: any) {
          return JSON.stringify({ ok: false, error: err?.message ?? "Could not create draft", code: err?.code });
        }
      },
      {
        name: "create_space_plan_draft",
        description:
          "Create a preliminary deterministic 2D space plan draft owned by the signed-in user. Never books, pays or approves anything.",
        schema: z.object({
          eventType: z.enum(["wedding", "corporate_conference", "birthday"]),
          guestCount: z.number().int().min(1).max(100000),
          layoutMode: z.enum(["banquet", "theatre", "cabaret", "classroom", "cocktail", "exhibition"]).optional(),
          eventTitle: z.string().max(160).optional(),
          lengthM: z.number().min(3).max(500),
          widthM: z.number().min(3).max(500),
          ceilingHeightM: z.number().positive().max(100).optional(),
          openSky: z.boolean().optional(),
          stageRequired: z.boolean().optional(),
          eventId: z.string().max(120).optional(),
        }),
      }
    ),
    tool(
      async ({ designId }) => {
        try {
          const summary = await getSpacePlanSummaryForUser(ownerId, role, designId);
          return JSON.stringify({ ok: true, summary });
        } catch (err: any) {
          return JSON.stringify({ ok: false, error: err?.message ?? "Could not load summary", code: err?.code });
        }
      },
      {
        name: "get_space_plan_summary",
        description: "Read a saved space plan summary and safety/critique status. Only plans owned by the current user (or admin) are accessible.",
        schema: z.object({ designId: z.string().min(1).max(160) }),
      }
    ),
    tool(
      async ({ designId }) => {
        try {
          const result = await suggestSpacePlanEditsForUser(ownerId, role, designId);
          return JSON.stringify({ ok: true, ...result });
        } catch (err: any) {
          return JSON.stringify({ ok: false, error: err?.message ?? "Could not suggest edits", code: err?.code });
        }
      },
      {
        name: "suggest_space_plan_edits",
        description: "Get optional design suggestions grounded in a saved space plan. Suggestions never change geometry, BOM or safety status.",
        schema: z.object({ designId: z.string().min(1).max(160) }),
      }
    ),
  ];
}
