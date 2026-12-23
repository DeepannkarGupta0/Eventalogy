import { z } from "zod";
import { SystemMessage, HumanMessage, AIMessage, ToolMessage } from "@langchain/core/messages";
import { getLLMProvider } from "../llm/provider";
import { logAgentAction } from "../services/agent_log_service";
import { executeTool } from "../utils/tool_executor";
import { createNotificationTool } from "../tools/bookings";
import type { StateType } from "../graph/state";

const CommOutputSchema = z.object({
  createdNotificationIds: z.array(z.string()),
  summary: z.string(),
});

export async function communicationAgentNode(state: StateType): Promise<Partial<StateType>> {
  const startTime = Date.now();
  await logAgentAction(state.workflowId, "communication_agent", "start", "running");

  const tools = [createNotificationTool];
  const llm = getLLMProvider({ role: "chat", temperature: 0.3 });

  const venueName = (state.candidateVenues ?? []).find(v => v.venueId === state.selectedVenueId)?.name ?? "Selected venue";

  const systemPrompt = `You are the Eventalogy Communication Agent.

Bookings have been created. Your job is to generate and save in-app notifications.
You do NOT send external emails or SMS - you create notification records in Firestore.

Created records:
- Enquiry IDs: ${JSON.stringify(state.createdEnquiryIds)}
- Booking IDs: ${JSON.stringify(state.createdBookingIds)}

Customer userId: ${state.userId}
Event: ${state.eventRequirements.eventType ?? "Event"} on ${state.eventRequirements.dateStr ?? "TBD"}
Venue: ${venueName}

Notifications to create:
1. Booking confirmation for customer (userId: ${state.userId}), type: booking_confirmed
2. For each vendor in ${JSON.stringify(state.selectedVendorIds ?? [])}, type: vendor_booking_received

Write clear, professional notification messages. Include relevant IDs in metadata.

CRITICAL: When you have finished gathering information and reasoning, you MUST call the "submit_communication_results" tool to output the final results. You MUST NOT respond with plain text.`;

  const messages: any[] = [
    new SystemMessage(systemPrompt),
    new HumanMessage(`Create notifications for all bookings. Customer: ${state.userId}. Vendors: ${state.selectedVendorIds?.join(", ")}`),
  ];

  try {
    const maxIter = Math.max(6, (state.selectedVendorIds?.length ?? 0) + 3);
    let iterations = 0;
    let finalExtraction: any = null;
    let fallbackText: string | null = null;
    const tracked = {
      notificationIds: [] as string[],
      notifiedUserIds: new Set<string>(),
      toolErrors: [] as string[],
    };
    const customerRecipient = String(state.userId ?? "").trim();
    const expectedVendorRecipients = [...new Set((state.selectedVendorIds ?? []).map((id) => String(id).trim()).filter(Boolean))];
    const expectedRecipients = [...new Set([customerRecipient, ...expectedVendorRecipients].filter(Boolean))];

    const submitToolDef = {
      name: "submit_communication_results",
      description: "MUST be called to finalize your response. Call this when you have finished creating all notifications.",
      schema: CommOutputSchema,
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
            tool_choice: { type: "function", function: { name: "submit_communication_results" } },
          });
          const forcedResponse = await forcedModel.invoke(messages) as AIMessage;
          const submitCall = forcedResponse.tool_calls?.find(tc => tc.name === "submit_communication_results");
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
        if (tc.name === "submit_communication_results") {
          finalExtraction = tc.args;
          extractionFound = true;
          break;
        } else {
          const toolToRun = tools.find(t => t.name === tc.name);
          if (toolToRun) {
            const result = await executeTool([toolToRun] as any, tc);
            messages.push(new ToolMessage({ content: result, tool_call_id: tc.id! }));
            try {
              const parsed = JSON.parse(result);
              if (parsed?.error || parsed?.success === false) {
                tracked.toolErrors.push(`${tc.name}: ${parsed.error ?? "tool reported failure"}`);
              } else if (tc.name === "create_notification" && parsed?.success === true) {
                if (typeof parsed.notificationId === "string") {
                  tracked.notificationIds.push(parsed.notificationId);
                }
                const recipient = String((tc.args as any)?.userId ?? "").trim();
                if (recipient) tracked.notifiedUserIds.add(recipient);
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
        ? `Communication agent failed to invoke submit_communication_results (text returned: ${fallbackText.slice(0, 120)})`
        : "Communication agent failed to output structured communication results.";
      await logAgentAction(state.workflowId, "communication_agent", "failed", "error", { error: errMsg });
      return {
        failedTasks: ["communication_agent"],
        currentStage: "communication",
        workflowStatus: "error",
        retryCount: (state.retryCount ?? 0) + 1,
        lastError: errMsg,
        agentHistory: [{ agent: "communication_agent", stage: "communication", status: "error", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: errMsg }],
      };
    }

    const parsedComm = CommOutputSchema.safeParse(finalExtraction);
    if (!parsedComm.success) {
      const errMsg = `Communication output validation failed: ${parsedComm.error.issues.map((i) => `${i.path.join(".") || "output"}: ${i.message}`).join("; ")}`;
      await logAgentAction(state.workflowId, "communication_agent", "failed", "error", { error: errMsg });
      return {
        failedTasks: ["communication_agent"],
        currentStage: "communication",
        workflowStatus: "error",
        retryCount: (state.retryCount ?? 0) + 1,
        lastError: errMsg,
        agentHistory: [{ agent: "communication_agent", stage: "communication", status: "error", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: errMsg }],
      };
    }
    const output = parsedComm.data;

    const validationErrors: string[] = [...tracked.toolErrors];
    const uniqueCreatedIds = [...new Set(tracked.notificationIds)];
    const claimedIds = [...new Set((output.createdNotificationIds ?? []).map((id) => String(id).trim()).filter(Boolean))];
    const fabricatedIds = claimedIds.filter((id) => !uniqueCreatedIds.includes(id));
    if (fabricatedIds.length > 0) {
      validationErrors.push(`LLM claimed notification IDs not created by tools: ${fabricatedIds.join(", ")}.`);
    }
    if (expectedRecipients.length > 0) {
      const missingRecipients = expectedRecipients.filter((id) => !tracked.notifiedUserIds.has(id));
      if (missingRecipients.length > 0) {
        validationErrors.push(`Missing notification(s) for recipient(s): ${missingRecipients.join(", ")}.`);
      }
    }
    if (uniqueCreatedIds.length === 0) {
      validationErrors.push("No create_notification tool call succeeded.");
    }
    if (validationErrors.length > 0) {
      const errMsg = `Communication verification failed: ${validationErrors.join(" ")}`;
      await logAgentAction(state.workflowId, "communication_agent", "validation_failed", "error", { error: errMsg, validationErrors });
      return {
        failedTasks: ["communication_agent"],
        currentStage: "communication",
        workflowStatus: "error",
        retryCount: (state.retryCount ?? 0) + 1,
        lastError: errMsg,
        agentHistory: [{ agent: "communication_agent", stage: "communication", status: "error", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: errMsg }],
      };
    }

    await logAgentAction(state.workflowId, "communication_agent", "complete", "success", { notificationCount: uniqueCreatedIds.length, durationMs: Date.now() - startTime });

    return {
      currentAgent: "__end__",
      currentStage: "completed",
      workflowStatus: "completed",
      agentHistory: [{ agent: "communication_agent", stage: "communication", status: "success", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: `Created ${uniqueCreatedIds.length} notifications. ${output.summary}` }],
      completedTasks: ["communication_agent"],
    };
  } catch (err: any) {
    await logAgentAction(state.workflowId, "communication_agent", "failed", "error", { error: err.message });
    return {
      failedTasks: ["communication_agent"],
      currentStage: "communication",
      workflowStatus: "error", // Changed from "completed" to "error" to properly flag failure
      retryCount: (state.retryCount ?? 0) + 1,
      lastError: `Communication agent error: ${err.message}`,
      agentHistory: [{ agent: "communication_agent", stage: "communication", status: "error", startedAt: new Date(startTime).toISOString(), notes: err.message }],
    };
  }
}
