import { z } from "zod";
import { SystemMessage, AIMessage, ToolMessage } from "@langchain/core/messages";
import { getLLMProvider } from "../llm/provider";
import { logAgentAction } from "../services/agent_log_service";
import { executeTool } from "../utils/tool_executor";
import { getEventTypesTool, getLocationsTool } from "../tools/services";
import {
  dedupeStrings,
  extractBudgetStringFromText,
  extractDateStringFromText,
  isPlausibleLocationName,
  parseDateToIso,
} from "../utils/agent_helpers";
import type { EventRequirements, StateType } from "../graph/state";

const CustomSpaceSchema = z.object({
  setting: z.enum(["indoor", "outdoor", "semi_covered"]).optional(),
  lengthFt: z.number().positive().optional(),
  widthFt: z.number().positive().optional(),
  ceilingHeightFt: z.number().positive().optional(),
  shape: z.enum(["rect", "l_shape"]).optional(),
  notchWidthFt: z.number().positive().optional(),
  notchDepthFt: z.number().positive().optional(),
  photoNames: z.array(z.string()).optional(),
  photoUrls: z.array(z.string()).optional(),
  notes: z.string().optional(),
});

const IntakeOutputSchema = z.object({
  extractedRequirements: z.object({
    eventType: z.string().optional(),
    eventTitle: z.string().optional(),
    guestCount: z.number().optional(),
    location: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    country: z.string().optional(),
    area: z.string().optional(),
    fullLocation: z.string().optional(),
    spaceMode: z.enum(["eventalogy_venue", "custom"]).optional(),
    customSpace: CustomSpaceSchema.optional(),
    dateStr: z.string().optional(),
    budgetStr: z.string().optional(),
    preferences: z.array(z.string()).optional(),
    constraints: z.array(z.string()).optional(),
  }),
  missingInformation: z.array(z.string()),
  nextQuestion: z.string().optional(),
  isComplete: z.boolean(),
  confidence: z.number().min(0).max(1),
});

function extractCustomSpaceHeuristics(
  text: string,
  existing?: any
): { spaceMode?: "eventalogy_venue" | "custom"; customSpace?: any } {
  const result: { spaceMode?: "eventalogy_venue" | "custom"; customSpace?: any } = {
    spaceMode: existing?.spaceMode,
    customSpace: existing?.customSpace ? { ...existing.customSpace } : undefined,
  };

  const lower = text.toLowerCase();
  const hasCustomSignal =
    /\b(own\s+(?:room|space|hall|lawn|garden|terrace|backyard|home|house|farmhouse|office|property)|private\s+(?:room|space|hall|lawn|garden|property|residence)|custom\s+space|my\s+(?:room|hall|lawn|terrace|garden|backyard|office))\b/i.test(
      text
    );

  // Dimension patterns like "60x40 ft", "60 ft by 40 ft", "length 60 ft width 40 ft"
  const dimMatch = text.match(
    /(\d+(?:\.\d+)?)\s*(?:ft|feet|')\s*(?:x|×|by)\s*(\d+(?:\.\d+)?)\s*(?:ft|feet|')?(?:\s*(?:x|×|by)\s*(\d+(?:\.\d+)?)\s*(?:ft|feet|')?)?/i
  );
  const lengthMatch = text.match(/length\s*(?:is|of|:)?\s*(\d+(?:\.\d+)?)\s*(?:ft|feet)/i);
  const widthMatch = text.match(/width\s*(?:is|of|:)?\s*(\d+(?:\.\d+)?)\s*(?:ft|feet)/i);
  const ceilingMatch = text.match(
    /(?:ceiling(?:\s*height)?|height)\s*(?:is|of|:)?\s*(\d+(?:\.\d+)?)\s*(?:ft|feet)/i
  );

  let setting: "indoor" | "outdoor" | "semi_covered" | undefined = result.customSpace?.setting;
  if (!setting) {
    if (/\bsemi[-\s]?covered\b|\btent\b|\bpandal\b|\bcanopy\b|\bcourtyard\b/i.test(lower)) {
      setting = "semi_covered";
    } else if (/\boutdoor\b|\bopen[-\s]?air\b|\blawn\b|\bgarden\b|\brooftop\b|\bterrace\b/i.test(lower)) {
      setting = "outdoor";
    } else if (/\bindoor\b|\bballroom\b|\bhall\b|\broom\b|\bconference\s+room\b/i.test(lower)) {
      setting = "indoor";
    }
  }

  if (hasCustomSignal || dimMatch || lengthMatch || widthMatch || ceilingMatch || result.spaceMode === "custom") {
    const cs: any = { ...(result.customSpace || {}) };
    if (!cs.setting) cs.setting = setting || "indoor";
    if (!cs.environment) cs.environment = cs.setting;
    if (!cs.lengthFt && dimMatch?.[1]) cs.lengthFt = parseFloat(dimMatch[1]);
    if (!cs.widthFt && dimMatch?.[2]) cs.widthFt = parseFloat(dimMatch[2]);
    if (!cs.ceilingHeightFt && dimMatch?.[3]) cs.ceilingHeightFt = parseFloat(dimMatch[3]);
    if (!cs.lengthFt && lengthMatch?.[1]) cs.lengthFt = parseFloat(lengthMatch[1]);
    if (!cs.widthFt && widthMatch?.[1]) cs.widthFt = parseFloat(widthMatch[1]);
    if (!cs.ceilingHeightFt && ceilingMatch?.[1]) cs.ceilingHeightFt = parseFloat(ceilingMatch[1]);
    if (!cs.shape && result.customSpace?.shape) cs.shape = result.customSpace.shape;
    if (!cs.notchWidthFt && result.customSpace?.notchWidthFt) cs.notchWidthFt = result.customSpace.notchWidthFt;
    if (!cs.notchDepthFt && result.customSpace?.notchDepthFt) cs.notchDepthFt = result.customSpace.notchDepthFt;

    if (hasCustomSignal || dimMatch || lengthMatch || widthMatch || ceilingMatch) {
      result.spaceMode = "custom";
    }
    if (cs.setting || cs.lengthFt || cs.widthFt || cs.ceilingHeightFt || cs.notes) {
      result.customSpace = cs;
    }
  }

  return result;
}

function mergeStringArrays(a?: string[], b?: string[]): string[] | undefined {
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const list of [a, b]) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (typeof item !== "string") continue;
      const trimmed = item.trim();
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        merged.push(trimmed);
      }
    }
  }
  return merged.length > 0 ? merged : undefined;
}

function mergeIntakeRequirements(
  existing: EventRequirements | undefined,
  extracted: Record<string, any> | undefined,
  rawInput: string
): EventRequirements {
  const base: EventRequirements = existing ? { ...existing } : {};
  const ext = extracted && typeof extracted === "object" ? extracted : {};

  const pickStr = (extVal: unknown, baseVal: unknown): string | undefined => {
    if (typeof extVal === "string" && extVal.trim()) return extVal.trim();
    if (typeof baseVal === "string" && baseVal.trim()) return baseVal.trim();
    return undefined;
  };

  let eventType = pickStr(ext.eventType, base.eventType);
  if (!eventType) {
    const typeMatch = rawInput.match(/\b(birthday(?:\s+party)?|wedding|anniversary|corporate|conference|reception|hackathon|gala)\b/i);
    if (typeMatch) eventType = typeMatch[1];
  }

  let guestCount =
    typeof ext.guestCount === "number" &&
    Number.isFinite(ext.guestCount) &&
    ext.guestCount > 0 &&
    ext.guestCount <= 100000
      ? Math.round(ext.guestCount)
      : base.guestCount;
  if (!guestCount) {
    const guestMatch = rawInput.match(
      /(\d[\d,]*)\s*(?:people|guests|pax|persons|attendees)\b/i
    );
    if (guestMatch) {
      const parsed = Number(guestMatch[1].replace(/,/g, ""));
      if (Number.isFinite(parsed) && parsed > 0 && parsed <= 100000) {
        guestCount = Math.round(parsed);
      }
    }
  }

  const city = pickStr(ext.city, base.city);
  const stateVal = pickStr(ext.state, base.state);
  const country = pickStr(ext.country, base.country);
  const area = pickStr(ext.area, base.area);
  let location = pickStr(ext.location, base.location) ?? city;

  if (!location) {
    const locMatch = rawInput.match(/\b(?:in|at)\s+([A-Za-z][A-Za-z\s-]{1,40}?)(?:,|\.|for|on|with|$)/i);
    if (locMatch && isPlausibleLocationName(locMatch[1])) {
      location = locMatch[1].trim();
    }
  }

  const rawFull = pickStr(ext.fullLocation, base.fullLocation);
  const fullLocationParts: string[] = [];
  for (const part of [area, location ?? city, stateVal, country]) {
    if (part && !fullLocationParts.includes(part)) fullLocationParts.push(part);
  }
  const fullLocation = rawFull ?? (fullLocationParts.length > 0 ? fullLocationParts.join(", ") : undefined);
  if (!location && fullLocation) location = fullLocation;

  const eventTitle = pickStr(ext.eventTitle, base.eventTitle);
  const csHeuristics = extractCustomSpaceHeuristics(rawInput, {
    spaceMode: ext.spaceMode ?? base.spaceMode,
    customSpace: ext.customSpace ?? base.customSpace,
  });
  const spaceMode = pickStr(ext.spaceMode, base.spaceMode) ?? csHeuristics.spaceMode;
  const customSpace = csHeuristics.customSpace ?? ext.customSpace ?? base.customSpace;
  const rawDate = pickStr(ext.dateStr, base.dateStr);
  const parsedRawDate = rawDate ? parseDateToIso(rawDate) : null;
  const dateStr =
    parsedRawDate ?? extractDateStringFromText(rawInput) ?? rawDate ?? undefined;
  const rawBudget = pickStr(ext.budgetStr, base.budgetStr);
  const budgetStr = rawBudget ?? extractBudgetStringFromText(rawInput);
  const preferences = dedupeStrings(
    [...(Array.isArray(base.preferences) ? base.preferences : []), ...(Array.isArray(ext.preferences) ? ext.preferences : [])],
    20
  );
  const constraints = dedupeStrings(
    [...(Array.isArray(base.constraints) ? base.constraints : []), ...(Array.isArray(ext.constraints) ? ext.constraints : [])],
    30
  );

  return {
    ...base,
    ...(eventType ? { eventType } : {}),
    ...(eventTitle ? { eventTitle } : {}),
    ...(guestCount !== undefined ? { guestCount } : {}),
    ...(location ? { location } : {}),
    ...(city ? { city } : {}),
    ...(stateVal ? { state: stateVal } : {}),
    ...(country ? { country } : {}),
    ...(area ? { area } : {}),
    ...(fullLocation ? { fullLocation } : {}),
    ...(spaceMode ? { spaceMode } : {}),
    ...(customSpace ? { customSpace } : {}),
    ...(dateStr ? { dateStr } : {}),
    ...(budgetStr ? { budgetStr } : {}),
    ...(preferences ? { preferences } : {}),
    ...(constraints ? { constraints } : {}),
  };
}

export async function eventIntakeAgentNode(state: StateType): Promise<Partial<StateType>> {
  const startTime = Date.now();
  await logAgentAction(state.workflowId, "event_intake_agent", "start", "running");

  const tools = [getEventTypesTool, getLocationsTool];
  const llm = getLLMProvider({ role: "chat", temperature: 0.1 });

    const systemPrompt = `You are Stud, Eventalogy's event planner: warm, clear and practical. You help the user turn a short brief into a structured event plan.

Ask for missing facts in this exact order, skipping anything already known:
1. Event type (accept any custom type)
2. Location: country, state and city or town
3. Date
4. Guest count
5. Total budget
6. Services they already know they need, and any must-have notes

Only after those basics are covered, ask optional details:
- If the user is planning in their own room, ask for length, width and ceiling height FIRST, then mention they can add 2-4 photos for a draft room estimate (never estimate measurements from photos alone).
- If they are using a listed venue, ask for the venue style or preferred area.

You have tools to inspect event types and supported catalog locations. Use them for suggestions. Never reject a custom type, city or state.

CRITICAL: When you have gathered information, or need to ask a follow-up question, you MUST call the "submit_intake_results" tool. You MUST NOT respond with plain text.

Information we eventually need:
- eventType (any custom value allowed)
- location / city / state / country (any custom value allowed)
- guestCount
- dateStr
- budgetStr
- preferences / services / constraints
- own room: set spaceMode = "custom" and extract customSpace with setting ("indoor" | "outdoor" | "semi_covered"), lengthFt, widthFt, ceilingHeightFt, optional shape ("rect" | "l_shape") with notchWidthFt/notchDepthFt, notes, and photo references

Rules:
1. Sound like a helpful human planner, not a salesperson. No hype, no invented facts or prices.
2. Ask only 1 or 2 clear questions per turn and follow the order above. Do not ask vague vision or vibe questions before the basics.
3. Accept custom event types, cities, states, services and space details without forcing catalog presets.
4. Set isComplete = true ONLY when you have eventType, location (or city/fullLocation), guestCount and dateStr.
5. Put your reply in the "nextQuestion" field of the tool call.
6. You MUST call submit_intake_results to communicate.
7. If the budget is clearly too low for the guest count (e.g. 150k for 1000 guests = 150 per guest), say so plainly and suggest raising the budget or reducing guests. If a guest count looks like a typo (e.g. 500,000), ask to confirm.

Current known requirements:
${JSON.stringify(state.eventRequirements, null, 2)}${ (state.eventRequirements)?.customSpace || (state.metadata)?.customSpace ? `\n\nCustom Space Metadata:\n${JSON.stringify((state.eventRequirements)?.customSpace ?? (state.metadata)?.customSpace, null, 2)}` : "" }`;

  const messages: any[] = [
    new SystemMessage(systemPrompt),
    ...state.conversationHistory,
  ];

  try {
    let iterations = 0;
    let finalExtraction: any = null;
    let fallbackText: string | null = null;
    
    // Create the model binding that includes the submit tool
    const modelWithTools = llm.bindTools([
      ...tools,
      {
        name: "submit_intake_results",
        description: "MUST be called to finalize your response. Call this when you have extracted requirements or need to ask the user a follow-up question.",
        schema: IntakeOutputSchema,
      }
    ]);

    while (iterations < 4) {
      const response = await modelWithTools.invoke(messages) as AIMessage;
      messages.push(response);
      
      // If the model somehow returns plain text instead of tool calls, save it as a fallback
      if (response.content && typeof response.content === 'string') {
        fallbackText = response.content;
      }
      
      if (!response.tool_calls?.length) {
        // If the model responded directly with conversational text instead of calling submit_intake_results,
        // force a structured submission so requirements and nextQuestion are captured
        try {
          const submitModel = (llm as any).bindTools([
            {
              name: "submit_intake_results",
              description: "MUST be called to finalize your response. Call this when you have extracted requirements or need to ask the user a follow-up question.",
              schema: IntakeOutputSchema,
            }
          ], { tool_choice: { type: "function", function: { name: "submit_intake_results" } } });
          const forcedResponse = await submitModel.invoke(messages) as AIMessage;
          if (forcedResponse.tool_calls?.length) {
            const submitCall = forcedResponse.tool_calls.find(tc => tc.name === "submit_intake_results");
            if (submitCall) {
              finalExtraction = submitCall.args;
              break;
            }
          }
        } catch (_) {
          // Ignore tool force errors and proceed to fallback
        }
        break; // Stop if the model refuses to call tools
      }
      
      let extractionFound = false;
      
      for (const tc of response.tool_calls) {
        if (tc.name === "submit_intake_results") {
          finalExtraction = tc.args;
          extractionFound = true;
          break; // Stop processing other tools if we got the final result
        } else if (tc.name === "get_event_types" || tc.name === "get_locations") {
          // Execute normal tools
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

    const rawInput = (state.conversationHistory || [])
      .map((m: any) => typeof m.content === "string" ? m.content : "")
      .join(" ") + " " + (state.userMessage || "");

    // If the model completely ignored the submit tool and just gave text, fallback gracefully
    if (!finalExtraction) {
      let parsedQuestion = fallbackText;
      if (fallbackText && fallbackText.trim().startsWith("{")) {
        try {
          const parsed = JSON.parse(fallbackText);
          if (parsed.nextQuestion) parsedQuestion = parsed.nextQuestion;
        } catch (e) {
          // ignore parse errors
        }
      }

      const mergedFallback = mergeIntakeRequirements(state.eventRequirements, undefined, rawInput);
      const hasAllRequired = Boolean(
        mergedFallback.eventType &&
          (mergedFallback.location || mergedFallback.fullLocation) &&
          mergedFallback.guestCount &&
          mergedFallback.dateStr
      );

      finalExtraction = {
        extractedRequirements: mergedFallback,
        missingInformation: hasAllRequired ? [] : ["Unknown (fallback)"],
        nextQuestion: parsedQuestion || "Could you provide more details?",
        isComplete: hasAllRequired,
        confidence: hasAllRequired ? 0.8 : 0,
      };
    }

    const parsedIntake = IntakeOutputSchema.safeParse(finalExtraction);
    if (!parsedIntake.success) {
      const errMsg = `Intake output validation failed: ${parsedIntake.error.issues.map((i) => `${i.path.join(".") || "output"}: ${i.message}`).join("; ")}`;
      await logAgentAction(state.workflowId, "event_intake_agent", "failed", "error", { error: errMsg });
      return {
        failedTasks: ["event_intake_agent"],
        lastError: errMsg,
        workflowStatus: "error",
        retryCount: (state.retryCount ?? 0) + 1,
        agentHistory: [{ agent: "event_intake_agent", stage: "intake", status: "error", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: errMsg }],
      };
    }
    finalExtraction = parsedIntake.data;

    // Sanitize merged requirements before exposing them to downstream agents.
    const mergedReqs: EventRequirements = mergeIntakeRequirements(
      state.eventRequirements,
      finalExtraction.extractedRequirements,
      rawInput
    );
    const cleanedReqs: EventRequirements = { ...mergedReqs };
    for (const key of [
      "eventType",
      "eventTitle",
      "location",
      "city",
      "state",
      "country",
      "area",
      "fullLocation",
      "budgetStr",
      "dateStr",
    ] as const) {
      const value = (cleanedReqs as any)[key];
      if (typeof value === "string") {
        const trimmed = value.trim();
        if (trimmed) (cleanedReqs as any)[key] = trimmed;
        else delete (cleanedReqs as any)[key];
      }
    }
    if (typeof cleanedReqs.guestCount === "number") {
      const g = cleanedReqs.guestCount;
      if (!Number.isFinite(g) || g <= 0 || g > 100000) {
        delete cleanedReqs.guestCount;
      } else {
        cleanedReqs.guestCount = Math.round(g);
      }
    }
    if (typeof cleanedReqs.dateStr === "string") {
      const iso = parseDateToIso(cleanedReqs.dateStr);
      if (iso) cleanedReqs.dateStr = iso;
    }
    if (Array.isArray(cleanedReqs.preferences)) {
      cleanedReqs.preferences = dedupeStrings(cleanedReqs.preferences, 20);
    }
    if (Array.isArray(cleanedReqs.constraints)) {
      cleanedReqs.constraints = dedupeStrings(cleanedReqs.constraints, 30);
    }
    finalExtraction.extractedRequirements = cleanedReqs;

    // Deterministic completeness guard: required fields must exist before intake can complete.
    const missing = dedupeStrings(finalExtraction.missingInformation ?? [], 20);
    const requiredFieldChecks: Array<{ ok: boolean; label: string }> = [
      { ok: Boolean(cleanedReqs.eventType), label: "Event type" },
      {
        ok: Boolean(cleanedReqs.location || cleanedReqs.fullLocation || cleanedReqs.city),
        label: "Location / city",
      },
      { ok: typeof cleanedReqs.guestCount === "number", label: "Guest count" },
      {
        ok: Boolean(cleanedReqs.dateStr && parseDateToIso(cleanedReqs.dateStr)),
        label: "Event date",
      },
    ];
    for (const check of requiredFieldChecks) {
      const alreadyReported = missing.some((m) => {
        const lower = m.toLowerCase();
        if (check.label === "Event type") return lower.includes("event type");
        if (check.label === "Location / city") return lower.includes("location") || lower.includes("city");
        if (check.label === "Guest count") return lower.includes("guest");
        return lower.includes("date");
      });
      if (!check.ok && !alreadyReported) {
        missing.push(check.label);
      }
    }
    const actuallyComplete = missing.length === 0;
    let nextQuestion = (finalExtraction.nextQuestion ?? "").trim();
    if (!actuallyComplete) {
      finalExtraction.isComplete = false;
      if (!nextQuestion || /complete|all set|everything (?:is|looks)/i.test(nextQuestion)) {
        const firstMissing = missing[0].toLowerCase();
        nextQuestion =
          firstMissing === "event date"
            ? "What date are you planning this event for?"
            : firstMissing === "guest count"
              ? "How many guests are you expecting?"
              : firstMissing === "event type"
                ? "What kind of event are you planning?"
                : "Which city or location should I plan around?";
      }
      finalExtraction.confidence = Math.min(Number(finalExtraction.confidence ?? 0), 0.5);
    } else {
      finalExtraction.isComplete = true;
      if (!Number.isFinite(Number(finalExtraction.confidence))) finalExtraction.confidence = 0.8;
    }
    finalExtraction.missingInformation = missing;
    finalExtraction.nextQuestion = nextQuestion || undefined;

    await logAgentAction(state.workflowId, "event_intake_agent", "complete", "success", { isComplete: finalExtraction.isComplete, confidence: finalExtraction.confidence, missingCount: missing.length, durationMs: Date.now() - startTime });

    return {
      eventRequirements: finalExtraction.extractedRequirements,
      missingInformation: finalExtraction.missingInformation,
      pendingQuestions: finalExtraction.nextQuestion ? [finalExtraction.nextQuestion] : [],
      conversationHistory: finalExtraction.nextQuestion ? [new AIMessage(finalExtraction.nextQuestion)] : [],
      intakeComplete: finalExtraction.isComplete,
      workflowStatus: finalExtraction.isComplete ? "active" : "pending_user",
      currentAgent: "orchestrator_agent",
      agentHistory: [{ agent: "event_intake_agent", stage: "intake", status: "success", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: finalExtraction.isComplete ? "Requirements complete" : `Missing: ${finalExtraction.missingInformation.join(", ")}` }],
      completedTasks: finalExtraction.isComplete ? ["event_intake_agent"] : [],
    };
  } catch (err: any) {
    await logAgentAction(state.workflowId, "event_intake_agent", "failed", "error", { error: err.message });
    return {
      failedTasks: ["event_intake_agent"],
      lastError: `Intake error: ${err.message}`,
      workflowStatus: "error",
      retryCount: (state.retryCount ?? 0) + 1,
      agentHistory: [{ agent: "event_intake_agent", stage: "intake", status: "error", startedAt: new Date(startTime).toISOString(), notes: err.message }],
    };
  }
}
