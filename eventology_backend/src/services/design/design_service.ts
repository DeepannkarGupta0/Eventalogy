/**
 * Design persistence + orchestration service.
 *
 * Resolves venue technical profiles and the verified Admin Equipment Library,
 * generates deterministic 2D plans, stores versioned designs, keeps an immutable
 * revision history for undo/redo and restore, and enforces optimistic version locks.
 */

import { db } from "../../config/firebase";
import {
  DesignExitInput,
  DesignInputError,
  DesignPlan,
  DesignPlanRequest,
  DesignRevisionOperation,
} from "./design_types";
import {
  applyDesignRevision,
  calculateSeatedCapacity,
  extractRoomFromVenue,
  generateDesignPlan,
  recalculateBom,
  validateDesignPlan,
} from "./design_planner";
import { EquipmentItem } from "./equipment_catalog";
import { EquipmentService } from "./equipment_service";

const DESIGNS = "event_designs";
const REVISIONS = "event_design_revisions";
const HISTORY_LIMIT = 100;

export interface StoredDesign extends DesignPlan {
  designId: string;
  ownerId: string;
}

export interface DesignRevisionHistoryEntry {
  entryId: string;
  designId: string;
  ownerId?: string;
  version: number;
  revision: number;
  label: string;
  operations: any[];
  snapshot?: any;
  restoredFrom?: string;
  createdAt: string;
}

export interface DesignHistoryMetadata {
  entryId: string;
  designId: string;
  version: number;
  revision: number;
  label: string;
  operationCount: number;
  restoredFrom?: string;
  createdAt: string;
}

export interface DesignMutationResult {
  design: StoredDesign;
  historyEntryId: string;
  previousEntryId?: string | null;
}

export interface RawDesignRequest {
  eventType?: unknown;
  guestCount?: unknown;
  layoutMode?: unknown;
  room?: Record<string, any>;
  venueId?: unknown;
  venueName?: unknown;
  eventTitle?: unknown;
  stageRequired?: unknown;
  eventsDateStr?: unknown;
  venueExits?: DesignExitInput[];
  workflowId?: unknown;
  eventId?: unknown;
}

function asOptionalString(v: unknown): string | undefined {
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
}

/** Firestore rejects `undefined` field values (and nested optional keys). */
function withoutUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

function planSnapshot(design: DesignPlan | StoredDesign): any {
  const snapshot: any = withoutUndefined(design);
  delete snapshot.designId;
  delete snapshot.ownerId;
  return snapshot;
}

function describeOperations(operations: DesignRevisionOperation[]): string {
  if (!operations.length) return "Revision";
  const first = operations[0] as any;
  const noun =
    first.op === "move"
      ? "Moved object"
      : first.op === "update"
        ? "Edited object"
        : first.op === "remove"
          ? "Removed object"
          : first.op === "add"
            ? "Added equipment"
            : first.op === "duplicate"
              ? "Duplicated object"
              : first.op === "lock"
                ? first.locked === false
                  ? "Unlocked object"
                  : "Locked object"
                : "Edited plan";
  return operations.length > 1 ? `${noun} (+${operations.length - 1} more)` : noun;
}

export class DesignService {
  /**
   * Resolve a client request using real venue profile data where available.
   * Never invents room dimensions: if neither the request nor the venue profile has them,
   * a clear 400 error is thrown.
   */
  static async resolveRequestAndGenerate(
    rawBody: RawDesignRequest,
    options: { persist?: boolean; ownerId?: string } = {}
  ): Promise<{ plan: DesignPlan; request: DesignPlanRequest }> {
    if (!rawBody || typeof rawBody !== "object") {
      throw new DesignInputError("Request body is required.");
    }
    const venueId = asOptionalString(rawBody.venueId);
    let venueData: any = null;
    let venueName = asOptionalString(rawBody.venueName);
    let extractedExits: DesignExitInput[] = [];
    let extractedRoom: ReturnType<typeof extractRoomFromVenue>["room"] = null;

    if (venueId) {
      const snap = await db.collection("venues").doc(venueId).get();
      if (!snap.exists) {
        const err: any = new DesignInputError(`Venue "${venueId}" was not found.`, "VENUE_NOT_FOUND");
        err.status = 404;
        throw err;
      }
      venueData = snap.data();
      const extracted = extractRoomFromVenue(venueData);
      extractedRoom = extracted.room;
      extractedExits = extracted.exits;
      venueName = venueName ?? extracted.venueName ?? (venueData?.name as string | undefined);
    }

    const suppliedRoom = rawBody.room && typeof rawBody.room === "object" ? rawBody.room : {};
    const lengthM = suppliedRoom.lengthM ?? extractedRoom?.lengthM;
    const widthM = suppliedRoom.widthM ?? extractedRoom?.widthM;
    if (lengthM === undefined || widthM === undefined) {
      throw new DesignInputError(
        "Room dimensions are missing (room.lengthM and room.widthM). Provide them directly or select a venue with a verified spatial profile.",
        "ROOM_DIMENSIONS_MISSING"
      );
    }
    const openSky =
      suppliedRoom.openSky === true || (suppliedRoom.openSky !== false && extractedRoom?.openSky === true);
    const ceilingHeightM = openSky ? undefined : suppliedRoom.ceilingHeightM ?? extractedRoom?.ceilingHeightM;
    const suppliedRoomExits = Array.isArray(suppliedRoom.exits) ? suppliedRoom.exits : [];
    const venueExitsInput = Array.isArray(rawBody.venueExits) ? rawBody.venueExits : [];
    const venueExits = [...(venueExitsInput.length ? venueExitsInput : extractedExits)];

    // Optional non-rectangular room support. The notch is cut from the
    // north-east corner. Layout is generated inside the remaining main
    // rectangle so the solver never places items inside the cut-out.
    const requestedShape = suppliedRoom.shape === "l_shape" ? "l_shape" : "rect";
    const rawNotch =
      suppliedRoom.notch && typeof suppliedRoom.notch === "object"
        ? (suppliedRoom.notch as Record<string, unknown>)
        : {};
    const notchWidthM = Number(rawNotch.widthM);
    const notchDepthM = Number(rawNotch.depthM);
    const hasValidNotch =
      requestedShape === "l_shape" &&
      Number.isFinite(notchWidthM) &&
      Number.isFinite(notchDepthM) &&
      notchWidthM > 0 &&
      notchDepthM > 0 &&
      notchWidthM < Number(widthM) - 3 &&
      notchDepthM < Number(lengthM) - 3;
    if (requestedShape === "l_shape" && !hasValidNotch) {
      throw new DesignInputError(
        "L-shaped rooms need notch.widthM and notch.depthM that leave at least 3m in both directions.",
        "ROOM_NOTCH_INVALID"
      );
    }
    const roomNotch = hasValidNotch
      ? { widthM: Math.round(notchWidthM * 100) / 100, depthM: Math.round(notchDepthM * 100) / 100 }
      : undefined;
    const rawPhotos = Array.isArray(suppliedRoom.photos) ? suppliedRoom.photos : [];
    const photoCount = Math.min(4, rawPhotos.length);

    const request: DesignPlanRequest = {
      eventType: rawBody.eventType as string,
      guestCount: rawBody.guestCount as number,
      layoutMode: rawBody.layoutMode as string | undefined,
      room: {
        lengthM: lengthM as number,
        widthM: widthM as number,
        ...(openSky
          ? { openSky: true }
          : ceilingHeightM !== undefined
            ? { ceilingHeightM: ceilingHeightM as number }
            : {}),
        ...(requestedShape === "l_shape" ? { shape: "l_shape" as const, notch: roomNotch } : {}),
        ...(photoCount > 0 ? { photos: rawPhotos.slice(0, 4).map(String) } : {}),
        exits: suppliedRoomExits,
        source:
          asOptionalString(suppliedRoom.source) ??
          extractedRoom?.source ??
          (venueId ? `venue:${venueId}` : "client_supplied"),
      },
      venueId,
      venueName,
      eventTitle: asOptionalString(rawBody.eventTitle),
      stageRequired: rawBody.stageRequired !== false,
      eventsDateStr: asOptionalString(rawBody.eventsDateStr),
      venueExits,
      equipmentLibrary: [],
    };

    const equipmentLibrary = await EquipmentService.list({ verifiedOnly: true, activeOnly: true });
    request.equipmentLibrary = equipmentLibrary;

    const solverRequest: DesignPlanRequest =
      roomNotch !== undefined
        ? {
            ...request,
            room: {
              ...request.room,
              widthM: Math.max(3, Number(widthM) - roomNotch.widthM),
            },
          }
        : request;
    const plan = generateDesignPlan(solverRequest);
    if (roomNotch !== undefined) {
      const fullWidth = Number(widthM);
      const fullLength = Number(lengthM);
      plan.room.widthM = Math.round(fullWidth * 100) / 100;
      plan.room.shape = "l_shape";
      plan.room.notch = roomNotch;
      plan.room.areaM2 =
        Math.round((fullWidth * fullLength - roomNotch.widthM * roomNotch.depthM) * 100) / 100;
      plan.assumptions.push(
        "L-shaped room: the north-east notch is excluded from usable area and the initial layout stays in the main rectangle."
      );
    }
    if (photoCount > 0) {
      plan.room.photoCount = photoCount;
      plan.assumptions.push(
        `Room photos attached (${photoCount}) from the user's own room. Entered dimensions are the source of truth; photos are for planning reference only.`
      );
    }
    plan.workflowId = asOptionalString(rawBody.workflowId);
    plan.eventId = asOptionalString(rawBody.eventId);
    return { plan, request };
  }

  static async generateAndSave(
    ownerId: string,
    rawBody: RawDesignRequest
  ): Promise<DesignMutationResult> {
    const { plan } = await this.resolveRequestAndGenerate(rawBody, { persist: true, ownerId });
    const ref = db.collection(DESIGNS).doc();
    const designId = ref.id;
    const record: StoredDesign = {
      ...plan,
      designId,
      ownerId,
      createdAt: plan.createdAt,
      updatedAt: plan.updatedAt,
    };
    // ISO strings keep createdAt/updatedAt JSON-friendly and avoid Firestore
    // rejecting optional `undefined` fields inside nested objects/BOM lines.
    const persisted = withoutUndefined({
      ...record,
      createdAt: plan.createdAt,
      updatedAt: plan.updatedAt,
    });
    await ref.set(persisted);
    const historyEntryId = await this._appendHistory(
      designId,
      ownerId,
      record,
      "Plan generated",
      []
    );
    return { design: record, historyEntryId };
  }

  static async getDesign(designId: string): Promise<StoredDesign | null> {
    if (!designId) return null;
    const snap = await db.collection(DESIGNS).doc(designId).get();
    if (!snap.exists) return null;
    const data = snap.data() as any;
    return { ...data, designId: snap.id ?? data.designId } as StoredDesign;
  }

  static async listDesigns(ownerId: string, includeAll = false): Promise<StoredDesign[]> {
    const snap = includeAll
      ? await db.collection(DESIGNS).limit(100).get()
      : await db.collection(DESIGNS).where("ownerId", "==", ownerId).limit(100).get();
    const items: StoredDesign[] = [];
    snap.forEach((doc: any) => {
      const data = doc.data();
      items.push({ ...data, designId: doc.id ?? data.designId });
    });
    return items.sort((a, b) => String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? "")));
  }

  static async listHistory(designId: string): Promise<DesignHistoryMetadata[]> {
    const existing = await this.getDesign(designId);
    if (!existing) {
      const err: any = new DesignInputError("Design was not found.", "DESIGN_NOT_FOUND");
      err.status = 404;
      throw err;
    }
    const entries = await this._ensureBaseline(existing);
    return entries.map((e) => ({
      entryId: e.entryId,
      designId: e.designId,
      version: e.version,
      revision: e.revision,
      label: e.label,
      operationCount: Array.isArray(e.operations) ? e.operations.length : 0,
      ...(e.restoredFrom ? { restoredFrom: e.restoredFrom } : {}),
      createdAt: e.createdAt,
    }));
  }

  static async reviseDesign(
    designId: string,
    user: { uid: string; role?: string },
    operations: DesignRevisionOperation[],
    options: { expectedVersion?: number; label?: string } = {}
  ): Promise<DesignMutationResult> {
    const existing = await this.getDesign(designId);
    if (!existing) {
      const err: any = new DesignInputError("Design was not found.", "DESIGN_NOT_FOUND");
      err.status = 404;
      throw err;
    }
    if (existing.ownerId !== user.uid && user.role !== "admin") {
      const err: any = new DesignInputError("You do not have permission to edit this design.", "DESIGN_FORBIDDEN");
      err.status = 403;
      throw err;
    }
    if (
      options.expectedVersion !== undefined &&
      Number.isFinite(Number(options.expectedVersion)) &&
      Number(options.expectedVersion) !== existing.version
    ) {
      throw new DesignInputError(
        `This plan changed elsewhere (saved version ${existing.version}, you edited version ${options.expectedVersion}). Reload the latest version before saving again.`,
        "DESIGN_VERSION_CONFLICT",
        409
      );
    }

    const entriesBefore = await this._ensureBaseline(existing);
    const currentEntry =
      entriesBefore.find(
        (e) => e.version === existing.version && e.revision === existing.revision
      ) ?? entriesBefore[0];

    const equipmentLibrary: EquipmentItem[] = await EquipmentService.list({
      verifiedOnly: true,
      activeOnly: true,
    });
    const basePlan: DesignPlan = { ...existing };
    const next = applyDesignRevision(basePlan, operations, { equipmentLibrary });
    const now = new Date().toISOString();
    next.updatedAt = now;
    const record: StoredDesign = {
      ...next,
      designId,
      ownerId: existing.ownerId,
      createdAt: existing.createdAt,
    };
    const persisted = withoutUndefined({
      ...next,
      designId,
      ownerId: existing.ownerId,
      createdAt: existing.createdAt,
      updatedAt: next.updatedAt,
    });
    await db.collection(DESIGNS).doc(designId).update(persisted);
    const label =
      (typeof options.label === "string" && options.label.trim()
        ? options.label.trim().slice(0, 100)
        : describeOperations(operations));
    const historyEntryId = await this._appendHistory(
      designId,
      existing.ownerId,
      record,
      label,
      operations
    );
    return {
      design: record,
      historyEntryId,
      previousEntryId: currentEntry?.entryId ?? null,
    };
  }

  static async restoreRevision(
    designId: string,
    user: { uid: string; role?: string },
    entryId: string
  ): Promise<DesignMutationResult> {
    const existing = await this.getDesign(designId);
    if (!existing) {
      const err: any = new DesignInputError("Design was not found.", "DESIGN_NOT_FOUND");
      err.status = 404;
      throw err;
    }
    if (existing.ownerId !== user.uid && user.role !== "admin") {
      const err: any = new DesignInputError("You do not have permission to edit this design.", "DESIGN_FORBIDDEN");
      err.status = 403;
      throw err;
    }
    if (!entryId) throw new DesignInputError("entryId is required to restore a revision.");
    const entries = await this._fetchEntries(designId);
    const target = entries.find((e) => e.entryId === entryId);
    if (!target || !target.snapshot) {
      const err: any = new DesignInputError("That saved revision was not found for this design.", "REVISION_NOT_FOUND");
      err.status = 404;
      throw err;
    }

    const now = new Date().toISOString();
    const snapshot = withoutUndefined(target.snapshot);
    const restored: any = {
      ...snapshot,
      designId,
      ownerId: existing.ownerId,
      createdAt: existing.createdAt,
      updatedAt: now,
      version: existing.version + 1,
      revision: existing.revision + 1,
      requiresReview: true,
      downstreamStale: true,
      staleArtifacts: Array.from(
        new Set([
          ...(Array.isArray(snapshot.staleArtifacts) ? snapshot.staleArtifacts : []),
          "bom",
          "budget",
          "run_of_show",
          "safety_review",
          "scene_3d",
          "plan_image",
        ])
      ),
    };
    restored.objects = Array.isArray(restored.objects) ? restored.objects : [];
    restored.seatedCapacity = calculateSeatedCapacity(restored.objects);
    restored.bom = recalculateBom(restored.objects);
    restored.validation = validateDesignPlan(restored);
    restored.workflowId = restored.workflowId ?? existing.workflowId;
    restored.eventId = restored.eventId ?? existing.eventId;

    await db
      .collection(DESIGNS)
      .doc(designId)
      .update(
        withoutUndefined({
          ...restored,
          designId,
          ownerId: existing.ownerId,
          createdAt: existing.createdAt,
          updatedAt: now,
        })
      );
    const historyEntryId = await this._appendHistory(
      designId,
      existing.ownerId,
      restored as DesignPlan,
      `Restored v${target.version}/r${target.revision}`,
      [],
      target.entryId
    );
    return {
      design: restored as StoredDesign,
      historyEntryId,
      previousEntryId: null,
    };
  }

  static async listVenueOptions(): Promise<
    Array<{
      venueId: string;
      name: string;
      lengthM: number;
      widthM: number;
      ceilingHeightM?: number;
      openSky: boolean;
      source?: string;
    }>
  > {
    const snap = await db.collection("venues").limit(100).get();
    const options: Array<{
      venueId: string;
      name: string;
      lengthM: number;
      widthM: number;
      ceilingHeightM?: number;
      openSky: boolean;
      source?: string;
    }> = [];
    snap.forEach((doc: any) => {
      const data = doc.data();
      const { room, venueName } = extractRoomFromVenue(data);
      if (!room) return;
      options.push({
        venueId: doc.id,
        name: (venueName || data?.name || "Venue").toString(),
        lengthM: room.lengthM,
        widthM: room.widthM,
        ...(room.ceilingHeightM !== undefined ? { ceilingHeightM: room.ceilingHeightM } : {}),
        openSky: room.openSky === true,
        ...(room.source ? { source: room.source } : {}),
      });
    });
    return options.sort((a, b) => a.name.localeCompare(b.name));
  }

  static async listEventOptions(userId: string): Promise<
    Array<{
      eventId: string;
      title: string;
      status?: string;
      guestCount?: number;
      eventType?: string;
      eventDate?: string;
      venueId?: string;
      workflowId?: string;
    }>
  > {
    if (!userId) return [];
    const byId = new Map<
      string,
      {
        eventId: string;
        title: string;
        status?: string;
        guestCount?: number;
        eventType?: string;
        eventDate?: string;
        venueId?: string;
        workflowId?: string;
      }
    >();
    const collect = (snap: any) => {
      snap.forEach((doc: any) => {
        const id = doc.id;
        if (byId.has(id)) return;
        const data = doc.data() ?? {};
        const reqs = data.requirements && typeof data.requirements === "object" ? data.requirements : {};
        const rawType = String(reqs.eventType ?? data.eventType ?? data.eventTypeId ?? "").toLowerCase();
        const eventType = rawType.includes("wedding")
          ? "wedding"
          : rawType.includes("conference") || rawType.includes("corporate") || rawType.includes("summit")
            ? "corporate_conference"
            : rawType.includes("birthday") || rawType.includes("party") || rawType.includes("anniversary")
              ? "birthday"
              : undefined;
        const guest = Number(data.guestCount ?? reqs.guestCount);
        const dateVal = data.eventDate;
        let eventDate: string | undefined;
        if (dateVal) {
          if (typeof dateVal === "string") eventDate = dateVal;
          else if (typeof dateVal.toDate === "function") eventDate = dateVal.toDate().toISOString();
          else if (typeof dateVal._seconds === "number") eventDate = new Date(dateVal._seconds * 1000).toISOString();
        }
        byId.set(id, {
          eventId: id,
          title: String(data.title ?? "Untitled event"),
          ...(data.status ? { status: String(data.status) } : {}),
          ...(Number.isFinite(guest) && guest > 0 ? { guestCount: Math.floor(guest) } : {}),
          ...(eventType ? { eventType } : {}),
          ...(eventDate ? { eventDate } : {}),
          ...(data.venueId ? { venueId: String(data.venueId) } : {}),
          ...(data.workflowId ? { workflowId: String(data.workflowId) } : {}),
        });
      });
    };
    collect(await db.collection("events").where("customerId", "==", userId).limit(50).get());
    if (byId.size === 0) {
      collect(await db.collection("events").where("userId", "==", userId).limit(50).get());
    }
    return Array.from(byId.values()).sort((a, b) =>
      String(b.eventDate ?? "").localeCompare(String(a.eventDate ?? "")) || a.title.localeCompare(b.title)
    );
  }

  static async deleteDesign(designId: string, user: { uid: string; role?: string }): Promise<void> {
    const existing = await this.getDesign(designId);
    if (!existing) {
      const err: any = new DesignInputError("Design was not found.", "DESIGN_NOT_FOUND");
      err.status = 404;
      throw err;
    }
    if (existing.ownerId !== user.uid && user.role !== "admin") {
      const err: any = new DesignInputError("You do not have permission to delete this design.", "DESIGN_FORBIDDEN");
      err.status = 403;
      throw err;
    }
    await db.collection(DESIGNS).doc(designId).delete();
  }

  // ── Revision history helpers ────────────────────────────────────────────────

  private static async _appendHistory(
    designId: string,
    ownerId: string,
    plan: DesignPlan | StoredDesign,
    label: string,
    operations: any[],
    restoredFrom?: string
  ): Promise<string> {
    const ref = db.collection(REVISIONS).doc();
    const entryId = ref.id;
    const entry: DesignRevisionHistoryEntry = {
      entryId,
      designId,
      ownerId,
      version: plan.version,
      revision: plan.revision,
      label: label.slice(0, 100),
      operations: Array.isArray(operations) ? operations : [],
      snapshot: planSnapshot(plan),
      ...(restoredFrom ? { restoredFrom } : {}),
      createdAt: plan.updatedAt || new Date().toISOString(),
    };
    await ref.set(withoutUndefined(entry));
    return entryId;
  }

  private static async _fetchEntries(designId: string): Promise<DesignRevisionHistoryEntry[]> {
    const snap = await db
      .collection(REVISIONS)
      .where("designId", "==", designId)
      .limit(HISTORY_LIMIT)
      .get();
    const items: DesignRevisionHistoryEntry[] = [];
    snap.forEach((doc: any) => {
      const data = doc.data();
      items.push({ ...data, entryId: doc.id ?? data.entryId });
    });
    return items.sort(
      (a, b) =>
        String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")) ||
        b.version - a.version ||
        b.revision - a.revision
    );
  }

  private static async _ensureBaseline(existing: StoredDesign): Promise<DesignRevisionHistoryEntry[]> {
    let entries = await this._fetchEntries(existing.designId);
    if (entries.length === 0) {
      await this._appendHistory(
        existing.designId,
        existing.ownerId,
        existing,
        "Initial snapshot",
        []
      );
      entries = await this._fetchEntries(existing.designId);
    }
    return entries;
  }
}
