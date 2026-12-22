import { z } from "zod";
import { SystemMessage, HumanMessage, AIMessage, ToolMessage } from "@langchain/core/messages";
import { getLLMProvider } from "../llm/provider";
import { logAgentAction } from "../services/agent_log_service";
import { executeTool } from "../utils/tool_executor";
import { getServicesByCategoryTool, getAllCategoriesTool, getPackagesTool } from "../tools/services";
import type { StateType, ResolvedService } from "../graph/state";

const ServiceOutputSchema = z.object({
  resolvedServices: z.array(z.object({
    serviceId: z.string(),
    name: z.string(),
    categoryId: z.string(),
    categoryName: z.string(),
    priority: z.enum(["required", "recommended", "optional"]),
    reasoning: z.string(),
  })),
  suggestedPackageIds: z.array(z.string()),
  resolutionSummary: z.string(),
});

export async function serviceAgentNode(state: StateType): Promise<Partial<StateType>> {
  const startTime = Date.now();
  await logAgentAction(state.workflowId, "service_agent", "start", "running");

  const tools = [getServicesByCategoryTool, getAllCategoriesTool, getPackagesTool];
  const llm = getLLMProvider({ role: "fast", temperature: 0.1 });

  const req = state.eventRequirements;
  const plan = state.eventPlan;

  const systemPrompt = `You are the Eventalogy Service Agent.

Your job is to resolve the services listed in the event plan into actual Firestore service IDs.

Event plan services: ${plan?.requiredServices?.join(", ") ?? "none specified"}

Your responsibilities:
1. Use get_all_categories to see what service categories exist in the system
2. For each relevant category, use get_services_by_category to get actual service records with IDs
3. Match each service in the plan to real Firestore service documents with IDs
4. Identify which services are required vs optional for this specific event
5. Check if any packages from get_packages could cover multiple services efficiently
6. Consider Indian event context for ${req.eventType ?? "general"} events

Event context: Type=${req.eventType}, Location=${req.location}, Guests=${req.guestCount}${req.spaceMode === "custom" && req.customSpace ? `, SpaceMode=custom (${req.customSpace.setting})` : ""}

Be precise with serviceIds as these will be used directly for booking.

CRITICAL: When you have finished gathering information and reasoning, you MUST call the "submit_service_results" tool to output the final resolved services. You MUST NOT respond with plain text.`;

  const knownServiceIds = new Set<string>();
  const knownPackageIds = new Set<string>();
  const knownCategoryIds = new Set<string>();
  let serviceToolDataSeen = false;

  const messages: any[] = [
    new SystemMessage(systemPrompt),
    new HumanMessage(`Resolve these services to Firestore IDs: ${plan?.requiredServices?.join(", ")}. Event: ${JSON.stringify(req)}`),
  ];

  try {
    let iterations = 0;
    let finalExtraction: any = null;
    let fallbackText: string | null = null;

    const submitToolDef = {
      name: "submit_service_results",
      description: "MUST be called to finalize your response. Call this when you have resolved the required services to Firestore IDs.",
      schema: ServiceOutputSchema,
    };

    const modelWithTools = llm.bindTools([...tools, submitToolDef]);

    while (iterations < 6) {
      const response = await modelWithTools.invoke(messages) as AIMessage;
      messages.push(response);
      
      if (response.content && typeof response.content === 'string') {
        fallbackText = response.content;
      }
      
      if (!response.tool_calls?.length) {
        try {
          const forcedModel = (llm as any).bindTools([submitToolDef], {
            tool_choice: { type: "function", function: { name: "submit_service_results" } },
          });
          const forcedResponse = await forcedModel.invoke(messages) as AIMessage;
          const submitCall = forcedResponse.tool_calls?.find(tc => tc.name === "submit_service_results");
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
        if (tc.name === "submit_service_results") {
          finalExtraction = tc.args;
          extractionFound = true;
          break;
        } else {
          const toolToRun = tools.find(t => t.name === tc.name);
          if (toolToRun) {
            const result = await executeTool([toolToRun] as any, tc);
            messages.push(new ToolMessage({ content: result, tool_call_id: tc.id! }));
            try {
              const parsedResult = JSON.parse(result);
              if (Array.isArray(parsedResult)) {
                serviceToolDataSeen = true;
                for (const item of parsedResult) {
                  if (!item || typeof item !== "object") continue;
                  if (typeof item.serviceId === "string") knownServiceIds.add(item.serviceId);
                  if (typeof item.packageId === "string") knownPackageIds.add(item.packageId);
                  if (typeof item.categoryId === "string") knownCategoryIds.add(item.categoryId);
                  if (Array.isArray(item.services)) {
                    for (const s of item.services) {
                      if (s && typeof s.serviceId === "string") knownServiceIds.add(s.serviceId);
                    }
                  }
                }
              } else if (parsedResult && typeof parsedResult === "object") {
                if (typeof parsedResult.serviceId === "string") {
                  serviceToolDataSeen = true;
                  knownServiceIds.add(parsedResult.serviceId);
                }
                if (typeof parsedResult.packageId === "string") {
                  serviceToolDataSeen = true;
                  knownPackageIds.add(parsedResult.packageId);
                }
                if (typeof parsedResult.categoryId === "string") {
                  serviceToolDataSeen = true;
                  knownCategoryIds.add(parsedResult.categoryId);
                }
              }
            } catch (_) {
              // Ignore non-JSON tool output
            }
          }
        }
      }
      
      if (extractionFound) break;
      iterations++;
    }

    if (!finalExtraction) {
      const errMsg = fallbackText
        ? `Service agent failed to invoke submit_service_results (text returned: ${fallbackText.slice(0, 120)})`
        : "Service agent failed to output structured service results.";
      await logAgentAction(state.workflowId, "service_agent", "failed", "error", { error: errMsg });
      return {
        failedTasks: ["service_agent"],
        lastError: errMsg,
        workflowStatus: "error",
        retryCount: (state.retryCount ?? 0) + 1,
        agentHistory: [{ agent: "service_agent", stage: "specialist_search", status: "error", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: errMsg }],
      };
    }

    const parsedServiceOutput = ServiceOutputSchema.safeParse(finalExtraction);
    if (!parsedServiceOutput.success) {
      const errMsg = `Service output validation failed: ${parsedServiceOutput.error.issues.map((i) => `${i.path.join(".") || "output"}: ${i.message}`).join("; ")}`;
      await logAgentAction(state.workflowId, "service_agent", "failed", "error", { error: errMsg });
      return {
        failedTasks: ["service_agent"],
        lastError: errMsg,
        workflowStatus: "error",
        retryCount: (state.retryCount ?? 0) + 1,
        agentHistory: [{ agent: "service_agent", stage: "specialist_search", status: "error", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: errMsg }],
      };
    }

    const output = parsedServiceOutput.data;
    const filteredServices = serviceToolDataSeen
      ? output.resolvedServices.filter((s) => knownServiceIds.has(s.serviceId))
      : output.resolvedServices;
    if (serviceToolDataSeen && output.resolvedServices.length > 0 && filteredServices.length === 0) {
      const errMsg = "Service agent returned service IDs that were not present in catalog tool results.";
      await logAgentAction(state.workflowId, "service_agent", "failed", "error", { error: errMsg });
      return {
        failedTasks: ["service_agent"],
        lastError: errMsg,
        workflowStatus: "error",
        retryCount: (state.retryCount ?? 0) + 1,
        agentHistory: [{ agent: "service_agent", stage: "specialist_search", status: "error", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: errMsg }],
      };
    }
    const suggestedPackageIds = serviceToolDataSeen
      ? output.suggestedPackageIds.filter((id: string) => knownPackageIds.has(id))
      : output.suggestedPackageIds;

    const resolved: ResolvedService[] = filteredServices.map((s: any) => ({
      serviceId: s.serviceId, name: s.name, categoryId: s.categoryId, categoryName: s.categoryName,
    }));

    await logAgentAction(state.workflowId, "service_agent", "complete", "success", { resolvedCount: resolved.length, durationMs: Date.now() - startTime });

    return {
      resolvedServiceIds: resolved,
      resolvedPackageIds: suggestedPackageIds,

      agentHistory: [{ agent: "service_agent", stage: "specialist_search", status: "success", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: `Resolved ${resolved.length} services. ${output.resolutionSummary}` }],
      completedTasks: ["service_agent"],
    };
  } catch (err: any) {
    await logAgentAction(state.workflowId, "service_agent", "failed", "error", { error: err.message });
    return {
      failedTasks: ["service_agent"],
      lastError: `Service agent error: ${err.message}`,
      workflowStatus: "error",
      retryCount: (state.retryCount ?? 0) + 1,
      agentHistory: [{ agent: "service_agent", stage: "specialist_search", status: "error", startedAt: new Date(startTime).toISOString(), notes: err.message }],
    };
  }
}
