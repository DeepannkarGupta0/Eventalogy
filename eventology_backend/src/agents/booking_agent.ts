import { z } from "zod";
import { SystemMessage, HumanMessage, AIMessage, ToolMessage } from "@langchain/core/messages";
import { getLLMProvider } from "../llm/provider";
import { logAgentAction } from "../services/agent_log_service";
import { createAgentTask, updateAgentTaskStatus } from "../services/agent_task_service";
import { executeTool } from "../utils/tool_executor";
import { createEventTool, createEnquiryTool, createBookingTool, createAllocationTool } from "../tools/bookings";
import type { StateType } from "../graph/state";

const BookingOutputSchema = z.object({
  createdEventId: z.string().optional(),
  createdEnquiryIds: z.array(z.string()),
  createdBookingIds: z.array(z.string()),
  createdAllocationIds: z.array(z.string()),
  summary: z.string(),
  skippedItems: z.array(z.string()),
});

/**
 * Safely computes an ISO end-time timestamp (+8h) from an arbitrary date string,
 * falling back cleanly when `dateStr` is non-ISO or unparseable instead of throwing RangeError.
 */
export function computeSafeEndTimeIso(dateStr?: string, durationHours = 8): string {
  const durationMs = durationHours * 60 * 60 * 1000;
  const trimmed = typeof dateStr === "string" ? dateStr.trim() : "";

  if (trimmed) {
    const direct = new Date(trimmed);
    if (!Number.isNaN(direct.getTime())) {
      return new Date(direct.getTime() + durationMs).toISOString();
    }

    // Handle common DD/MM/YYYY or DD-MM-YYYY formats
    const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (dmyMatch) {
      const day = Number(dmyMatch[1]);
      const month = Number(dmyMatch[2]);
      const year = Number(dmyMatch[3]);
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        const parsedDmy = new Date(Date.UTC(year, month - 1, day));
        if (!Number.isNaN(parsedDmy.getTime())) {
          return new Date(parsedDmy.getTime() + durationMs).toISOString();
        }
      }
    }
  }

  return new Date(Date.now() + durationMs).toISOString();
}

export async function bookingAgentNode(state: StateType): Promise<Partial<StateType>> {
  const startTime = Date.now();

  // ── HARD GATE: verify approval ─────────────────────────────────────────────
  // Bookings CANNOT be created without explicit user approval.
  if (state.approvalStatus !== "approved") {
    await logAgentAction(state.workflowId, "booking_agent", "blocked_no_approval", "error", { approvalStatus: state.approvalStatus });
    return {
      workflowStatus: "error",
      lastError: "Booking agent blocked: approvalStatus is not 'approved'. Bookings cannot be created without explicit user approval.",
      agentHistory: [{ agent: "booking_agent", stage: "booking", status: "error", startedAt: new Date(startTime).toISOString(), notes: "Blocked - approval not granted" }],
    };
  }

  // Idempotency: skip if bookings already created (retry protection)
  if ((state.createdBookingIds ?? []).length > 0) {
    await logAgentAction(state.workflowId, "booking_agent", "idempotency_skip", "success", { existingBookings: state.createdBookingIds });
    return { currentAgent: "orchestrator_agent", currentStage: "communication", completedTasks: ["booking_agent"] };
  }

  await logAgentAction(state.workflowId, "booking_agent", "start", "running");
  const taskId = await createAgentTask(state.workflowId, "booking_agent", "running", { approvedBy: state.userId }, false);

  const tools = [createEventTool, createEnquiryTool, createBookingTool, createAllocationTool];
  const llm = getLLMProvider({ temperature: 0.0 });

  const approval = state.pendingApprovals?.[0];
  const dateStr = state.eventRequirements?.dateStr?.trim() || new Date().toISOString().split("T")[0];
  const endTimeStr = computeSafeEndTimeIso(dateStr);
  
  const title = state.eventRequirements.eventType ? `${state.eventRequirements.eventType} Event` : "My Event";
  const guestCount = state.eventRequirements.guestCount ?? 50;
  const budget = state.budgetBreakdown?.totalEstimatedCost ?? 0;

  const systemPrompt = `You are the Eventalogy Booking Agent.

User approval has been confirmed. Your job is to create event and booking records in Firestore.

APPROVAL VERIFIED:
- Approved venue: ${approval?.recommendedVenueId ?? "none"}
- Approved vendors: ${(approval?.recommendedVendors ?? []).map((v: any) => `${v.vendorId} (${v.serviceCategory})`).join(", ")}
- Event date: ${dateStr}
- Customer userId: ${state.userId}
- Pending Event ID: ${state.eventId ?? "none"}

Steps to execute:
1. FIRST, call create_event to create the event in Firestore (unless an eventId already exists and is not "none"). This returns the REAL eventId.
2. For each approved vendor+service: first use create_enquiry (with the REAL eventId), then create_booking (with the REAL eventId)
3. If a venue is selected, use create_allocation to link it to the REAL eventId
4. For each vendor, use create_allocation to link them to the REAL eventId
5. Record all created IDs carefully

Rules:
- Use userId ${state.userId} as customerId
- Use the eventId returned by create_event for all subsequent records
- assignedBy for allocations: ${state.workflowId}
- Do NOT create duplicate records
- Skip items where required data is missing rather than creating invalid records

CRITICAL: When you have finished gathering information and reasoning, you MUST call the "submit_booking_results" tool to output the final results. You MUST NOT respond with plain text.`;

  const messages: any[] = [
    new SystemMessage(systemPrompt),
    new HumanMessage(`Create event and bookings for: Title=${title}, Guests=${guestCount}, Budget=${budget}, Venue=${approval?.recommendedVenueId}, Vendors=${JSON.stringify(approval?.recommendedVendors)}, Date=${dateStr}`),
  ];

  try {
    const maxIter = Math.max(12, (approval?.recommendedVendors?.length ?? 0) * 3 + 4);
    let iterations = 0;
    let finalExtraction: any = null;
    let fallbackText: string | null = null;

    const approvedVendorIds = new Set(
      (approval?.recommendedVendors ?? [])
        .map((v: any) => String(v.vendorId ?? "").trim())
        .filter(Boolean)
    );
    const approvedVenueId = String(approval?.recommendedVenueId ?? "").trim();
    const existingEventId = String(state.eventId ?? "").trim();

    // Deterministic record of what the tools actually created (never trust LLM-invented IDs)
    const tracked = {
      eventId: null as string | null,
      enquiryIds: [] as string[],
      bookingIds: [] as string[],
      allocationIds: [] as string[],
      toolErrors: [] as string[],
      enquiryVendorIds: new Set<string>(),
      enquiryByVendor: new Map<string, string>(),
      bookedVendorIds: new Set<string>(),
      bookingByVendor: new Map<string, string>(),
      bookedVenueIds: new Set<string>(),
      allocatedVendorIds: new Set<string>(),
      allocatedVenueIds: new Set<string>(),
      allocationByVendor: new Map<string, string>(),
      allocationByVenue: new Map<string, string>(),
    };
    const currentEventId = () => tracked.eventId ?? existingEventId;
    const isValidDateArg = (value: any): boolean => {
      if (typeof value !== "string" || !value.trim()) return false;
      const parsed = new Date(value);
      return !Number.isNaN(parsed.getTime());
    };

    const submitToolDef = {
      name: "submit_booking_results",
      description: "MUST be called to finalize your response. Call this when you have finished creating all necessary bookings and allocations.",
      schema: BookingOutputSchema,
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
            tool_choice: { type: "function", function: { name: "submit_booking_results" } },
          });
          const forcedResponse = await forcedModel.invoke(messages) as AIMessage;
          const submitCall = forcedResponse.tool_calls?.find((tc: any) => tc.name === "submit_booking_results");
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
        if (tc.name === "submit_booking_results") {
          finalExtraction = tc.args;
          extractionFound = true;
          break;
        } else {
          const toolToRun = tools.find(t => t.name === tc.name);
          if (toolToRun) {
            const args = ((tc.args ?? {}) as Record<string, any>);
            const rejectCall = (reason: string) => {
              tracked.toolErrors.push(`${tc.name}: ${reason}`);
              messages.push(
                new ToolMessage({
                  content: JSON.stringify({ success: false, error: reason }),
                  tool_call_id: tc.id ?? tc.name,
                })
              );
            };
            const skipDuplicate = (payload: Record<string, any>) => {
              messages.push(
                new ToolMessage({
                  content: JSON.stringify({ success: true, duplicateSkipped: true, ...payload }),
                  tool_call_id: tc.id ?? tc.name,
                })
              );
            };

            // Guard write tools before execution: wrong customer/event/entity arguments are rejected.
            const argsCustomerId = String(args.customerId ?? "").trim();
            const argsVendorId = String(args.vendorId ?? "").trim();
            const argsVenueId = String(args.venueId ?? "").trim();
            const argsEventId = String(args.eventId ?? "").trim();

            if (tc.name === "create_event") {
              if (argsCustomerId && argsCustomerId !== state.userId) {
                rejectCall(`customerId '${argsCustomerId}' does not match approved customer.`);
                continue;
              }
              if (!isValidDateArg(args.eventDateStr)) {
                rejectCall("eventDateStr is not a valid date.");
                continue;
              }
              if (tracked.eventId) {
                skipDuplicate({ eventId: tracked.eventId });
                continue;
              }
            } else if (tc.name === "create_enquiry") {
              if (argsCustomerId !== state.userId) {
                rejectCall("customerId does not match the approved customer.");
                continue;
              }
              if (!argsVendorId || (approvedVendorIds.size > 0 && !approvedVendorIds.has(argsVendorId))) {
                rejectCall(`vendorId '${argsVendorId || "missing"}' is not an approved vendor.`);
                continue;
              }
              if (!currentEventId() || argsEventId !== currentEventId()) {
                rejectCall("eventId does not match the approved/created event.");
                continue;
              }
              if (!isValidDateArg(args.requestedDateStr)) {
                rejectCall("requestedDateStr is not a valid date.");
                continue;
              }
              if (tracked.enquiryVendorIds.has(argsVendorId)) {
                skipDuplicate({
                  enquiryId: tracked.enquiryByVendor.get(argsVendorId),
                  vendorId: argsVendorId,
                });
                continue;
              }
            } else if (tc.name === "create_booking") {
              if (argsCustomerId !== state.userId) {
                rejectCall("customerId does not match the approved customer.");
                continue;
              }
              const targetsApprovedVendor = Boolean(argsVendorId) && (approvedVendorIds.size === 0 || approvedVendorIds.has(argsVendorId));
              const targetsApprovedVenue = Boolean(argsVenueId) && approvedVenueId === argsVenueId;
              if (!targetsApprovedVendor && !targetsApprovedVenue) {
                rejectCall(`booking target vendor '${argsVendorId || "-"}' / venue '${argsVenueId || "-"}' is not part of the approval.`);
                continue;
              }
              if (!currentEventId() || argsEventId !== currentEventId()) {
                rejectCall("eventId does not match the approved/created event.");
                continue;
              }
              if (!isValidDateArg(args.bookingDateStr)) {
                rejectCall("bookingDateStr is not a valid date.");
                continue;
              }
              if (typeof args.amount !== "number" || !Number.isFinite(args.amount) || args.amount < 0) {
                rejectCall("amount must be a non-negative number.");
                continue;
              }
              if (argsVendorId && tracked.bookedVendorIds.has(argsVendorId)) {
                skipDuplicate({
                  bookingId: tracked.bookingByVendor.get(argsVendorId),
                  vendorId: argsVendorId,
                });
                continue;
              }
              if (!argsVendorId && argsVenueId && tracked.bookedVenueIds.has(argsVenueId)) {
                skipDuplicate({ bookingId: tracked.bookingIds[0], venueId: argsVenueId });
                continue;
              }
            } else if (tc.name === "create_allocation") {
              if (!currentEventId() || argsEventId !== currentEventId()) {
                rejectCall("eventId does not match the approved/created event.");
                continue;
              }
              if (String(args.assignedBy ?? "").trim() !== state.workflowId) {
                rejectCall(`assignedBy must be this workflowId (${state.workflowId}).`);
                continue;
              }
              if (!argsVendorId && !argsVenueId) {
                rejectCall("allocation must target an approved vendor or venue.");
                continue;
              }
              if (argsVendorId && approvedVendorIds.size > 0 && !approvedVendorIds.has(argsVendorId)) {
                rejectCall(`vendorId '${argsVendorId}' is not an approved vendor.`);
                continue;
              }
              if (argsVenueId && approvedVenueId && argsVenueId !== approvedVenueId) {
                rejectCall(`venueId '${argsVenueId}' is not the approved venue.`);
                continue;
              }
              if (!isValidDateArg(args.startTimeStr) || !isValidDateArg(args.endTimeStr)) {
                rejectCall("allocation start/end time is not a valid date.");
                continue;
              }
              if (new Date(args.endTimeStr).getTime() <= new Date(args.startTimeStr).getTime()) {
                rejectCall("allocation end time must be after start time.");
                continue;
              }
              if (argsVendorId && tracked.allocatedVendorIds.has(argsVendorId)) {
                skipDuplicate({
                  allocationId: tracked.allocationByVendor.get(argsVendorId),
                  vendorId: argsVendorId,
                });
                continue;
              }
              if (argsVenueId && tracked.allocatedVenueIds.has(argsVenueId)) {
                skipDuplicate({
                  allocationId: tracked.allocationByVenue.get(argsVenueId),
                  venueId: argsVenueId,
                });
                continue;
              }
            }

            const result = await executeTool([toolToRun] as any, tc);
            messages.push(new ToolMessage({ content: result, tool_call_id: tc.id! }));
            try {
              const parsed = JSON.parse(result);
              if (parsed?.error || parsed?.success === false) {
                tracked.toolErrors.push(`${tc.name}: ${parsed.error ?? "tool reported failure"}`);
              } else if (parsed?.success === true) {
                if (tc.name === "create_event" && typeof parsed.eventId === "string") tracked.eventId = parsed.eventId;
                if (tc.name === "create_enquiry" && typeof parsed.enquiryId === "string") {
                  tracked.enquiryIds.push(parsed.enquiryId);
                  if (argsVendorId) {
                    tracked.enquiryVendorIds.add(argsVendorId);
                    tracked.enquiryByVendor.set(argsVendorId, parsed.enquiryId);
                  }
                }
                if (tc.name === "create_booking" && typeof parsed.bookingId === "string") {
                  tracked.bookingIds.push(parsed.bookingId);
                  if (argsVendorId) {
                    tracked.bookedVendorIds.add(argsVendorId);
                    tracked.bookingByVendor.set(argsVendorId, parsed.bookingId);
                  }
                  if (argsVenueId) tracked.bookedVenueIds.add(argsVenueId);
                }
                if (tc.name === "create_allocation" && typeof parsed.allocationId === "string") {
                  tracked.allocationIds.push(parsed.allocationId);
                  if (argsVendorId) {
                    tracked.allocatedVendorIds.add(argsVendorId);
                    tracked.allocationByVendor.set(argsVendorId, parsed.allocationId);
                  }
                  if (argsVenueId) {
                    tracked.allocatedVenueIds.add(argsVenueId);
                    tracked.allocationByVenue.set(argsVenueId, parsed.allocationId);
                  }
                }
              }
            } catch (_) {
              // Non-JSON tool output; ignore tracking parse errors
            }
          }
        }
      }
      
      if (extractionFound) break;
      iterations++;
    }

    const failedResult = async (errMsg: string): Promise<Partial<StateType>> => {
      await updateAgentTaskStatus(taskId, "error", undefined, errMsg);
      await logAgentAction(state.workflowId, "booking_agent", "failed", "error", { error: errMsg });
      return {
        failedTasks: ["booking_agent"],
        lastError: errMsg,
        workflowStatus: "error",
        retryCount: (state.retryCount ?? 0) + 1,
        agentHistory: [{ agent: "booking_agent", stage: "booking", status: "error", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: errMsg }],
      };
    };

    if (!finalExtraction) {
      return await failedResult(
        fallbackText
          ? `Booking agent failed to invoke submit_booking_results (text returned: ${fallbackText.slice(0, 120)})`
          : "Booking agent failed to output structured booking results."
      );
    }

    const parsedSubmission = BookingOutputSchema.safeParse(finalExtraction);
    if (!parsedSubmission.success) {
      return await failedResult(
        `Booking output validation failed: ${parsedSubmission.error.issues.map((i) => `${i.path.join(".") || "output"}: ${i.message}`).join("; ")}`
      );
    }
    const output = parsedSubmission.data;
    const expectedVendorCount = approval?.recommendedVendors?.length ?? 0;
    const expectedAllocationCount = expectedVendorCount + (approval?.recommendedVenueId ? 1 : 0);
    const validationErrors: string[] = [...tracked.toolErrors];

    const actualEventId = tracked.eventId ?? state.eventId ?? null;
    if (approval && !actualEventId) {
      validationErrors.push("No event record was actually created or linked for the approved plan.");
    }

    const normalizeIdList = (trackedIds: string[], outputIds: any): string[] => {
      const uniqueTracked = [...new Set(trackedIds)];
      if (Array.isArray(outputIds)) {
        const fabricated = outputIds.filter(
          (x: any) =>
            typeof x !== "string" ||
            !x.trim() ||
            !uniqueTracked.includes(x.trim())
        );
        if (fabricated.length > 0) {
          validationErrors.push(`LLM claimed IDs not created by tools: ${fabricated.map(String).join(", ")}.`);
        }
      }
      return uniqueTracked;
    };
    const createdEnquiryIds = normalizeIdList(tracked.enquiryIds, output.createdEnquiryIds);
    const createdBookingIds = normalizeIdList(tracked.bookingIds, output.createdBookingIds);
    const createdAllocationIds = normalizeIdList(tracked.allocationIds, output.createdAllocationIds);

    if (approval && expectedVendorCount > 0) {
      if (tracked.bookingIds.length < expectedVendorCount) {
        validationErrors.push(`Expected at least ${expectedVendorCount} created vendor booking(s), but tools created ${tracked.bookingIds.length}.`);
      }
      if (tracked.enquiryIds.length < expectedVendorCount) {
        validationErrors.push(`Expected at least ${expectedVendorCount} created enquiry record(s), but tools created ${tracked.enquiryIds.length}.`);
      }
      for (const vendor of approval.recommendedVendors ?? []) {
        const vendorId = String(vendor.vendorId ?? "").trim();
        if (!vendorId) continue;
        if (!tracked.enquiryVendorIds.has(vendorId)) {
          validationErrors.push(`No enquiry was created for approved vendor '${vendorId}'.`);
        }
        if (!tracked.bookedVendorIds.has(vendorId)) {
          validationErrors.push(`No booking was created for approved vendor '${vendorId}'.`);
        }
        if (!tracked.allocatedVendorIds.has(vendorId)) {
          validationErrors.push(`No allocation was created for approved vendor '${vendorId}'.`);
        }
      }
    }
    if (approval && approvedVenueId) {
      if (!tracked.allocatedVenueIds.has(approvedVenueId) && !tracked.bookedVenueIds.has(approvedVenueId)) {
        validationErrors.push(`No allocation or booking was created for approved venue '${approvedVenueId}'.`);
      }
    }
    if (approval && expectedAllocationCount > 0 && tracked.allocationIds.length < expectedAllocationCount) {
      validationErrors.push(`Expected at least ${expectedAllocationCount} created allocation record(s), but tools created ${tracked.allocationIds.length}.`);
    }
    if (approval && tracked.bookingIds.length === 0 && expectedVendorCount === 0 && !tracked.eventId && !existingEventId) {
      validationErrors.push("No create_event tool call succeeded for the approved plan.");
    }

    if (validationErrors.length > 0) {
      return await failedResult(`Booking verification failed: ${validationErrors.join(" ")}`);
    }

    const resolvedEventId = actualEventId ?? output.createdEventId ?? state.eventId;
    if (!resolvedEventId) {
      return await failedResult("Booking verification failed: no eventId was produced or linked.");
    }

    await updateAgentTaskStatus(taskId, "completed", output);
    await logAgentAction(state.workflowId, "booking_agent", "complete", "success", { eventId: resolvedEventId, enquiries: createdEnquiryIds.length, bookings: createdBookingIds.length, allocations: createdAllocationIds.length, durationMs: Date.now() - startTime });

    return {
      eventId: resolvedEventId,
      createdEnquiryIds,
      createdBookingIds,
      createdAllocationIds,
      currentAgent: "orchestrator_agent",
      currentStage: "booking",
      workflowStatus: "active",
      agentHistory: [{ agent: "booking_agent", stage: "booking", status: "success", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: `Created event ${resolvedEventId}, ${createdBookingIds.length} bookings, ${createdEnquiryIds.length} enquiries, ${createdAllocationIds.length} allocations` }],
      completedTasks: ["booking_agent"],
    };
  } catch (err: any) {
    await updateAgentTaskStatus(taskId, "error", undefined, err.message);
    await logAgentAction(state.workflowId, "booking_agent", "failed", "error", { error: err.message });
    return {
      failedTasks: ["booking_agent"],
      lastError: `Booking agent error: ${err.message}`,
      workflowStatus: "error",
      retryCount: (state.retryCount ?? 0) + 1,
      agentHistory: [{ agent: "booking_agent", stage: "booking", status: "error", startedAt: new Date(startTime).toISOString(), notes: err.message }],
    };
  }
}
