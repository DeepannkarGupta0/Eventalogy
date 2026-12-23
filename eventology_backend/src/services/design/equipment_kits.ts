/**
 * Equipment Kits / Packages: bundles of verified library items
 * (e.g. "Banquet table + 8 chairs", "PA package").
 *
 * Stored in Firestore `equipment_kits`. Admin-managed; planners/AI may only
 * use verified + active kits whose referenced items are all verified + active.
 */

import { db } from "../../config/firebase";
import { EquipmentService } from "./equipment_service";
import { EquipmentItem } from "./equipment_catalog";

export interface EquipmentKitItem {
  equipmentId: string;
  quantity: number;
}

export interface EquipmentKit {
  kitId: string;
  name: string;
  description: string | null;
  items: EquipmentKitItem[];
  verified: boolean;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface EquipmentKitInput {
  name?: unknown;
  description?: unknown;
  items?: unknown;
  verified?: unknown;
  active?: unknown;
}

export type ValidatedKit = Omit<EquipmentKit, "kitId" | "createdAt" | "updatedAt">;

const COLLECTION = "equipment_kits";

function normalizeItems(
  raw: unknown
): { items: EquipmentKitItem[]; errors: string[] } {
  const errors: string[] = [];
  if (!Array.isArray(raw) || raw.length === 0) {
    return { items: [], errors: ["At least one equipment item is required in a kit."] };
  }
  if (raw.length > 50) {
    return { items: [], errors: ["A kit can contain at most 50 equipment rows."] };
  }
  const byId = new Map<string, number>();
  for (let i = 0; i < raw.length; i++) {
    const entry = raw[i];
    if (!entry || typeof entry !== "object") {
      errors.push(`Kit item ${i + 1} is invalid.`);
      continue;
    }
    const id = typeof (entry as any).equipmentId === "string" ? (entry as any).equipmentId.trim() : "";
    const qtyRaw = (entry as any).quantity;
    const qty = typeof qtyRaw === "number" ? qtyRaw : Number(qtyRaw);
    if (!id) {
      errors.push(`Kit item ${i + 1} is missing equipmentId.`);
      continue;
    }
    if (!Number.isFinite(qty) || qty < 1 || qty > 1000 || Math.floor(qty) !== qty) {
      errors.push(`Kit item "${id}" quantity must be a whole number between 1 and 1000.`);
      continue;
    }
    byId.set(id, (byId.get(id) ?? 0) + qty);
  }
  const items = Array.from(byId.entries()).map(([equipmentId, quantity]) => ({
    equipmentId,
    quantity,
  }));
  for (const item of items) {
    if (item.quantity > 1000) {
      errors.push(`Kit item "${item.equipmentId}" total quantity exceeds 1000.`);
    }
  }
  return { items, errors };
}

export function validateKitInput(
  raw: EquipmentKitInput,
  options: { isAdmin?: boolean } = {}
): { valid: boolean; errors: string[]; item: ValidatedKit | null } {
  const errors: string[] = [];
  const name = typeof raw.name === "string" ? raw.name.trim().slice(0, 140) : "";
  if (name.length < 2) errors.push("Kit name is required (at least 2 characters).");
  const description =
    typeof raw.description === "string" && raw.description.trim()
      ? raw.description.trim().slice(0, 1000)
      : null;
  const { items, errors: itemErrors } = normalizeItems(raw.items);
  errors.push(...itemErrors);
  const verified = options.isAdmin === false ? false : raw.verified !== false;
  const active = raw.active === undefined ? true : raw.active === true;
  if (errors.length > 0) return { valid: false, errors, item: null };
  return {
    valid: true,
    errors: [],
    item: { name, description, items, verified, active },
  };
}

function docToKit(id: string, data: any): EquipmentKit {
  return {
    kitId: id,
    name: data.name,
    description: data.description ?? null,
    items: Array.isArray(data.items) ? data.items : [],
    verified: data.verified === true,
    active: data.active !== false,
    createdAt:
      data.createdAt?._seconds
        ? new Date(data.createdAt._seconds * 1000).toISOString()
        : data.createdAt,
    updatedAt:
      data.updatedAt?._seconds
        ? new Date(data.updatedAt._seconds * 1000).toISOString()
        : data.updatedAt,
  };
}

export class EquipmentKitService {
  static async list(
    filter: { verifiedOnly?: boolean; activeOnly?: boolean } = {}
  ): Promise<EquipmentKit[]> {
    const snap = await db.collection(COLLECTION).get();
    let kits: EquipmentKit[] = [];
    snap.forEach((doc: any) => {
      kits.push(docToKit(doc.id, doc.data()));
    });
    if (filter.verifiedOnly) kits = kits.filter((k) => k.verified);
    if (filter.activeOnly) kits = kits.filter((k) => k.active);
    return kits.sort((a, b) => a.name.localeCompare(b.name));
  }

  static async get(kitId: string): Promise<EquipmentKit | null> {
    const snap = await db.collection(COLLECTION).doc(kitId).get();
    if (!snap.exists) return null;
    return docToKit(snap.id, snap.data());
  }

  private static async validateEquippedItems(items: EquipmentKitItem[]): Promise<string[]> {
    const errors: string[] = [];
    for (const line of items) {
      const item = await EquipmentService.get(line.equipmentId);
      if (!item) {
        errors.push(`Equipment "${line.equipmentId}" was not found in the library.`);
      } else if (!item.verified || !item.active) {
        errors.push(`Equipment "${item.name}" must be verified and active before it can be in a kit.`);
      }
    }
    return errors;
  }

  static async create(
    raw: EquipmentKitInput,
    options: { isAdmin?: boolean } = { isAdmin: true }
  ): Promise<EquipmentKit> {
    const validation = validateKitInput(raw, options);
    if (!validation.valid || !validation.item) {
      const err: any = new Error(validation.errors.join(" "));
      err.status = 400;
      err.code = "KIT_INVALID";
      err.errors = validation.errors;
      throw err;
    }
    const itemErrors = await this.validateEquippedItems(validation.item.items);
    if (itemErrors.length > 0) {
      const err: any = new Error(itemErrors.join(" "));
      err.status = 400;
      err.code = "KIT_ITEM_INVALID";
      err.errors = itemErrors;
      throw err;
    }
    const ref = db.collection(COLLECTION).doc();
    const now = new Date().toISOString();
    const data = { ...validation.item, createdAt: now, updatedAt: now };
    await ref.set(data);
    return docToKit(ref.id, data);
  }

  static async update(
    kitId: string,
    patch: EquipmentKitInput,
    options: { isAdmin?: boolean } = { isAdmin: true }
  ): Promise<EquipmentKit | null> {
    const existing = await this.get(kitId);
    if (!existing) return null;
    const merged: EquipmentKitInput = {
      name: patch.name !== undefined ? patch.name : existing.name,
      description: patch.description !== undefined ? patch.description : existing.description,
      items: patch.items !== undefined ? patch.items : existing.items,
      verified: patch.verified !== undefined ? patch.verified : existing.verified,
      active: patch.active !== undefined ? patch.active : existing.active,
    };
    const validation = validateKitInput(merged, options);
    if (!validation.valid || !validation.item) {
      const err: any = new Error(validation.errors.join(" "));
      err.status = 400;
      err.code = "KIT_INVALID";
      err.errors = validation.errors;
      throw err;
    }
    const itemErrors = await this.validateEquippedItems(validation.item.items);
    if (itemErrors.length > 0) {
      const err: any = new Error(itemErrors.join(" "));
      err.status = 400;
      err.code = "KIT_ITEM_INVALID";
      err.errors = itemErrors;
      throw err;
    }
    const now = new Date().toISOString();
    await db
      .collection(COLLECTION)
      .doc(kitId)
      .update({ ...validation.item, updatedAt: now });
    return {
      ...existing,
      ...validation.item,
      kitId,
      updatedAt: now,
    };
  }

  static async remove(kitId: string): Promise<boolean> {
    const existing = await this.get(kitId);
    if (!existing) return false;
    await db.collection(COLLECTION).doc(kitId).delete();
    return true;
  }

  static async catalog(): Promise<
    Array<{
      kitId: string;
      name: string;
      description: string | null;
      items: Array<{
        equipmentId: string;
        quantity: number;
        name?: string;
        category?: string;
        footprintWidthM?: number;
        footprintDepthM?: number;
        heightM?: number;
        unitPricePaise?: number | null;
      }>;
      totalPricePaise: number | null;
      hasUnpricedItems: boolean;
    }>
  > {
    const kits = await this.list({ verifiedOnly: true, activeOnly: true });
    const equipment = await EquipmentService.list({ verifiedOnly: true, activeOnly: true });
    const byId = new Map<string, EquipmentItem>(equipment.map((e) => [e.equipmentId, e]));
    const result: Array<{
      kitId: string;
      name: string;
      description: string | null;
      items: Array<{
        equipmentId: string;
        quantity: number;
        name?: string;
        category?: string;
        footprintWidthM?: number;
        footprintDepthM?: number;
        heightM?: number;
        unitPricePaise?: number | null;
      }>;
      totalPricePaise: number | null;
      hasUnpricedItems: boolean;
    }> = [];
    for (const kit of kits) {
      if (kit.items.length === 0) continue;
      let allAvailable = true;
      let allPriced = true;
      let total = 0;
      const items = kit.items.map((line) => {
        const equip = byId.get(line.equipmentId);
        if (!equip) {
          allAvailable = false;
          allPriced = false;
          return { equipmentId: line.equipmentId, quantity: line.quantity };
        }
        if (equip.unitPricePaise === null || equip.unitPricePaise === undefined) {
          allPriced = false;
        } else {
          total += equip.unitPricePaise * line.quantity;
        }
        return {
          equipmentId: line.equipmentId,
          quantity: line.quantity,
          name: equip.name,
          category: equip.category,
          footprintWidthM: equip.footprintWidthM,
          footprintDepthM: equip.footprintDepthM,
          heightM: equip.heightM,
          unitPricePaise: equip.unitPricePaise ?? null,
        };
      });
      if (!allAvailable) continue;
      result.push({
        kitId: kit.kitId,
        name: kit.name,
        description: kit.description,
        items,
        totalPricePaise: allPriced ? total : null,
        hasUnpricedItems: !allPriced,
      });
    }
    return result;
  }
}
