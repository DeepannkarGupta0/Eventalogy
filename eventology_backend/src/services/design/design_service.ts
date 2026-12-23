/**
 * Design persistence + orchestration service.
 *
 * Resolves venue technical profiles and the verified Admin Equipment Library,
 * generates deterministic 2D plans, stores versioned designs and applies revisions.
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
  extractRoomFromVenue,
  generateDesignPlan,
} from "./design_planner";
import { EquipmentItem } from "./equipment_catalog";
import { EquipmentService } from "./equipment_service";

const DESIGNS = "event_designs";

export interface StoredDesign extends DesignPlan {
  designId: string;
  ownerId: string;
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

    const plan = generateDesignPlan(request);
    plan.workflowId = asOptionalString(rawBody.workflowId);
    plan.eventId = asOptionalString(rawBody.eventId);
    return { plan, request };
  }

  static async generateAndSave(
    ownerId: string,
    rawBody: RawDesignRequest
  ): Promise<StoredDesign> {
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
    return record;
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

  static async reviseDesign(
    designId: string,
    user: { uid: string; role?: string },
    operations: DesignRevisionOperation[]
  ): Promise<StoredDesign> {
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
    const equipmentLibrary: EquipmentItem[] = await EquipmentService.list({
      verifiedOnly: true,
      activeOnly: true,
    });
    const basePlan: DesignPlan = { ...existing };
    const next = applyDesignRevision(basePlan, operations, { equipmentLibrary });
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
    return record;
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
}
