/**
 * Admin-managed Equipment & Kits Library.
 *
 * - Firestore collection: `equipment_items`
 * - AI / layout planner only uses `verified === true && active === true` records.
 * - CSV import is validated row-by-row; invalid rows are reported, never silently dropped.
 */

import { db } from "../../config/firebase";
import { FieldValue } from "firebase-admin/firestore";
import {
  EQUIPMENT_CATEGORY_TEMPLATES,
  EquipmentInput,
  EquipmentItem,
  validateEquipmentInput,
} from "./equipment_catalog";

const COLLECTION = "equipment_items";

export interface EquipmentListFilter {
  verifiedOnly?: boolean;
  activeOnly?: boolean;
  category?: string;
  search?: string;
  vendorId?: string;
  source?: string;
}

export interface CsvImportResult {
  created: EquipmentItem[];
  errors: Array<{ row: number; errors: string[] }>;
  totalRows: number;
}

function docToItem(id: string, data: any): EquipmentItem {
  return {
    equipmentId: id,
    name: data.name,
    category: data.category,
    categoryLabel: data.categoryLabel,
    layer: data.layer,
    footprintWidthM: data.footprintWidthM,
    footprintDepthM: data.footprintDepthM,
    heightM: data.heightM,
    clearanceM: data.clearanceM ?? 0,
    weightKg: data.weightKg ?? null,
    powerDrawW: data.powerDrawW ?? null,
    voltageV: data.voltageV ?? null,
    phase: data.phase ?? null,
    riggingRequired: data.riggingRequired === true,
    indoorOutdoor: data.indoorOutdoor ?? "both",
    unitPricePaise: data.unitPricePaise ?? null,
    vendorId: data.vendorId ?? null,
    verified: data.verified === true,
    active: data.active !== false,
    source: data.source ?? "admin",
    notes: data.notes ?? null,
    tags: Array.isArray(data.tags) ? data.tags : [],
    createdAt: data.createdAt?._seconds ? new Date(data.createdAt._seconds * 1000).toISOString() : data.createdAt ?? undefined,
    updatedAt: data.updatedAt?._seconds ? new Date(data.updatedAt._seconds * 1000).toISOString() : data.updatedAt ?? undefined,
  };
}

export interface CsvImportOptions {
  /** Admin import allows verified/active rows; vendor import forces unverified drafts. */
  isAdmin?: boolean;
  source?: EquipmentItem["source"];
  vendorId?: string;
}

export class EquipmentService {
  static async list(filter: EquipmentListFilter = {}): Promise<EquipmentItem[]> {
    const snap = await db.collection(COLLECTION).get();
    let items: EquipmentItem[] = [];
    snap.forEach((doc: any) => {
      items.push(docToItem(doc.id, doc.data()));
    });

    if (filter.verifiedOnly) items = items.filter((i) => i.verified);
    if (filter.activeOnly) items = items.filter((i) => i.active);
    if (filter.vendorId) {
      items = items.filter((i) => (i.vendorId ?? "") === filter.vendorId);
    }
    if (filter.source) {
      items = items.filter((i) => i.source === filter.source);
    }
    if (filter.category) {
      const cat = filter.category.trim().toLowerCase();
      items = items.filter(
        (i) => i.category.toLowerCase() === cat || (i.categoryLabel ?? "").toLowerCase() === cat
      );
    }
    if (filter.search) {
      const q = filter.search.trim().toLowerCase();
      items = items.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q) ||
          (i.categoryLabel ?? "").toLowerCase().includes(q) ||
          i.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    return items.sort((a, b) => {
      const cat = a.category.localeCompare(b.category);
      return cat !== 0 ? cat : a.name.localeCompare(b.name);
    });
  }

  static async get(id: string): Promise<EquipmentItem | null> {
    const snap = await db.collection(COLLECTION).doc(id).get();
    if (!snap.exists) return null;
    return docToItem(snap.id, snap.data());
  }

  static async create(
    raw: EquipmentInput,
    options: { isAdmin?: boolean; source?: EquipmentItem["source"] } = { isAdmin: true }
  ): Promise<EquipmentItem> {
    const validation = validateEquipmentInput(
      { ...raw, source: options.source ?? raw.source ?? "admin" },
      { isAdmin: options.isAdmin !== false }
    );
    if (!validation.valid || !validation.item) {
      const err: any = new Error(validation.errors.join(" "));
      err.status = 400;
      err.code = "EQUIPMENT_INVALID";
      err.errors = validation.errors;
      throw err;
    }
    const ref = db.collection(COLLECTION).doc();
    const now = FieldValue.serverTimestamp();
    const data = {
      ...validation.item,
      createdAt: now,
      updatedAt: now,
    };
    await ref.set(data);
    return docToItem(ref.id, {
      ...data,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  static async update(
    id: string,
    patch: EquipmentInput,
    options: { isAdmin?: boolean } = { isAdmin: true }
  ): Promise<EquipmentItem | null> {
    const existing = await this.get(id);
    if (!existing) return null;

    const merged: EquipmentInput = {
      name: patch.name !== undefined ? patch.name : existing.name,
      category: patch.category !== undefined ? patch.category : existing.category,
      categoryLabel: patch.categoryLabel !== undefined ? patch.categoryLabel : existing.categoryLabel,
      layer: patch.layer !== undefined ? patch.layer : existing.layer,
      footprintWidthM:
        patch.footprintWidthM !== undefined ? patch.footprintWidthM : existing.footprintWidthM,
      footprintDepthM:
        patch.footprintDepthM !== undefined ? patch.footprintDepthM : existing.footprintDepthM,
      heightM: patch.heightM !== undefined ? patch.heightM : existing.heightM,
      clearanceM: patch.clearanceM !== undefined ? patch.clearanceM : existing.clearanceM,
      weightKg: patch.weightKg !== undefined ? patch.weightKg : existing.weightKg,
      powerDrawW: patch.powerDrawW !== undefined ? patch.powerDrawW : existing.powerDrawW,
      voltageV: patch.voltageV !== undefined ? patch.voltageV : existing.voltageV,
      phase: patch.phase !== undefined ? patch.phase : existing.phase,
      riggingRequired:
        patch.riggingRequired !== undefined ? patch.riggingRequired : existing.riggingRequired,
      indoorOutdoor:
        patch.indoorOutdoor !== undefined ? patch.indoorOutdoor : existing.indoorOutdoor,
      unitPricePaise:
        patch.unitPricePaise !== undefined ? patch.unitPricePaise : existing.unitPricePaise,
      vendorId: patch.vendorId !== undefined ? patch.vendorId : existing.vendorId,
      verified: patch.verified !== undefined ? patch.verified : existing.verified,
      active: patch.active !== undefined ? patch.active : existing.active,
      source: patch.source !== undefined ? patch.source : existing.source,
      notes: patch.notes !== undefined ? patch.notes : existing.notes,
      tags: patch.tags !== undefined ? patch.tags : existing.tags,
    };

    const validation = validateEquipmentInput(merged, { isAdmin: options.isAdmin !== false });
    if (!validation.valid || !validation.item) {
      const err: any = new Error(validation.errors.join(" "));
      err.status = 400;
      err.code = "EQUIPMENT_INVALID";
      err.errors = validation.errors;
      throw err;
    }

    await db
      .collection(COLLECTION)
      .doc(id)
      .update({
        ...validation.item,
        updatedAt: FieldValue.serverTimestamp(),
      });

    return this.get(id);
  }

  static async remove(id: string): Promise<boolean> {
    const existing = await this.get(id);
    if (!existing) return false;
    await db.collection(COLLECTION).doc(id).delete();
    return true;
  }

  static async importCsv(csvText: string, options: CsvImportOptions = {}): Promise<CsvImportResult> {
    const isAdmin = options.isAdmin !== false;
    const csvSafeText = (value: string | undefined): string | undefined => {
      if (!value) return value;
      const trimmed = value.trim();
      // Neutralise spreadsheet formula triggers in imported labels/notes.
      return /^[=+\-@]/.test(trimmed) ? `'${trimmed}` : value;
    };
    const rows = parseCsv(csvText);
    if (rows.length === 0) {
      const err: any = new Error("CSV is empty. Add a header row and at least one equipment row.");
      err.status = 400;
      err.code = "CSV_EMPTY";
      throw err;
    }
    const headers = rows[0].map((h) => normalizeHeader(h));
    if (!headers.includes("name") || !headers.includes("category")) {
      const err: any = new Error("CSV header must include at least: name, category.");
      err.status = 400;
      err.code = "CSV_HEADER_INVALID";
      throw err;
    }

    const created: EquipmentItem[] = [];
    const errors: Array<{ row: number; errors: string[] }> = [];
    const dataRows = rows.slice(1).filter((r) => r.some((cell) => cell.trim() !== ""));
    if (dataRows.length > 500) {
      const err: any = new Error("CSV has too many rows for one import (maximum 500). Split into smaller batches.");
      err.status = 413;
      err.code = "CSV_TOO_MANY_ROWS";
      throw err;
    }

    for (let i = 0; i < dataRows.length; i++) {
      const rowNum = i + 2; // 1-based including header
      const values: Record<string, string> = {};
      headers.forEach((h, idx) => {
        values[h] = (dataRows[i][idx] ?? "").trim();
      });

      const raw: Record<string, any> = {
        name: csvSafeText(values.name),
        category: values.category,
        categoryLabel: csvSafeText(values.categorylabel) || undefined,
        layer: values.layer || undefined,
        footprintWidthM: values.footprintwidthm,
        footprintDepthM: values.footprintdepthm,
        heightM: values.heightm || undefined,
        clearanceM: values.clearancem || undefined,
        weightKg: values.weightkg || undefined,
        powerDrawW: values.powerdraww || undefined,
        voltageV: values.voltagev || undefined,
        phase: values.phase || undefined,
        riggingRequired: parseBool(values.riggingrequired),
        indoorOutdoor: values.indooroutdoor || undefined,
        vendorId: options.vendorId ?? (values.vendorid || undefined),
        notes: csvSafeText(values.notes) || undefined,
        tags: values.tags
          ? values.tags.split(/[;|]/).map((t) => csvSafeText(t.trim()) || "").filter(Boolean)
          : undefined,
        active: isAdmin ? (values.active === "" ? true : parseBool(values.active)) : false,
        source: options.source ?? "import",
        verified: isAdmin ? (values.verified === "" ? true : parseBool(values.verified)) : false,
      };
      if (!isAdmin) raw.vendorId = options.vendorId;

      if (values.unitpriceinr !== undefined && values.unitpriceinr !== "") {
        const inr = Number(values.unitpriceinr);
        if (Number.isFinite(inr) && inr >= 0) raw.unitPricePaise = Math.round(inr * 100);
      } else if (values.unitpricepaise !== undefined && values.unitpricepaise !== "") {
        raw.unitPricePaise = values.unitpricepaise;
      }

      const validation = validateEquipmentInput(raw as EquipmentInput, { isAdmin });
      if (!validation.valid || !validation.item) {
        errors.push({ row: rowNum, errors: validation.errors });
        continue;
      }

      try {
        const ref = db.collection(COLLECTION).doc();
        const now = FieldValue.serverTimestamp();
        const data = {
          ...validation.item,
          source: options.source ?? "import",
          verified: isAdmin ? validation.item.verified : false,
          active: isAdmin ? validation.item.active : false,
          ...(options.vendorId ? { vendorId: options.vendorId } : {}),
          createdAt: now,
          updatedAt: now,
        };
        await ref.set(data);
        created.push(
          docToItem(ref.id, {
            ...data,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          })
        );
      } catch (err: any) {
        errors.push({ row: rowNum, errors: [err?.message ?? "Failed to save row."] });
      }
    }

    return { created, errors, totalRows: dataRows.length };
  }
}

export function equipmentTemplateList() {
  return EQUIPMENT_CATEGORY_TEMPLATES;
}

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[\s_-]+/g, "");
}

function parseBool(raw: string | undefined): boolean | undefined {
  if (raw === undefined || raw === "") return undefined;
  const v = raw.toLowerCase();
  if (["true", "yes", "y", "1"].includes(v)) return true;
  if (["false", "no", "n", "0"].includes(v)) return false;
  return undefined;
}

/** Minimal RFC-4180-style CSV parser (handles quotes, escaped quotes and newlines). */
export function parseCsv(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && input[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    if (row.some((c) => c.trim() !== "")) rows.push(row);
  }
  return rows;
}
