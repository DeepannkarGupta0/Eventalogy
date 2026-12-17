import { z } from "zod";
import { SystemMessage, HumanMessage, AIMessage, ToolMessage } from "@langchain/core/messages";
import { getLLMProvider } from "../llm/provider";
import { logAgentAction } from "../services/agent_log_service";
import { executeTool } from "../utils/tool_executor";
import { checkVenueAvailabilityTool, checkVendorAvailabilityTool } from "../tools/availability";
import type { StateType, AvailabilityResult, VendorAvailabilityResult } from "../graph/state";

const AvailabilityOutputSchema = z.object({
  venueResults: z.array(z.object({
    venueId: z.string(),
    available: z.boolean(),
    conflictReason: z.string().optional(),
  })),
  vendorResults: z.array(z.object({
    vendorId: z.string(),
    serviceCategory: z.string(),
    available: z.boolean(),
    conflictReason: z.string().optional(),
  })),
  availableVenueIds: z.array(z.string()),
  availableVendorIds: z.array(z.string()),
  summary: z.string(),
  warningsOrIssues: z.array(z.string()),
});

export async function availabilityAgentNode(state: StateType): Promise<Partial<StateType>> {
  const startTime = Date.now();
  await logAgentAction(state.workflowId, "availability_agent", "start", "running");

  const tools = [checkVenueAvailabilityTool, checkVendorAvailabilityTool];
  const llm = getLLMProvider({ role: "fast", temperature: 0.0 });

  const dateStr = state.eventRequirements.dateStr ?? "unspecified";
  const isCustomSpace = state.eventRequirements?.spaceMode === "custom";
  const venues = isCustomSpace
    ? (state.candidateVenues ?? []).filter(v => v.venueId !== "custom-client-space")
    : (state.candidateVenues ?? []);
  const vendors = state.candidateVendors ?? [];

  const venueList = venues.map(v => `${v.venueId}: ${v.name}`).join(", ");
  const vendorList = vendors.map(v => `${v.vendorId}: ${v.name} (${v.serviceCategory})`).join(", ");

  const systemPrompt = `You are the Eventalogy Availability Agent.

Your job is to check whether shortlisted venues and vendors are available on the event date.

Event date: ${dateStr}

Candidate venues to check: ${venueList || (isCustomSpace ? "none (client custom space)" : "none")}
Candidate vendors to check: ${vendorList || "none"}

Instructions:
1. Check ALL candidate venues using check_venue_availability (if any)
2. Check ALL candidate vendors using check_vendor_availability (if any)
3. Report which are available and which have conflicts
4. If a candidate is unavailable, note the reason clearly

CRITICAL: When you have finished gathering information and reasoning, you MUST call the "submit_availability_results" tool to output the final results. You MUST NOT respond with plain text.`;

  const messages: any[] = [
    new SystemMessage(systemPrompt),
    new HumanMessage(`Check availability for all ${venues.length} venues and ${vendors.length} vendors on ${dateStr}.`),
  ];

  try {
    const maxIter = Math.max(10, venues.length + vendors.length + 2);
    let iterations = 0;
    let finalExtraction: any = null;
    let fallbackText: string | null = null;

    const submitToolDef = {
      name: "submit_availability_results",
      description: "MUST be called to finalize your response. Call this when you have checked all candidate venues and vendors.",
      schema: AvailabilityOutputSchema,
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
            tool_choice: { type: "function", function: { name: "submit_availability_results" } },
          });
          const forcedResponse = await forcedModel.invoke(messages) as AIMessage;
          const submitCall = forcedResponse.tool_calls?.find(tc => tc.name === "submit_availability_results");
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
        if (tc.name === "submit_availability_results") {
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
        ? `Availability agent failed to invoke submit_availability_results (text returned: ${fallbackText.slice(0, 120)})`
        : "Availability agent failed to output structured availability results.";
      await logAgentAction(state.workflowId, "availability_agent", "failed", "error", { error: errMsg });
      return {
        failedTasks: ["availability_agent"],
        lastError: errMsg,
        workflowStatus: "error",
        retryCount: (state.retryCount ?? 0) + 1,
        agentHistory: [{ agent: "availability_agent", stage: "availability", status: "error", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: errMsg }],
      };
    }

    const output = finalExtraction;
    const resolvedServices = state.resolvedServiceIds ?? [];
    const mappedVendorResults: VendorAvailabilityResult[] = (output.vendorResults ?? []).map((r: any) => {
      const matched = resolvedServices.find(
        (s) =>
          s.vendorId === r.vendorId ||
          s.categoryName?.toLowerCase() === String(r.serviceCategory ?? "").toLowerCase() ||
          s.name?.toLowerCase().includes(String(r.serviceCategory ?? "").toLowerCase())
      );
      return { ...r, serviceId: r.serviceId || matched?.serviceId || "" };
    });

    const availableVenueIds = isCustomSpace
      ? [...new Set([...(output.availableVenueIds ?? []), "custom-client-space"])]
      : (output.availableVenueIds ?? []);

    await logAgentAction(state.workflowId, "availability_agent", "complete", "success", { availableVenues: availableVenueIds.length, availableVendors: output.availableVendorIds.length, durationMs: Date.now() - startTime });

    return {
      availabilityResults: output.venueResults as AvailabilityResult[],
      vendorAvailabilityResults: mappedVendorResults,
      availableVenueIds,
      availableVendorIds: output.availableVendorIds,
      currentAgent: "orchestrator_agent",
      currentStage: "availability",
      agentHistory: [{ agent: "availability_agent", stage: "availability", status: "success", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: `${availableVenueIds.length} venues, ${output.availableVendorIds.length} vendors available. ${output.summary}` }],
      completedTasks: ["availability_agent"],
    };
  } catch (err: any) {
    await logAgentAction(state.workflowId, "availability_agent", "failed", "error", { error: err.message });
    return {
      failedTasks: ["availability_agent"],
      lastError: `Availability agent error: ${err.message}`,
      workflowStatus: "error",
      retryCount: (state.retryCount ?? 0) + 1,
      agentHistory: [{ agent: "availability_agent", stage: "availability", status: "error", startedAt: new Date(startTime).toISOString(), notes: err.message }],
    };
  }
}
