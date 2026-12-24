import { z } from "zod";
import { SystemMessage, HumanMessage, AIMessage, ToolMessage } from "@langchain/core/messages";
import { getLLMProvider } from "../llm/provider";import { logAgentAction } from "../services/agent_log_service";
import { createAgentTask, updateAgentTaskStatus } from "../services/agent_task_service";
import { saveAIPlan } from "../services/ai_plan_service";
import { executeTool } from "../utils/tool_executor";
import { getAllCategoriesTool, getEventTypesTool, getPackagesTool } from "../tools/services";
import { generateConceptVisualTool } from "../tools/visual_generation";
import type { VisualCategory } from "../services/visual/image_generation_service";
import type { GenerateConceptVisualResult } from "../services/visual/image_generation_service";
import { dedupeStrings, parseInrAmount } from "../utils/agent_helpers";
import type { StateType, EventPlan, ProductionArtifact } from "../graph/state";

const PlanSchema = z.object({
  title: z.string(),
  summary: z.string(),
  requiredServices: z.array(z.string()).describe("Service category names from Eventalogy and any user-requested custom services"),
  venueCharacteristics: z.array(z.string()),
  estimatedInitialBudget: z.number(),
  dependencies: z.array(z.string()),
});

export async function eventPlanningAgentNode(state: StateType): Promise<Partial<StateType>> {
  const startTime = Date.now();
  await logAgentAction(state.workflowId, "event_planning_agent", "start", "running");
  const taskId = await createAgentTask(state.workflowId, "event_planning_agent", "running", { requirements: state.eventRequirements }, false);

  const tools = [getAllCategoriesTool, getEventTypesTool, getPackagesTool];
  const llm = getLLMProvider({ role: "planning", temperature: 0.2 });
  const customSpaceInfo = state.eventRequirements?.spaceMode === "custom" && state.eventRequirements?.customSpace
    ? `\nCUSTOM SPACE PROVIDED BY CLIENT:\n${JSON.stringify(state.eventRequirements.customSpace, null, 2)}\nAdapt venueCharacteristics and service needs (e.g., outdoor tenting/weatherproofing, power/lighting/draping) to this space.`
    : "";

  const req = state.eventRequirements ?? {};
  const customSpace = req.customSpace ?? (state.metadata as any)?.customSpace;
  const locationDisplay =
    req.fullLocation ||
    [req.area, req.location ?? req.city, req.state, req.country].filter(Boolean).join(", ") ||
    "Pan-India";
  const customPreferences = Array.isArray(req.preferences)
    ? req.preferences.filter((p): p is string => typeof p === "string" && p.trim().length > 0)
    : [];

  const systemPrompt = `You are the Eventalogy Event Planning Agent.

You receive structured event requirements and must create a comprehensive event plan.

Your responsibilities:
1. Use tools to fetch available service categories from the Eventalogy system
2. Check what event type packages are available (note: if the user's eventType is custom and has no preset package, design a tailored bespoke plan for it anyway)
3. Reason carefully about which services are actually needed for this specific event
4. Do NOT produce a generic checklist - adapt to the specific event type, scale, location (${locationDisplay}), and budget
5. Map to Eventalogy catalog categories where applicable AND honor any custom services/preferences requested by the user (e.g. custom production elements, specialty vendors)
6. If customSpace metadata or spaceMode="custom" is provided, tailor venueCharacteristics and spatial/rigging notes to those exact room/site dimensions and environment instead of assuming a hotel ballroom

Think about:
- Scale: A 50-person birthday party needs different services than a 500-person wedding or 1000-person hackathon
- Budget constraints: factor into the estimated breakdown (if budget is "Flexible / Request Quote", propose a realistic benchmark estimate)
- Cultural & regional context: account for Indian regional context (${locationDisplay}) and event customs${customSpaceInfo}

Current event requirements:
${JSON.stringify(req, null, 2)}${
    customSpace
      ? `\n\nCustom Space Metadata:\n${JSON.stringify(customSpace, null, 2)}`
      : ""
  }`;

  const messages: any[] = [
    new SystemMessage(systemPrompt),
    new HumanMessage(`Please create the event plan based on these requirements.`),
  ];

  try {
    let iterations = 0;
    let finalPlan: any = null;
    let fallbackText: string | null = null;

    const submitToolDef = {
      name: "submit_event_plan_results",
      description: "MUST be called to finalize your response. Call this when you have finished planning the event.",
      schema: PlanSchema,
    };

    const modelWithTools = llm.bindTools([...tools, submitToolDef]);

    while (iterations < 4) {
      const response = await modelWithTools.invoke(messages) as AIMessage;
      messages.push(response);
      
      if (response.content && typeof response.content === 'string') {
        fallbackText = response.content;
      }
      
      if (!response.tool_calls?.length) {
        try {
          const forcedModel = (llm as any).bindTools([submitToolDef], {
            tool_choice: { type: "function", function: { name: "submit_event_plan_results" } },
          });
          const forcedResponse = await forcedModel.invoke(messages) as AIMessage;
          const submitCall = forcedResponse.tool_calls?.find(tc => tc.name === "submit_event_plan_results");
          if (submitCall) {
            finalPlan = submitCall.args;
            break;
          }
        } catch (_) {
          // Ignore forced tool_choice error and fall through to failure gate
        }
        break;
      }
      
      let extractionFound = false;
      
      for (const tc of response.tool_calls) {
        if (tc.name === "submit_event_plan_results") {
          finalPlan = tc.args;
          extractionFound = true;
          break;
        } else {
          const toolToRun = tools.find(t => t.name === tc.name);
          if (toolToRun) {
            const result = await executeTool([toolToRun] as any, tc);
            messages.push(new ToolMessage({ content: result, tool_call_id: tc.id! }));
          }
        }
      }
      
      if (extractionFound) break;
      iterations++;
    }

    if (!finalPlan) {
      const errMsg = fallbackText
        ? `Event planning agent failed to invoke submit_event_plan_results (text returned: ${fallbackText.slice(0, 120)})`
        : "Event planning agent failed to output structured event plan.";
      await updateAgentTaskStatus(taskId, "error", undefined, errMsg);
      await logAgentAction(state.workflowId, "event_planning_agent", "failed", "error", { error: errMsg });
      return {
        failedTasks: ["event_planning_agent"],
        lastError: errMsg,
        workflowStatus: "error",
        retryCount: (state.retryCount ?? 0) + 1,
        agentHistory: [{ agent: "event_planning_agent", stage: "planning", status: "error", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: errMsg }],
      };
    }

    const parsedPlan = PlanSchema.safeParse(finalPlan);
    if (!parsedPlan.success) {
      const errMsg = `Event planning output validation failed: ${parsedPlan.error.issues.map((i) => `${i.path.join(".") || "output"}: ${i.message}`).join("; ")}`;
      await updateAgentTaskStatus(taskId, "error", undefined, errMsg);
      await logAgentAction(state.workflowId, "event_planning_agent", "failed", "error", { error: errMsg });
      return {
        failedTasks: ["event_planning_agent"],
        lastError: errMsg,
        workflowStatus: "error",
        retryCount: (state.retryCount ?? 0) + 1,
        agentHistory: [{ agent: "event_planning_agent", stage: "planning", status: "error", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: errMsg }],
      };
    }
    const rawPlan = parsedPlan.data;
    const eventLabel = String(req.eventType ?? req.eventTitle ?? "Event").trim() || "Event";
    const customSpaceDims = [
      req.customSpace?.lengthFt ? `${req.customSpace.lengthFt}ft` : null,
      req.customSpace?.widthFt ? `${req.customSpace.widthFt}ft` : null,
      req.customSpace?.ceilingHeightFt ? `${req.customSpace.ceilingHeightFt}ft ceiling` : null,
    ]
      .filter(Boolean)
      .join(" x ");
    const requiredServices = dedupeStrings(rawPlan.requiredServices, 25);
    const venueCharacteristics = dedupeStrings(rawPlan.venueCharacteristics, 20);
    if (requiredServices.length === 0) {
      requiredServices.push("Event Planning & Production Management");
    }
    if (venueCharacteristics.length === 0) {
      venueCharacteristics.push(
        req.spaceMode === "custom"
          ? `Client ${req.customSpace?.setting ?? "custom"} space${customSpaceDims ? ` (${customSpaceDims})` : ""}`
          : "Flexible event venue"
      );
    }
    const parsedBudgetFallback = parseInrAmount(req.budgetStr) ?? 0;
    const estimatedInitialBudget =
      typeof rawPlan.estimatedInitialBudget === "number" &&
      Number.isFinite(rawPlan.estimatedInitialBudget) &&
      rawPlan.estimatedInitialBudget >= 0
        ? Math.round(rawPlan.estimatedInitialBudget * 100) / 100
        : parsedBudgetFallback;
    const plan = {
      ...rawPlan,
      title: rawPlan.title.trim() || `${eventLabel} Production Plan`,
      summary:
        rawPlan.summary.trim() ||
        `Preliminary production plan for ${eventLabel} covering ${requiredServices.length} service(s).`,
      requiredServices,
      venueCharacteristics,
      estimatedInitialBudget,
      dependencies: dedupeStrings(rawPlan.dependencies, 20),
    };

    const planId = await saveAIPlan({
      userId: state.userId,
      eventId: state.eventId,
      eventRequirements: state.eventRequirements,
      recommendations: plan.requiredServices,
      estimatedBudget: plan.estimatedInitialBudget.toString(),
      status: "generated",
    });

    await updateAgentTaskStatus(taskId, "completed", plan);
    await logAgentAction(state.workflowId, "event_planning_agent", "complete", "success", { planId, title: plan.title, servicesCount: plan.requiredServices.length, durationMs: Date.now() - startTime });

    const customSpaceLines: string[] = [];
    if (req.spaceMode) {
      customSpaceLines.push(`- **Space Mode:** ${req.spaceMode}`);
    }
    if (customSpace && typeof customSpace === "object") {
      const dims = [
        customSpace.lengthFt ? `${customSpace.lengthFt} ft (L)` : null,
        customSpace.widthFt ? `${customSpace.widthFt} ft (W)` : null,
        customSpace.ceilingHeightFt ? `${customSpace.ceilingHeightFt} ft (H)` : null,
      ]
        .filter(Boolean)
        .join(" × ");
      customSpaceLines.push(
        `- **Custom Space:** ${customSpace.setting || customSpace.environment || "Custom Venue"}${dims ? ` — ${dims}` : ""}`
      );
      if (customSpace.notes) {
        customSpaceLines.push(`- **Custom Space Notes:** ${customSpace.notes}`);
      }
      const photoCount = (customSpace.photoNames?.length ?? 0) + (customSpace.photoUrls?.length ?? 0);
      if (photoCount > 0) {
        customSpaceLines.push(`- **Space Reference Photos:** ${photoCount} attached`);
      }
    }

    const briefArtifact: ProductionArtifact = {
      artifactId: `brief-${state.workflowId}-v1`,
      type: "event_brief",
      title: plan.title || "Event Production Brief",
      summary: plan.summary || "Comprehensive event production and requirement brief.",
      version: 1,
      format: "markdown",
      mimeType: "text/markdown",
      content: [
        `# ${plan.title || "Event Production Brief"}`,
        "",
        "## Executive Summary",
        plan.summary || "No executive summary provided.",
        "",
        "## Event Specifications",
        ...(req.eventTitle ? [`- **Event Title:** ${req.eventTitle}`] : []),
        `- **Event Type:** ${req.eventType ?? "Unspecified"}`,
        ...(req.dateStr ? [`- **Target Date:** ${req.dateStr}`] : []),
        `- **Estimated Guests:** ${req.guestCount ?? "To be confirmed"}`,
        `- **Preferred City / Region:** ${locationDisplay}`,
        ...(req.budgetStr ? [`- **Target Budget:** ${req.budgetStr}`] : []),
        `- **Estimated Initial Budget:** INR ${(plan.estimatedInitialBudget ?? 0).toLocaleString("en-IN")}`,
        ...customSpaceLines,
        "",
        "## Required Services & Modules",
        ...(plan.requiredServices && plan.requiredServices.length > 0
          ? plan.requiredServices.map((s: string) => `- ${s}`)
          : ["- Standard event planning & management"]),
        ...(customPreferences.length > 0
          ? [
              "",
              "## Requested Services & Preferences",
              ...customPreferences.map((p: string) => `- ${p}`),
            ]
          : []),
        "",
        "## Venue Specifications",
        ...(plan.venueCharacteristics && plan.venueCharacteristics.length > 0
          ? plan.venueCharacteristics.map((v: string) => `- ${v}`)
          : ["- Standard multi-purpose banquet / lawn"]),
      ].join("\n"),
      status: "draft",
      requiresReview: true,
      assumptions: plan.dependencies && plan.dependencies.length > 0
        ? plan.dependencies
        : ["Estimates and service scopes are preliminary subject to specialist discovery."],
      sources: [
        {
          title: "Eventalogy Category & Package Catalog",
          sourceType: "catalog",
          notes: "Derived from standard catalog service templates and planner rules.",
        },
      ],
      metadata: {
        workflowId: state.workflowId,
        aiPlanId: planId,
        eventId: state.eventId ?? undefined,
        estimatedInitialBudget: plan.estimatedInitialBudget,
        servicesCount: plan.requiredServices?.length ?? 0,
        ...(req.state ? { state: req.state } : {}),
        ...(req.city || req.location ? { city: req.city ?? req.location } : {}),
        ...(req.fullLocation ? { fullLocation: req.fullLocation } : {}),
        ...(customSpace ? { customSpace } : {}),
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const emittedArtifacts: ProductionArtifact[] = [briefArtifact];

    if ((state.metadata as any)?.includeConceptVisual === true) {
      try {
        const eventTypeStr = String(state.eventRequirements?.eventType ?? "Event");
        const lowerType = eventTypeStr.toLowerCase();
        let visualCategory: VisualCategory = "venue_styling";
        if (lowerType.includes("wedding") || lowerType.includes("sangeet") || lowerType.includes("mandap")) {
          visualCategory = "mandap";
        } else if (
          lowerType.includes("conference") ||
          lowerType.includes("summit") ||
          lowerType.includes("concert") ||
          lowerType.includes("corporate") ||
          lowerType.includes("launch")
        ) {
          visualCategory = "stage";
        }

        const visualRaw = await generateConceptVisualTool.invoke({
          eventType: eventTypeStr,
          category: visualCategory,
          themeDescription: plan.summary || `${eventTypeStr} production design`,
          guestCount: state.eventRequirements?.guestCount,
          venueStyle: plan.venueCharacteristics?.[0] || "Luxury Event Venue",
          aspectRatio: "16:9",
          workflowId: state.workflowId,
        });
        const visualRes: GenerateConceptVisualResult =
          typeof visualRaw === "string"
            ? JSON.parse(visualRaw)
            : (visualRaw as unknown as GenerateConceptVisualResult);

        emittedArtifacts.push({
          artifactId: `concept-visual-${state.workflowId}-v1`,
          type: "concept_visual",
          title: `${plan.title || eventTypeStr} — Concept Visual`,
          summary: visualRes.success
            ? `Generated ${visualRes.widthPx}x${visualRes.heightPx} ${visualCategory} concept render via ${visualRes.modelUsed}.`
            : `Concept visual prompt prepared (${visualRes.modelUsed}): ${visualRes.error || "awaiting image provider"}`,
          version: 1,
          format: "json",
          mimeType: "application/json",
          content: JSON.stringify(visualRes, null, 2),
          contentUrl: visualRes.imageUrl,
          imageBase64: visualRes.imageBase64,
          status: visualRes.success ? "validated" : "draft",
          requiresReview: false,
          sources: [
            {
              title: "Eventalogy AI Visual Studio",
              sourceType: "web",
              notes: `Provider model: ${visualRes.modelUsed}`,
            },
          ],
          metadata: {
            workflowId: state.workflowId,
            modelUsed: visualRes.modelUsed,
            category: visualCategory,
            success: visualRes.success,
          },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      } catch (visErr: any) {
        console.warn("[EventPlanningAgent] Concept visual generation skipped:", visErr?.message);
      }
    }

    return {
      eventPlan: plan as EventPlan,
      aiPlanId: planId,
      currentAgent: "orchestrator_agent",
      currentStage: "planning",
      workflowStatus: "active",
      artifacts: emittedArtifacts,
      agentHistory: [{ agent: "event_planning_agent", stage: "planning", status: "success", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: `Plan: "${plan.title}" | ${plan.requiredServices.length} services` }],
      completedTasks: ["event_planning_agent"],
    };
  } catch (err: any) {
    await updateAgentTaskStatus(taskId, "error", undefined, err.message);
    await logAgentAction(state.workflowId, "event_planning_agent", "failed", "error", { error: err.message });
    return {
      failedTasks: ["event_planning_agent"],
      lastError: `Planning error: ${err.message}`,
      workflowStatus: "error",
      retryCount: (state.retryCount ?? 0) + 1,
      agentHistory: [{ agent: "event_planning_agent", stage: "planning", status: "error", startedAt: new Date(startTime).toISOString(), notes: err.message }],
    };
  }
}
