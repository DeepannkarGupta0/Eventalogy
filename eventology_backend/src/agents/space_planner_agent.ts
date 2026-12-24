/**
 * LangGraph node that auto-invokes the owner-scoped Space Planner tools from
 * design_agent_tools.ts during chat when the user asks for a space/floor plan
 * or supplies an explicit, sanitized spacePlanRequest.
 *
 * Safety rules:
 * - Owner identity always comes from authenticated graph state (never tool input).
 * - Drafts are deterministic, owned by the signed-in user, and remain unverified.
 * - Never books, pays, or approves anything.
 */

import { logAgentAction } from "../services/agent_log_service";
import { createSpacePlanTools } from "../services/design/design_agent_tools";
import type { ProductionArtifact, StateType } from "../graph/state";

const SPACE_PLAN_INTENT =
  /\b(space plan|floor plan|seating plan|seating layout|layout plan|layout draft|layout preview|design studio|design draft|banquet layout|theatre layout|theater layout|classroom layout|cocktail layout|exhibition layout|stage plot|cad layout)\b/i;

const LAYOUT_MODES = ["banquet", "theatre", "cabaret", "classroom", "cocktail", "exhibition"] as const;

export function detectSpacePlanIntent(message: string): boolean {
  return typeof message === "string" && SPACE_PLAN_INTENT.test(message);
}

export function hasPendingSpacePlanRequest(state: Pick<StateType, "metadata">): boolean {
  const req = (state.metadata as any)?.spacePlanRequest;
  return Boolean(req && typeof req === "object" && typeof req.action === "string");
}

export function shouldRunSpacePlanner(state: Pick<StateType, "userMessage" | "metadata">): boolean {
  const msg = typeof state.userMessage === "string" ? state.userMessage : "";
  return detectSpacePlanIntent(msg) || hasPendingSpacePlanRequest(state);
}

function asPositiveNumber(v: unknown): number | undefined {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function normalizeLayoutMode(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const v = raw.trim().toLowerCase();
  return (LAYOUT_MODES as readonly string[]).includes(v) ? v : undefined;
}

function normalizeSpaceEventType(raw: unknown): string | undefined {
  if (typeof raw !== "string" || !raw.trim()) return undefined;
  const v = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (["wedding", "shaadi", "marriage", "reception", "sangeet", "mehendi"].includes(v)) {
    return "wedding";
  }
  if (
    [
      "corporate",
      "conference",
      "corporate_conference",
      "corporate_event",
      "summit",
      "seminar",
      "launch",
      "concert",
    ].includes(v)
  ) {
    return "corporate_conference";
  }
  if (["birthday", "birthday_party", "private_party", "party", "anniversary"].includes(v)) {
    return "birthday";
  }
  if (v.includes("wedding")) return "wedding";
  if (v.includes("conference") || v.includes("corporate") || v.includes("summit")) {
    return "corporate_conference";
  }
  if (v.includes("birthday") || v.includes("party") || v.includes("anniversary")) {
    return "birthday";
  }
  return undefined;
}

function detectLayoutMode(message: string): string | undefined {
  const lower = message.toLowerCase();
  for (const mode of LAYOUT_MODES) {
    if (new RegExp(`\\b${mode}\\b`).test(lower)) return mode;
  }
  return undefined;
}

function parseToolResult(raw: unknown): any {
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {
      return { ok: false, error: "Tool returned an unreadable response." };
    }
  }
  if (raw && typeof raw === "object") return raw;
  return { ok: false, error: "Tool returned no response." };
}

export async function spacePlannerAgentNode(state: StateType): Promise<Partial<StateType>> {
  const startTime = Date.now();
  await logAgentAction(state.workflowId, "space_planner_agent", "tool_requested", "running");

  const metadata: Record<string, any> = {
    ...(state.metadata ?? {}),
    // Clear one-shot structured request so it never replays on later turns.
    spacePlanRequest: null,
  };
  const reqMeta =
    state.metadata?.spacePlanRequest && typeof state.metadata.spacePlanRequest === "object"
      ? (state.metadata.spacePlanRequest as Record<string, any>)
      : {};
  const message = typeof state.userMessage === "string" ? state.userMessage : "";
  const role = typeof metadata.userRole === "string" ? metadata.userRole : undefined;
  const action =
    typeof reqMeta.action === "string"
      ? reqMeta.action
      : "create_draft";

  const tools = createSpacePlanTools(state.userId, role);
  const pickTool = (name: string) => tools.find((t) => t.name === name);

  const finish = (status: string, extra: Record<string, any> = {}, artifact?: ProductionArtifact): Partial<StateType> => {
    const error = typeof extra.error === "string" ? extra.error : undefined;
    return {
      metadata: {
        ...metadata,
        spacePlanToolStatus: status,
        spacePlanToolResult: extra,
      },
      ...(artifact ? { artifacts: [artifact] } : {}),
      completedTasks: ["space_planner_agent"],
      agentHistory: [
        {
          agent: "space_planner_agent",
          stage: state.currentStage,
          status: status === "failed" ? "error" : status === "skipped" ? "skipped" : "success",
          startedAt: new Date(startTime).toISOString(),
          durationMs: Date.now() - startTime,
          notes: error || `Space planner tool status: ${status}`,
        },
      ],
    };
  };

  try {
    // Summary / suggestion actions operate only on an existing saved design ID.
    if (action === "summary" || action === "suggest_edits") {
      const designId = typeof reqMeta.designId === "string" ? reqMeta.designId.trim() : "";
      if (!designId) {
        return finish("skipped", { reason: "designId is required for this space plan action." });
      }
      const toolName = action === "summary" ? "get_space_plan_summary" : "suggest_space_plan_edits";
      const tool = pickTool(toolName);
      if (!tool) return finish("failed", { error: `Tool ${toolName} is not available.` });
      const parsed = parseToolResult(await (tool as any).invoke({ designId }));
      metadata.spacePlanAction = action;
      metadata.spacePlanDesignId = designId;
      if (!parsed.ok) {
        await logAgentAction(state.workflowId, "space_planner_agent", "tool_failed", "warning", {
          toolName,
          error: parsed.error,
        });
        return finish("failed", { error: parsed.error || "Space plan action failed." });
      }
      return finish("completed", { action, result: parsed });
    }

    // Create a deterministic draft plan. Never invent missing room dimensions.
    const requirements = state.eventRequirements ?? {};
    const customSpace = (reqMeta.customSpace ?? requirements.customSpace ?? metadata.customSpace) as
      | Record<string, any>
      | undefined;

    const eventTypeRaw = reqMeta.eventType ?? requirements.eventType;
    const eventType = normalizeSpaceEventType(eventTypeRaw);
    const guestCount = asPositiveNumber(reqMeta.guestCount ?? requirements.guestCount);
    const lengthM =
      asPositiveNumber(reqMeta.lengthM) ??
      (asPositiveNumber(customSpace?.lengthFt) !== undefined
        ? Number((asPositiveNumber(customSpace?.lengthFt)! * 0.3048).toFixed(2))
        : undefined);
    const widthM =
      asPositiveNumber(reqMeta.widthM) ??
      (asPositiveNumber(customSpace?.widthFt) !== undefined
        ? Number((asPositiveNumber(customSpace?.widthFt)! * 0.3048).toFixed(2))
        : undefined);

    if (!eventType || !guestCount || !lengthM || !widthM) {
      return finish("skipped", {
        reason:
          "Space plan draft skipped: a supported event type (wedding, corporate_conference, birthday), guest count, and room length/width are required.",
      });
    }

    const environmentText = `${customSpace?.setting ?? ""} ${customSpace?.environment ?? ""} ${message}`;
    const openSky =
      typeof reqMeta.openSky === "boolean"
        ? reqMeta.openSky
        : /\b(open sky|open ground|outdoor|lawn|terrace|rooftop|courtyard|garden)\b/i.test(
            environmentText
          );
    const ceilingRaw =
      asPositiveNumber(reqMeta.ceilingHeightM) ?? asPositiveNumber(customSpace?.ceilingHeightFt);
    const ceilingHeightM =
      openSky || ceilingRaw === undefined
        ? undefined
        : asPositiveNumber(reqMeta.ceilingHeightM) !== undefined
          ? ceilingRaw
          : Number((ceilingRaw * 0.3048).toFixed(2));

    const layoutMode =
      normalizeLayoutMode(reqMeta.layoutMode) ?? detectLayoutMode(message);

    const tool = pickTool("create_space_plan_draft");
    if (!tool) return finish("failed", { error: "Space plan draft tool is not available." });

    const parsed = parseToolResult(
      await (tool as any).invoke({
        eventType,
        guestCount,
        lengthM,
        widthM,
        ...(layoutMode ? { layoutMode } : {}),
        ...(ceilingHeightM !== undefined ? { ceilingHeightM } : {}),
        ...(openSky ? { openSky: true } : {}),
        ...(typeof reqMeta.stageRequired === "boolean"
          ? { stageRequired: reqMeta.stageRequired }
          : /\b(stage|mandap|podium|catwalk)\b/i.test(message)
            ? { stageRequired: true }
            : {}),
        ...(typeof requirements.eventTitle === "string" && requirements.eventTitle.trim()
          ? { eventTitle: requirements.eventTitle.trim().slice(0, 160) }
          : {}),
        ...(state.eventId ? { eventId: state.eventId } : {}),
      })
    );

    if (!parsed.ok || !parsed.draft?.designId) {
      await logAgentAction(state.workflowId, "space_planner_agent", "tool_failed", "warning", {
        toolName: "create_space_plan_draft",
        error: parsed.error || parsed.code,
      });
      return finish("failed", {
        error: parsed.error || "Space plan draft could not be created.",
        code: parsed.code,
      });
    }

    const draft = parsed.draft;
    const artifact: ProductionArtifact = {
      artifactId: `space-plan-${draft.designId}`,
      type: "spatial_layout",
      title: `Space plan draft: ${draft.eventTitle || requirements.eventTitle || "Event"}`,
      summary: `Saved deterministic space plan draft ${draft.designId} (${draft.layoutMode}, ${draft.guestCount} guests). Validation: ${draft.errorCount} errors, ${draft.warningCount} warnings. Needs human review before production.`,
      version: Number(draft.version ?? 1),
      format: "json",
      mimeType: "application/json",
      content: JSON.stringify(parsed, null, 2),
      status: "draft",
      requiresReview: true,
      sources: [
        {
          title: "Eventalogy deterministic Space Planner",
          sourceType: "calculation",
          entityId: draft.designId,
          notes: "Preliminary layout draft; not verified for safety, booking, or pricing.",
        },
      ],
      metadata: {
        designId: draft.designId,
        eventId: state.eventId ?? undefined,
        ownerId: state.userId,
        layoutMode: draft.layoutMode,
        validationPassed: draft.validationPassed,
        requiresReview: true,
        studioRoute: `/design-studio?designId=${draft.designId}`,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    metadata.spacePlanAction = "create_draft";
    metadata.spacePlanDesignId = draft.designId;

    await logAgentAction(state.workflowId, "space_planner_agent", "tool_completed", "success", {
      toolName: "create_space_plan_draft",
      designId: draft.designId,
      validationPassed: draft.validationPassed,
    });

    return finish("completed", { action: "create_draft", designId: draft.designId, summary: draft }, artifact);
  } catch (err: any) {
    await logAgentAction(state.workflowId, "space_planner_agent", "tool_error", "error", {
      error: err?.message ?? "unknown error",
    });
    return finish("failed", { error: err?.message || "Space planner tool failed." });
  }
}
