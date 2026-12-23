import { z } from "zod";
import { SystemMessage, HumanMessage, AIMessage, ToolMessage } from "@langchain/core/messages";
import { getLLMProvider } from "../llm/provider";
import { logAgentAction } from "../services/agent_log_service";
import { executeTool } from "../utils/tool_executor";
import { searchVenuesTool, getVenueDetailsTool } from "../tools/venues";
import { clampScore, dedupeByKey } from "../utils/agent_helpers";
import type { StateType, CandidateVenue } from "../graph/state";

const VenueOutputSchema = z.object({
  candidates: z.array(z.object({
    venueId: z.string(),
    name: z.string(),
    city: z.string(),
    capacity: z.number(),
    venueType: z.string(),
    basePrice: z.number().optional(),
    amenities: z.array(z.string()).optional(),
    score: z.number().min(0).max(10),
    reasoning: z.string(),
  })).describe("Shortlisted venues ranked by relevance. Maximum 5."),
  searchSummary: z.string(),
  noResultsReason: z.string().optional(),
});

export async function venueAgentNode(state: StateType): Promise<Partial<StateType>> {
  const startTime = Date.now();
  await logAgentAction(state.workflowId, "venue_agent", "start", "running");

  const req = state.eventRequirements;
  const plan = state.eventPlan;

  // Custom space mode: client is providing their own venue/room/property; skip catalog search
  if (req?.spaceMode === "custom") {
    const cs = req.customSpace;
    const settingLabel = cs?.setting ? `${cs.setting} space` : "custom space";
    const dimsLabel =
      cs?.lengthFt && cs?.widthFt
        ? `${cs.lengthFt}ft × ${cs.widthFt}ft${cs.ceilingHeightFt ? ` × ${cs.ceilingHeightFt}ft ceiling` : ""}`
        : "dimensions provided by client";
    const customSummary = `Client-provided ${settingLabel} (${dimsLabel}). Skipped Eventalogy catalog venue search.`;

    const customCandidate: CandidateVenue = {
      venueId: "custom-client-space",
      name: `Client Custom Space (${cs?.setting ?? "custom"})`,
      city: req.location ?? "Client Location",
      capacity: req.guestCount ?? 100,
      venueType: cs?.setting ?? "custom",
      basePrice: 0,
      amenities: cs?.notes ? [cs.notes] : ["Client-supplied private/custom space"],
      score: 10,
    };

    await logAgentAction(state.workflowId, "venue_agent", "complete", "success", {
      customSpace: true,
      candidateCount: 1,
      durationMs: Date.now() - startTime,
    });

    return {
      candidateVenues: [customCandidate],
      selectedVenueId: "custom-client-space",
      agentHistory: [
        {
          agent: "venue_agent",
          stage: "specialist_search",
          status: "success",
          startedAt: new Date(startTime).toISOString(),
          durationMs: Date.now() - startTime,
          notes: customSummary,
        },
      ],
      completedTasks: ["venue_agent"],
    };
  }

  const tools = [searchVenuesTool, getVenueDetailsTool];
  const llm = getLLMProvider({ role: "fast", temperature: 0.1 });

  const systemPrompt = `You are the Eventalogy Venue Agent.

Your job is to find suitable venues for an event by querying the Eventalogy venue database.

You must:
1. Use the search_venues tool to find venues matching the event requirements
2. If initial results are insufficient, search with broader criteria
3. Use get_venue_details to get full information on the most promising candidates
4. Reason over the results and shortlist the best 3-5 venues
5. Score each venue from 0-10 based on fit: capacity match, city match, amenities, type, price

CRITICAL: When you have finished gathering information and reasoning, you MUST call the "submit_venue_results" tool to output the final shortlist. You MUST NOT respond with plain text.

Venue selection criteria:
- Capacity must accommodate ${req.guestCount ?? "unknown"} guests (allow 20% buffer)
- City: ${req.location ?? "unspecified"}
- Venue type preferences: ${plan?.venueCharacteristics?.join(", ") ?? "none specified"}
- Budget constraint: ${req.budgetStr ?? "not specified"}
- Event type: ${req.eventType ?? "unspecified"}

Do not filter by arbitrary rules. Reason about what makes a venue suitable for this specific event.`;

  const knownVenueIds = new Set<string>();
  const knownVenueData = new Map<string, any>();
  let venueToolInvoked = false;
  const recordVenue = (item: any) => {
    if (!item || typeof item !== "object" || typeof item.venueId !== "string") return;
    const venueId = item.venueId.trim();
    if (!venueId) return;
    knownVenueIds.add(venueId);
    knownVenueData.set(venueId, { ...(knownVenueData.get(venueId) ?? {}), ...item });
  };

  const messages: any[] = [
    new SystemMessage(systemPrompt),
    new HumanMessage(`Find suitable venues for this event. Requirements: ${JSON.stringify(req)}, Plan: ${JSON.stringify(plan)}`),
  ];

  try {
    let iterations = 0;
    let finalExtraction: any = null;
    let fallbackText: string | null = null;

    const submitToolDef = {
      name: "submit_venue_results",
      description: "MUST be called to finalize your response. Call this when you have found suitable venues and are ready to submit the shortlist.",
      schema: VenueOutputSchema,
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
            tool_choice: { type: "function", function: { name: "submit_venue_results" } },
          });
          const forcedResponse = await forcedModel.invoke(messages) as AIMessage;
          const submitCall = forcedResponse.tool_calls?.find(tc => tc.name === "submit_venue_results");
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
        if (tc.name === "submit_venue_results") {
          finalExtraction = tc.args;
          extractionFound = true;
          break;
        } else {
          const toolToRun = tools.find(t => t.name === tc.name);
          if (toolToRun) {
            venueToolInvoked = true;
            const result = await executeTool([toolToRun] as any, tc);
            messages.push(new ToolMessage({ content: result, tool_call_id: tc.id! }));
            try {
              const parsedResult = JSON.parse(result);
              if (Array.isArray(parsedResult)) {
                for (const item of parsedResult) recordVenue(item);
              } else if (parsedResult && typeof parsedResult === "object") {
                if (typeof parsedResult.venueId === "string") {
                  recordVenue(parsedResult);
                } else if (Array.isArray(parsedResult.venues)) {
                  for (const item of parsedResult.venues) recordVenue(item);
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
        ? `Venue agent failed to invoke submit_venue_results (text returned: ${fallbackText.slice(0, 120)})`
        : "Venue agent failed to output structured venue results.";
      await logAgentAction(state.workflowId, "venue_agent", "failed", "error", { error: errMsg });
      return {
        failedTasks: ["venue_agent"],
        lastError: errMsg,
        workflowStatus: "error",
        retryCount: (state.retryCount ?? 0) + 1,
        agentHistory: [{ agent: "venue_agent", stage: "specialist_search", status: "error", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: errMsg }],
      };
    }

    const parsedVenueOutput = VenueOutputSchema.safeParse(finalExtraction);
    if (!parsedVenueOutput.success) {
      const errMsg = `Venue output validation failed: ${parsedVenueOutput.error.issues.map((i) => `${i.path.join(".") || "output"}: ${i.message}`).join("; ")}`;
      await logAgentAction(state.workflowId, "venue_agent", "failed", "error", { error: errMsg });
      return {
        failedTasks: ["venue_agent"],
        lastError: errMsg,
        workflowStatus: "error",
        retryCount: (state.retryCount ?? 0) + 1,
        agentHistory: [{ agent: "venue_agent", stage: "specialist_search", status: "error", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: errMsg }],
      };
    }

    const output = parsedVenueOutput.data;
    const filteredCandidates = venueToolInvoked
      ? output.candidates.filter((c) => knownVenueIds.has(c.venueId.trim()))
      : output.candidates;
    if (venueToolInvoked && output.candidates.length > 0 && filteredCandidates.length === 0) {
      const errMsg =
        "Venue agent returned candidate IDs that were not present in search_venues results (or the search returned no matching venues).";
      await logAgentAction(state.workflowId, "venue_agent", "failed", "error", { error: errMsg });
      return {
        failedTasks: ["venue_agent"],
        lastError: errMsg,
        workflowStatus: "error",
        retryCount: (state.retryCount ?? 0) + 1,
        agentHistory: [{ agent: "venue_agent", stage: "specialist_search", status: "error", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: errMsg }],
      };
    }

    const candidates: CandidateVenue[] = dedupeByKey(filteredCandidates, (c: any) => String(c.venueId).trim())
      .map((c: any) => {
        const authoritative = knownVenueData.get(String(c.venueId).trim()) ?? {};
        const capacity = Number(authoritative.capacity ?? c.capacity);
        const basePriceRaw = authoritative.basePrice ?? authoritative.priceFrom ?? c.basePrice;
        const basePrice = typeof basePriceRaw === "number" && Number.isFinite(basePriceRaw) && basePriceRaw >= 0
          ? basePriceRaw
          : undefined;
        const amenitiesRaw = authoritative.amenities ?? c.amenities;
        return {
          venueId: String(c.venueId).trim(),
          name: String(authoritative.name ?? authoritative.venueName ?? c.name ?? "").trim() || String(c.venueId),
          city: String(authoritative.city ?? c.city ?? "").trim(),
          capacity: Number.isFinite(capacity) && capacity > 0 ? Math.round(capacity) : 0,
          venueType: String(authoritative.venueType ?? authoritative.venueTypeId ?? c.venueType ?? "").trim(),
          ...(basePrice !== undefined ? { basePrice } : {}),
          ...(Array.isArray(amenitiesRaw) ? { amenities: amenitiesRaw.map((a: any) => String(a)) } : {}),
          score: clampScore(c.score),
        };
      })
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || a.name.localeCompare(b.name))
      .slice(0, 5);

    const toolWarnings = venueToolInvoked && candidates.length === 0 ? " Search returned no matching venues." : "";

    await logAgentAction(state.workflowId, "venue_agent", "complete", "success", { candidateCount: candidates.length, durationMs: Date.now() - startTime });

    return {
      candidateVenues: candidates,

      agentHistory: [{ agent: "venue_agent", stage: "specialist_search", status: "success", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: `Found ${candidates.length} candidates.${toolWarnings} ${output.searchSummary}` }],
      completedTasks: ["venue_agent"],
    };
  } catch (err: any) {
    await logAgentAction(state.workflowId, "venue_agent", "failed", "error", { error: err.message });
    return {
      failedTasks: ["venue_agent"],
      lastError: `Venue agent error: ${err.message}`,
      workflowStatus: "error",
      retryCount: (state.retryCount ?? 0) + 1,
      agentHistory: [{ agent: "venue_agent", stage: "specialist_search", status: "error", startedAt: new Date(startTime).toISOString(), notes: err.message }],
    };
  }
}
