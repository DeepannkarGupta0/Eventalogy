import { z } from "zod";
import { SystemMessage, HumanMessage, AIMessage, ToolMessage } from "@langchain/core/messages";
import { getLLMProvider } from "../llm/provider";
import { logAgentAction } from "../services/agent_log_service";
import { executeTool } from "../utils/tool_executor";
import { searchVendorsByServiceTool, getVendorDetailsTool } from "../tools/vendors";
import { clampScore, dedupeByKey, dedupeStrings } from "../utils/agent_helpers";
import type { StateType, CandidateVendor } from "../graph/state";

const VendorOutputSchema = z.object({
  candidates: z.array(z.object({
    vendorId: z.string(),
    name: z.string(),
    serviceCategory: z.string(),
    city: z.string(),
    rating: z.number().optional(),
    priceRange: z.string().optional(),
    score: z.number().min(0).max(10),
    reasoning: z.string(),
  })).describe("Shortlisted vendors. Maximum 3 per service category."),
  coveredServices: z.array(z.string()),
  uncoveredServices: z.array(z.string()),
  searchSummary: z.string(),
});

export async function vendorAgentNode(state: StateType): Promise<Partial<StateType>> {
  const startTime = Date.now();
  await logAgentAction(state.workflowId, "vendor_agent", "start", "running");

  const tools = [searchVendorsByServiceTool, getVendorDetailsTool];
  const llm = getLLMProvider({ role: "fast", temperature: 0.1 });

  const req = state.eventRequirements;
  const requiredServices = state.eventPlan?.requiredServices ?? [];

  const systemPrompt = `You are the Eventalogy Vendor Agent.

Your job is to find suitable vendors for each service required by the event plan.

Required services: ${requiredServices.join(", ")}
Event location: ${req.location ?? "unspecified"}
Event type: ${req.eventType ?? "unspecified"}
Guest count: ${req.guestCount ?? "unknown"}
Budget: ${req.budgetStr ?? "not specified"}${req.spaceMode === "custom" && req.customSpace ? `\nCustom Space Setting: ${req.customSpace.setting} (${req.customSpace.lengthFt ?? "?"}ft x ${req.customSpace.widthFt ?? "?"}ft)` : ""}

Instructions:
1. For EACH required service, use search_vendors_by_service to find vendors
2. If a service search returns no results, try a related search term
3. For top 2-3 candidates per service, use get_vendor_details for full information
4. Score each vendor 0-10 based on: rating, price fit, city match, and service relevance
5. You may find multiple vendors per service category for comparison in the budget phase

CRITICAL: When you have finished gathering information and reasoning, you MUST call the "submit_vendor_results" tool to output the final shortlist. You MUST NOT respond with plain text.`;

  const knownVendorIds = new Set<string>();
  const knownVendorData = new Map<string, any>();
  let vendorToolInvoked = false;
  const recordVendor = (item: any) => {
    if (!item || typeof item !== "object" || typeof item.vendorId !== "string") return;
    const vendorId = item.vendorId.trim();
    if (!vendorId) return;
    knownVendorIds.add(vendorId);
    knownVendorData.set(vendorId, { ...(knownVendorData.get(vendorId) ?? {}), ...item });
  };

  const messages: any[] = [
    new SystemMessage(systemPrompt),
    new HumanMessage(`Find vendors for these services: ${requiredServices.join(", ")}. Event: ${JSON.stringify(req)}`),
  ];

  try {
    let iterations = 0;
    let finalExtraction: any = null;
    let fallbackText: string | null = null;

    const submitToolDef = {
      name: "submit_vendor_results",
      description: "MUST be called to finalize your response. Call this when you have found suitable vendors and are ready to submit the shortlist.",
      schema: VendorOutputSchema,
    };

    const modelWithTools = llm.bindTools([...tools, submitToolDef]);

    while (iterations < 10) {
      const response = await modelWithTools.invoke(messages) as AIMessage;
      messages.push(response);
      
      if (response.content && typeof response.content === 'string') {
        fallbackText = response.content;
      }
      
      if (!response.tool_calls?.length) {
        try {
          const forcedModel = (llm as any).bindTools([submitToolDef], {
            tool_choice: { type: "function", function: { name: "submit_vendor_results" } },
          });
          const forcedResponse = await forcedModel.invoke(messages) as AIMessage;
          const submitCall = forcedResponse.tool_calls?.find(tc => tc.name === "submit_vendor_results");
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
        if (tc.name === "submit_vendor_results") {
          finalExtraction = tc.args;
          extractionFound = true;
          break;
        } else {
          const toolToRun = tools.find(t => t.name === tc.name);
          if (toolToRun) {
            vendorToolInvoked = true;
            const result = await executeTool([toolToRun] as any, tc);
            messages.push(new ToolMessage({ content: result, tool_call_id: tc.id! }));
            try {
              const parsedResult = JSON.parse(result);
              if (Array.isArray(parsedResult)) {
                for (const item of parsedResult) recordVendor(item);
              } else if (parsedResult && typeof parsedResult === "object") {
                if (typeof parsedResult.vendorId === "string") {
                  recordVendor({ serviceCategory: (tc.args as any)?.serviceCategory, ...parsedResult });
                } else if (Array.isArray(parsedResult.vendors)) {
                  for (const item of parsedResult.vendors) recordVendor(item);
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
        ? `Vendor agent failed to invoke submit_vendor_results (text returned: ${fallbackText.slice(0, 120)})`
        : "Vendor agent failed to output structured vendor results.";
      await logAgentAction(state.workflowId, "vendor_agent", "failed", "error", { error: errMsg });
      return {
        failedTasks: ["vendor_agent"],
        lastError: errMsg,
        workflowStatus: "error",
        retryCount: (state.retryCount ?? 0) + 1,
        agentHistory: [{ agent: "vendor_agent", stage: "specialist_search", status: "error", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: errMsg }],
      };
    }

    const parsedVendorOutput = VendorOutputSchema.safeParse(finalExtraction);
    if (!parsedVendorOutput.success) {
      const errMsg = `Vendor output validation failed: ${parsedVendorOutput.error.issues.map((i) => `${i.path.join(".") || "output"}: ${i.message}`).join("; ")}`;
      await logAgentAction(state.workflowId, "vendor_agent", "failed", "error", { error: errMsg });
      return {
        failedTasks: ["vendor_agent"],
        lastError: errMsg,
        workflowStatus: "error",
        retryCount: (state.retryCount ?? 0) + 1,
        agentHistory: [{ agent: "vendor_agent", stage: "specialist_search", status: "error", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: errMsg }],
      };
    }

    const output = parsedVendorOutput.data;
    const filteredCandidates = vendorToolInvoked
      ? output.candidates.filter((c) => knownVendorIds.has(c.vendorId.trim()))
      : output.candidates;
    if (vendorToolInvoked && output.candidates.length > 0 && filteredCandidates.length === 0) {
      const errMsg =
        "Vendor agent returned candidate IDs that were not present in vendor search results (or the search returned no matching vendors).";
      await logAgentAction(state.workflowId, "vendor_agent", "failed", "error", { error: errMsg });
      return {
        failedTasks: ["vendor_agent"],
        lastError: errMsg,
        workflowStatus: "error",
        retryCount: (state.retryCount ?? 0) + 1,
        agentHistory: [{ agent: "vendor_agent", stage: "specialist_search", status: "error", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: errMsg }],
      };
    }

    const allEnriched: CandidateVendor[] = dedupeByKey(filteredCandidates, (c: any) => String(c.vendorId).trim())
      .map((c: any) => {
        const d = knownVendorData.get(String(c.vendorId).trim()) ?? {};
        const ratingRaw = d.rating ?? c.rating;
        const rating =
          typeof ratingRaw === "number" && Number.isFinite(ratingRaw) && ratingRaw >= 0
            ? Math.round(ratingRaw * 100) / 100
            : undefined;
        const priceRangeRaw = d.priceRange ?? c.priceRange;
        const derivedPriceRange =
          priceRangeRaw ??
          (typeof d.baseDayRatePaise === "number" && d.baseDayRatePaise > 0
            ? `From INR ${Math.round(d.baseDayRatePaise / 100)}/day`
            : undefined);
        return {
          vendorId: String(c.vendorId).trim(),
          name: String(d.businessName ?? d.name ?? c.name ?? "").trim() || String(c.vendorId),
          serviceCategory: String(d.serviceCategory ?? c.serviceCategory ?? "General").trim() || "General",
          city: String(d.city ?? d.locationId ?? c.city ?? "").trim(),
          ...(rating !== undefined ? { rating } : {}),
          ...(derivedPriceRange ? { priceRange: String(derivedPriceRange) } : {}),
          score: clampScore(c.score),
        };
      })
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || a.name.localeCompare(b.name));

    // Enforce the contract limit: maximum 3 vendors per service category.
    const perCategoryCount = new Map<string, number>();
    const capped: CandidateVendor[] = [];
    for (const candidate of allEnriched) {
      const key = candidate.serviceCategory.toLowerCase();
      const count = perCategoryCount.get(key) ?? 0;
      if (count >= 3) continue;
      perCategoryCount.set(key, count + 1);
      capped.push(candidate);
    }
    const candidates = capped;

    const coveredServices = dedupeStrings(
      candidates.map((c) => c.serviceCategory),
      30
    );
    const uncoveredServices = dedupeStrings(
      requiredServices.filter(
        (service) =>
          !candidates.some((c) => {
            const a = c.serviceCategory.toLowerCase();
            const b = String(service).toLowerCase();
            return a === b || a.includes(b) || b.includes(a);
          })
      ),
      30
    );
    const toolWarnings = vendorToolInvoked && candidates.length === 0 ? " Search returned no matching vendors." : "";

    await logAgentAction(state.workflowId, "vendor_agent", "complete", "success", { candidateCount: candidates.length, durationMs: Date.now() - startTime });

    return {
      candidateVendors: candidates,

      agentHistory: [{ agent: "vendor_agent", stage: "specialist_search", status: "success", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: `Found ${candidates.length} vendors across ${coveredServices.length} services.${toolWarnings} Uncovered: ${uncoveredServices.join(", ") || "none"}` }],
      completedTasks: ["vendor_agent"],
    };
  } catch (err: any) {
    await logAgentAction(state.workflowId, "vendor_agent", "failed", "error", { error: err.message });
    return {
      failedTasks: ["vendor_agent"],
      lastError: `Vendor agent error: ${err.message}`,
      workflowStatus: "error",
      retryCount: (state.retryCount ?? 0) + 1,
      agentHistory: [{ agent: "vendor_agent", stage: "specialist_search", status: "error", startedAt: new Date(startTime).toISOString(), notes: err.message }],
    };
  }
}
