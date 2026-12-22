import { logAgentAction } from "../services/agent_log_service";
import { availabilityService } from "../services/availability_service";
import type { StateType, AvailabilityResult, VendorAvailabilityResult, ResolvedService } from "../graph/state";

/**
 * Availability Agent Node — deterministic (no LLM calls).
 *
 * Checks every shortlisted venue and vendor against the authoritative
 * AvailabilityService for the requested event date. An LLM wrapper previously
 * risked skipping candidates or misreporting tool results; the check is a
 * mechanical loop, so it is executed directly in code.
 */
export async function availabilityAgentNode(state: StateType): Promise<Partial<StateType>> {
  const startTime = Date.now();
  await logAgentAction(state.workflowId, "availability_agent", "start", "running");

  const dateStr = state.eventRequirements?.dateStr?.trim();
  const isCustomSpace = state.eventRequirements?.spaceMode === "custom";
  const venues = isCustomSpace
    ? (state.candidateVenues ?? []).filter((v) => v.venueId !== "custom-client-space")
    : (state.candidateVenues ?? []);
  const vendors = state.candidateVendors ?? [];

  if (!dateStr) {
    const errMsg = "Availability agent requires an event date (dateStr) before checking candidates.";
    await logAgentAction(state.workflowId, "availability_agent", "failed", "error", { error: errMsg });
    return {
      failedTasks: ["availability_agent"],
      lastError: errMsg,
      workflowStatus: "error",
      retryCount: (state.retryCount ?? 0) + 1,
      agentHistory: [{ agent: "availability_agent", stage: "availability", status: "error", startedAt: new Date(startTime).toISOString(), durationMs: Date.now() - startTime, notes: errMsg }],
    };
  }

  try {
    const venueResults: AvailabilityResult[] = [];
    const availableVenueIdsRaw: string[] = [];

    for (const venue of venues) {
      try {
        const result = await availabilityService.checkAvailability({
          vendorId: venue.venueId,
          requestedDate: dateStr,
          durationHours: 4,
          quantity: 1,
        });
        const conflictReason =
          result.conflictReason ||
          (result.isAvailable ? undefined : result.conflictDetails?.message || "Unavailable");
        venueResults.push({
          venueId: venue.venueId,
          available: result.isAvailable,
          ...(conflictReason ? { conflictReason } : {}),
        } as AvailabilityResult);
        if (result.isAvailable) availableVenueIdsRaw.push(venue.venueId);
      } catch (err: any) {
        venueResults.push({
          venueId: venue.venueId,
          available: false,
          conflictReason: `Availability check failed: ${err.message}`,
        } as AvailabilityResult);
      }
    }

    const resolvedServices: ResolvedService[] = state.resolvedServiceIds ?? [];
    const vendorResults: VendorAvailabilityResult[] = [];
    const availableVendorIds: string[] = [];

    for (const vendor of vendors) {
      const matched = resolvedServices.find(
        (s) =>
          s.vendorId === vendor.vendorId ||
          s.categoryName?.toLowerCase() === String(vendor.serviceCategory ?? "").toLowerCase() ||
          s.name?.toLowerCase().includes(String(vendor.serviceCategory ?? "").toLowerCase())
      );
      const serviceId = matched?.serviceId || "";
      try {
        const result = await availabilityService.checkAvailability({
          vendorId: vendor.vendorId,
          requestedDate: dateStr,
          durationHours: 4,
          quantity: 1,
        });
        const conflictReason =
          result.conflictReason ||
          (result.isAvailable ? undefined : result.conflictDetails?.message || "Unavailable");
        vendorResults.push({
          vendorId: vendor.vendorId,
          serviceId,
          available: result.isAvailable,
          ...(conflictReason ? { conflictReason } : {}),
        } as VendorAvailabilityResult);
        if (result.isAvailable) availableVendorIds.push(vendor.vendorId);
      } catch (err: any) {
        vendorResults.push({
          vendorId: vendor.vendorId,
          serviceId,
          available: false,
          conflictReason: `Availability check failed: ${err.message}`,
        } as VendorAvailabilityResult);
      }
    }

    const availableVenueIds = isCustomSpace
      ? [...new Set([...availableVenueIdsRaw, "custom-client-space"])]
      : availableVenueIdsRaw;

    const warnings = [...venueResults, ...vendorResults]
      .filter((r) => !r.available)
      .map((r: any) => r.conflictReason || `${r.venueId ?? r.vendorId} unavailable`);

    await logAgentAction(state.workflowId, "availability_agent", "complete", "success", {
      availableVenues: availableVenueIds.length,
      availableVendors: availableVendorIds.length,
      durationMs: Date.now() - startTime,
    });

    return {
      availabilityResults: venueResults,
      vendorAvailabilityResults: vendorResults,
      availableVenueIds,
      availableVendorIds,
      currentAgent: "orchestrator_agent",
      currentStage: "availability",
      agentHistory: [{
        agent: "availability_agent",
        stage: "availability",
        status: "success",
        startedAt: new Date(startTime).toISOString(),
        durationMs: Date.now() - startTime,
        notes: `${availableVenueIds.length} venues, ${availableVendorIds.length} vendors available.${warnings.length > 0 ? ` Warnings: ${warnings.join("; ")}` : ""}`,
      }],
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
