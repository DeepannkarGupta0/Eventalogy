import { z } from "zod";
import { SystemMessage, HumanMessage, AIMessage, ToolMessage } from "@langchain/core/messages";
import { getLLMProvider } from "../llm/provider";
import { logAgentAction } from "../services/agent_log_service";
import { executeTool } from "../utils/tool_executor";
import { getVenuePricingTool } from "../tools/venues";
import { getVendorPricingTool } from "../tools/vendors";
import { getPackagePricingTool } from "../tools/services";
import type { StateType, BudgetBreakdown, Recommendation, ProductionArtifact } from "../graph/state";

const ElectricalSpecSchema = z.object({
  voltageV: z.number(),
  powerType: z.enum(["active_watts", "active_kw", "apparent_va", "apparent_kva", "current_amperes"]),
  powerValue: z.number(),
  powerFactor: z.number().optional(),
  phase: z.enum(["single", "three_phase_balanced"]).optional(),
  label: z.string().optional(),
});

const RiggingSpecSchema = z.object({
  type: z.enum(["point_load", "uniform_load"]),
  positionM: z.number().optional(),
  startPositionM: z.number().optional(),
  endPositionM: z.number().optional(),
  massKg: z.number().optional(),
  massPerMeterKg: z.number().optional(),
  label: z.string().optional(),
});

const BudgetOutputSchema = z.object({
  selectedVenueId: z.string().nullable(),
  selectedVendorIds: z.array(z.string()),
  recommendations: z.array(z.object({
    type: z.enum(["venue", "vendor", "package"]),
    entityId: z.string(),
    name: z.string(),
    reason: z.string(),
    estimatedCost: z.number(),
  })),
  budgetBreakdown: z.object({
    totalEstimatedCost: z.number(),
    lineItems: z.array(z.object({
      category: z.string(),
      vendorId: z.string().optional(),
      venueId: z.string().optional(),
      description: z.string(),
      estimatedCost: z.number(),
      quantity: z.number().optional(),
      covers: z.number().optional(),
      electricalSpec: ElectricalSpecSchema.optional(),
      riggingSpec: RiggingSpecSchema.optional(),
    })),
    withinBudget: z.boolean(),
    overageAmount: z.number().optional(),
    notes: z.string(),
  }),
  budgetSufficient: z.boolean(),
  alternativeOption: z.string().optional(),
});

function enrichTechnicalSpecs(lineItems: any[]): any[] {
  return (lineItems ?? []).map((item: any) => {
    const updated = { ...item };
    const cat = String(item.category ?? "").toLowerCase();
    const desc = String(item.description ?? item.item ?? "").toLowerCase();
    const qty = typeof item.quantity === "number" && item.quantity > 0 ? item.quantity : 1;

    if (!updated.electricalSpec && /audio|sound|lighting|light|video|led|screen|av|stage\s*power|generator/i.test(`${cat} ${desc}`)) {
      if (desc.includes("led") || desc.includes("video wall") || cat.includes("video")) {
        updated.electricalSpec = {
          voltageV: 415,
          powerType: "active_kw",
          powerValue: Math.max(4, Math.min(24, qty * 3.5)),
          powerFactor: 0.9,
          phase: "three_phase_balanced",
          label: item.description || "LED Video Wall Feed",
        };
      } else if (cat.includes("audio") || desc.includes("pa") || desc.includes("speaker") || desc.includes("array")) {
        updated.electricalSpec = {
          voltageV: 230,
          powerType: "active_watts",
          powerValue: Math.max(1500, qty * 1800),
          powerFactor: 0.9,
          phase: "single",
          label: item.description || "Audio PA Amplifier Feed",
        };
      } else if (cat.includes("light") || desc.includes("moving") || desc.includes("wash") || desc.includes("par")) {
        updated.electricalSpec = {
          voltageV: 230,
          powerType: "active_watts",
          powerValue: Math.max(1200, qty * 450),
          powerFactor: 0.95,
          phase: "single",
          label: item.description || "Stage Lighting Feed",
        };
      }
    }

    if (!updated.riggingSpec && /rigging|truss|mandap|overhead/i.test(`${cat} ${desc}`)) {
      updated.riggingSpec = {
        type: "uniform_load",
        startPositionM: 1,
        endPositionM: 9,
        massPerMeterKg: desc.includes("led") ? 45 : 30,
        label: item.description || "Overhead Truss / Rigging Load",
      };
    }

    return updated;
  });
}

export async function budgetAgentNode(state: StateType): Promise<Partial<StateType>> {
  const startTime = Date.now();
  await logAgentAction(state.workflowId, "budget_agent", "start", "running");

  const tools = [getVenuePricingTool, getVendorPricingTool, getPackagePricingTool];
  const llm = getLLMProvider({ role: "budget", temperature: 0.1 });

  const isCustomSpace = state.eventRequirements?.spaceMode === "custom";
  const availableVenues = (state.candidateVenues ?? []).filter(
    v => (state.availableVenueIds ?? []).includes(v.venueId) && (!isCustomSpace || v.venueId !== "custom-client-space")
  );
  const availableVendors = (state.candidateVendors ?? []).filter(v => (state.availableVendorIds ?? []).includes(v.vendorId));
  const packages = state.resolvedPackageIds ?? [];

  const venueList = availableVenues.map(v => `${v.venueId}: ${v.name} (score:${v.score})`).join(", ");
  const vendorList = availableVendors.map(v => `${v.vendorId}: ${v.name} (${v.serviceCategory}, score:${v.score})`).join(", ");
  const customSpaceNote = isCustomSpace
    ? `\nCUSTOM SPACE MODE ACTIVE: Client is using their own space (${state.eventRequirements?.customSpace?.setting ?? "custom"}). Venue rental cost = INR 0 (venueRental = 0, selectedVenueId = "custom-client-space"). Do NOT call get_venue_pricing for custom-client-space. Include custom space context in budget notes and size AV/lighting/tenting items to the room.`
    : "";

  const systemPrompt = `You are the Eventalogy Budget Agent.

Your job is to retrieve pricing and recommend the optimal combination of venue + vendors within budget.

Event budget: ${state.eventRequirements.budgetStr ?? "not specified"}
Guest count: ${state.eventRequirements.guestCount ?? "unknown"}
Event type: ${state.eventRequirements.eventType ?? "unspecified"}${customSpaceNote}

Available venues (${availableVenues.length}): ${venueList || (isCustomSpace ? "none (client custom space, rental = 0)" : "none")}
Available vendors (${availableVendors.length}): ${vendorList || "none"}
Packages: ${packages.join(", ") || "none"}

Instructions:
1. ${isCustomSpace ? "Skip catalog venue pricing (client custom space rental is INR 0)" : "Use get_venue_pricing for each available venue"}
2. Use get_vendor_pricing for each available vendor
3. If packages exist, use get_package_pricing to evaluate them
4. Select the best combination: within budget, covers all required services, maximises quality
5. Build an itemised budget breakdown (include electricalSpec/riggingSpec on AV/lighting/rigging equipment line items when derivable)
6. If over budget, state by how much and suggest one specific reduction

CRITICAL: When you have finished gathering information and reasoning, you MUST call the "submit_budget_results" tool to output the final results. You MUST NOT respond with plain text.`;

  const messages: any[] = [
    new SystemMessage(systemPrompt),
    new HumanMessage(`Compute pricing and recommend the optimal vendor/venue combination.`),
  ];

  try {
    const maxIter = Math.max(8, availableVenues.length + availableVendors.length + 2);
    let iterations = 0;
    let finalExtraction: any = null;
    let fallbackText: string | null = null;

    const submitToolDef = {
      name: "submit_budget_results",
      description: "MUST be called to finalize your response. Call this when you have computed the budget breakdown and recommendations.",
      schema: BudgetOutputSchema,
    };

    const modelWithTools = llm.bindTools([...tools, submitToolDef]);

    while (iterations < maxIter) {
      const response = await modelWithTools.invoke(messages) as AIMessage;
      messages.push(response);
      
      if (response.content && typeof response.content === 'string') {
        fallbackText = response.content;
      }
      
      if (!response.tool_calls?.length) {
        try {
          const forcedModel = (llm as any).bindTools([submitToolDef], {
            tool_choice: { type: "function", function: { name: "submit_budget_results" } },
          });
          const forcedResponse = await forcedModel.invoke(messages) as AIMessage;
          const submitCall = forcedResponse.tool_calls?.find(tc => tc.name === "submit_budget_results");
          if (submitCall) {
            finalExtraction = submitCall.args;
            break;
          }
        } catch (_) {
          // Ignore forced tool_choice error and fall through to failure gate
        }
        break;
      }
      
      let extractionFound = false;
      
      for (const tc of response.tool_calls) {
        if (tc.name === "submit_budget_results") {
          finalExtraction = tc.args;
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

    if (!finalExtraction) {
      const errMsg = fallbackText
        ? `Budget agent failed to invoke submit_budget_results (text returned: ${fallbackText.slice(0, 120)})`
        : "Budget agent failed to output structured budget results.";
      await logAgentAction(state.workflowId, "budget_agent", "failed", "error", { error: errMsg });
      return {
        failedTasks: ["budget_agent"],
        lastError: errMsg,
        workflowStatus: "error",
        retryCount: (state.retryCount ?? 0) + 1,
        agentHistory: [{ agent: "budget_agent", stage: "budget", status: "error", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: errMsg }],
      };
    }

    const output = finalExtraction;
    const enrichedLineItems = enrichTechnicalSpecs(output.budgetBreakdown?.lineItems ?? []);
    if (isCustomSpace && !output.selectedVenueId) {
      output.selectedVenueId = "custom-client-space";
    }
    output.budgetBreakdown = {
      ...output.budgetBreakdown,
      lineItems: enrichedLineItems,
    };

    await logAgentAction(state.workflowId, "budget_agent", "complete", "success", { total: output.budgetBreakdown.totalEstimatedCost, withinBudget: output.budgetSufficient, durationMs: Date.now() - startTime });

    const eventTypeDisplay = state.eventRequirements?.eventType
      ? state.eventRequirements.eventType.charAt(0).toUpperCase() + state.eventRequirements.eventType.slice(1)
      : "Event";

    const bomArtifact: ProductionArtifact = {
      artifactId: `bom-${state.workflowId}-v1`,
      type: "equipment_bom",
      title: `${eventTypeDisplay} Equipment & Budget BOM`,
      summary: output.budgetBreakdown?.notes || `Itemized budget breakdown totaling INR ${(output.budgetBreakdown.totalEstimatedCost ?? 0).toLocaleString("en-IN")}.`,
      version: 1,
      format: "json",
      mimeType: "application/json",
      content: JSON.stringify(output.budgetBreakdown.lineItems ?? [], null, 2),
      status: output.budgetSufficient ? "draft" : "requires_review",
      requiresReview: true, // Retains review requirement until technical verification and human approval
      assumptions: [
        output.budgetBreakdown?.notes || "Preliminary price quotes based on matched vendor estimates and venue baseline.",
      ],
      sources: [
        {
          title: "Eventalogy Vendor Catalog & Venue Rates",
          sourceType: "catalog",
          notes: "Pricing aggregated from candidate vendor and venue catalog rates.",
        },
      ],
      metadata: {
        workflowId: state.workflowId,
        eventId: state.eventId ?? undefined,
        totalEstimatedCost: output.budgetBreakdown.totalEstimatedCost,
        withinBudget: output.budgetSufficient,
        budgetChecked: true,
        technicalValidationPassed: false, // Budget compliance does not imply engineering safety or electrical/rigging validation
        itemCount: output.budgetBreakdown.lineItems?.length ?? 0,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    return {
      selectedVenueId: output.selectedVenueId,
      selectedVendorIds: output.selectedVendorIds,
      recommendations: output.recommendations as Recommendation[],
      budgetBreakdown: output.budgetBreakdown as BudgetBreakdown,
      budgetSufficient: output.budgetSufficient,
      pricingResults: Object.fromEntries(output.recommendations.map(r => [r.entityId, r.estimatedCost])),
      currentAgent: "orchestrator_agent",
      currentStage: "budget",
      artifacts: [bomArtifact],
      agentHistory: [{ agent: "budget_agent", stage: "budget", status: "success", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: `Total: INR ${output.budgetBreakdown.totalEstimatedCost} | withinBudget: ${output.budgetSufficient}` }],
      completedTasks: ["budget_agent"],
    };
  } catch (err: any) {
    await logAgentAction(state.workflowId, "budget_agent", "failed", "error", { error: err.message });
    return {
      failedTasks: ["budget_agent"],
      lastError: `Budget agent error: ${err.message}`,
      workflowStatus: "error",
      retryCount: (state.retryCount ?? 0) + 1,
      agentHistory: [{ agent: "budget_agent", stage: "budget", status: "error", startedAt: new Date(startTime).toISOString(), notes: err.message }],
    };
  }
}
