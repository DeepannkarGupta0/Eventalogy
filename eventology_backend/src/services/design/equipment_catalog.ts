/**
 * Equipment & Kits catalog types + category templates.
 * Admin-managed equipment library used by 2D/3D space planning and BOM generation.
 */

export type EquipmentLayer =
  | "stage"
  | "seating"
  | "foh"
  | "decor"
  | "catering"
  | "equipment"
  | "power"
  | "rigging";

export interface EquipmentCategoryTemplate {
  key: string;
  label: string;
  layer: EquipmentLayer;
  defaultWidthM?: number;
  defaultDepthM?: number;
  defaultHeightM?: number;
  defaultClearanceM?: number;
  defaultWeightKg?: number;
  defaultPowerDrawW?: number;
  riggingRequired?: boolean;
}

export const EQUIPMENT_CATEGORY_TEMPLATES: EquipmentCategoryTemplate[] = [
  { key: "speaker", label: "Speaker", layer: "equipment", defaultWidthM: 0.8, defaultDepthM: 0.6, defaultHeightM: 1.2, defaultClearanceM: 0.5, defaultWeightKg: 35, defaultPowerDrawW: 800, riggingRequired: false },
  { key: "subwoofer", label: "Subwoofer", layer: "equipment", defaultWidthM: 0.8, defaultDepthM: 0.8, defaultHeightM: 1.0, defaultClearanceM: 0.5, defaultWeightKg: 60, defaultPowerDrawW: 1200, riggingRequired: false },
  { key: "lighting_fixture", label: "Lighting Fixture", layer: "equipment", defaultWidthM: 0.4, defaultDepthM: 0.4, defaultHeightM: 0.45, defaultClearanceM: 0.2, defaultWeightKg: 12, defaultPowerDrawW: 300, riggingRequired: true },
  { key: "truss", label: "Truss Section", layer: "rigging", defaultWidthM: 3.0, defaultDepthM: 0.4, defaultHeightM: 0.4, defaultClearanceM: 0.3, defaultWeightKg: 45, riggingRequired: true },
  { key: "led_panel", label: "LED Wall Panel", layer: "stage", defaultWidthM: 1.0, defaultDepthM: 0.2, defaultHeightM: 1.0, defaultClearanceM: 0.3, defaultWeightKg: 18, defaultPowerDrawW: 250, riggingRequired: true },
  { key: "stage_riser", label: "Stage Riser", layer: "stage", defaultWidthM: 2.0, defaultDepthM: 1.0, defaultHeightM: 0.6, defaultClearanceM: 0.3, defaultWeightKg: 80 },
  { key: "round_table", label: "Round Table", layer: "seating", defaultWidthM: 1.8, defaultDepthM: 1.8, defaultHeightM: 0.75, defaultClearanceM: 0.6, defaultWeightKg: 30 },
  { key: "cabaret_table", label: "Cabaret Table", layer: "seating", defaultWidthM: 1.5, defaultDepthM: 1.5, defaultHeightM: 0.75, defaultClearanceM: 0.6, defaultWeightKg: 24 },
  { key: "cocktail_table", label: "Cocktail Highboy Table", layer: "seating", defaultWidthM: 0.8, defaultDepthM: 0.8, defaultHeightM: 1.05, defaultClearanceM: 0.45, defaultWeightKg: 14 },
  { key: "classroom_table", label: "Classroom / Training Table", layer: "seating", defaultWidthM: 1.8, defaultDepthM: 0.5, defaultHeightM: 0.75, defaultClearanceM: 0.25, defaultWeightKg: 20 },
  { key: "exhibition_booth", label: "Exhibition Booth", layer: "equipment", defaultWidthM: 3.0, defaultDepthM: 3.0, defaultHeightM: 2.5, defaultClearanceM: 0.75, defaultWeightKg: 40 },
  { key: "chair", label: "Chair", layer: "seating", defaultWidthM: 0.5, defaultDepthM: 0.5, defaultHeightM: 0.9, defaultClearanceM: 0.1, defaultWeightKg: 5 },
  { key: "sofa", label: "Sofa / Lounge Seating", layer: "seating", defaultWidthM: 2.0, defaultDepthM: 0.85, defaultHeightM: 0.8, defaultClearanceM: 0.4, defaultWeightKg: 70 },
  { key: "bar_counter", label: "Bar Counter", layer: "catering", defaultWidthM: 2.5, defaultDepthM: 0.8, defaultHeightM: 1.1, defaultClearanceM: 0.8, defaultWeightKg: 120 },
  { key: "buffet_counter", label: "Buffet Counter", layer: "catering", defaultWidthM: 3.0, defaultDepthM: 0.9, defaultHeightM: 0.9, defaultClearanceM: 1.2, defaultWeightKg: 150 },
  { key: "foh_desk", label: "FOH Control Desk", layer: "foh", defaultWidthM: 3.0, defaultDepthM: 1.5, defaultHeightM: 1.0, defaultClearanceM: 0.6, defaultWeightKg: 60, defaultPowerDrawW: 1500 },
  { key: "power_distro", label: "Power Distribution Box", layer: "power", defaultWidthM: 0.6, defaultDepthM: 0.5, defaultHeightM: 0.7, defaultClearanceM: 0.8, defaultWeightKg: 40, defaultPowerDrawW: 0, riggingRequired: false },
  { key: "decor_piece", label: "Décor / Set Piece", layer: "decor", defaultWidthM: 1.0, defaultDepthM: 0.6, defaultHeightM: 1.5, defaultClearanceM: 0.4, defaultWeightKg: 25 },
];

export interface EquipmentItem {
  equipmentId: string;
  name: string;
  category: string;
  categoryLabel?: string;
  layer: EquipmentLayer;
  footprintWidthM: number;
  footprintDepthM: number;
  heightM: number;
  clearanceM: number;
  weightKg?: number | null;
  powerDrawW?: number | null;
  voltageV?: number | null;
  phase?: string | null;
  riggingRequired: boolean;
  indoorOutdoor: "indoor" | "outdoor" | "both";
  unitPricePaise?: number | null;
  vendorId?: string | null;
  verified: boolean;
  active: boolean;
  source: "admin" | "vendor" | "ai_draft" | "import";
  notes?: string | null;
  tags: string[];
  createdAt?: any;
  updatedAt?: any;
}

export interface EquipmentInput {
  name?: unknown;
  category?: unknown;
  categoryLabel?: unknown;
  layer?: unknown;
  footprintWidthM?: unknown;
  footprintDepthM?: unknown;
  heightM?: unknown;
  clearanceM?: unknown;
  weightKg?: unknown;
  powerDrawW?: unknown;
  voltageV?: unknown;
  phase?: unknown;
  riggingRequired?: unknown;
  indoorOutdoor?: unknown;
  unitPricePaise?: unknown;
  vendorId?: unknown;
  verified?: unknown;
  active?: unknown;
  source?: unknown;
  notes?: unknown;
  tags?: unknown;
}

const VALID_LAYERS: EquipmentLayer[] = ["stage", "seating", "foh", "decor", "catering", "equipment", "power", "rigging"];

function positiveNumber(raw: unknown): number | null {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() ? Number(raw) : NaN;
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 1000) / 1000;
}

function nonNegativeNumber(raw: unknown): number | null {
  if (raw === undefined || raw === null || raw === "") return null;
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100) / 100;
}

export function validateEquipmentInput(
  raw: EquipmentInput,
  options: { isAdmin?: boolean } = {}
): { valid: boolean; errors: string[]; item: Omit<EquipmentItem, "equipmentId" | "createdAt" | "updatedAt"> | null } {
  const errors: string[] = [];
  const name = typeof raw.name === "string" ? raw.name.trim().slice(0, 160) : "";
  if (name.length < 2) errors.push("Name is required (at least 2 characters).");

  const rawCategory = typeof raw.category === "string" ? raw.category.trim().slice(0, 80) : "";
  const template = EQUIPMENT_CATEGORY_TEMPLATES.find(
    (t) => t.key.toLowerCase() === rawCategory.toLowerCase() || t.label.toLowerCase() === rawCategory.toLowerCase()
  );
  if (!rawCategory) errors.push("Category is required.");

  const width = positiveNumber(raw.footprintWidthM);
  const depth = positiveNumber(raw.footprintDepthM);
  const height = positiveNumber(raw.heightM) ?? template?.defaultHeightM;
  if (width === null) errors.push("footprintWidthM must be a positive number (metres).");
  if (depth === null) errors.push("footprintDepthM must be a positive number (metres).");
  if (height === null) errors.push("heightM must be a positive number (metres).");
  if (width !== null && width > 100) errors.push("footprintWidthM is unrealistically large (>100m).");
  if (depth !== null && depth > 100) errors.push("footprintDepthM is unrealistically large (>100m).");

  const clearanceRaw = raw.clearanceM === undefined || raw.clearanceM === null || raw.clearanceM === ""
    ? template?.defaultClearanceM ?? 0
    : nonNegativeNumber(raw.clearanceM);
  if (clearanceRaw === null) errors.push("clearanceM must be zero or a positive number.");

  const layerRaw = typeof raw.layer === "string" ? (raw.layer as EquipmentLayer) : template?.layer ?? "equipment";
  if (!VALID_LAYERS.includes(layerRaw)) {
    errors.push(`layer must be one of: ${VALID_LAYERS.join(", ")}`);
  }

  const indoorRaw = typeof raw.indoorOutdoor === "string" ? raw.indoorOutdoor.toLowerCase() : "both";
  const indoorOutdoor = ["indoor", "outdoor", "both"].includes(indoorRaw)
    ? (indoorRaw as EquipmentItem["indoorOutdoor"])
    : "both";

  const sourceRaw = typeof raw.source === "string" ? raw.source : "admin";
  const source = ["admin", "vendor", "ai_draft", "import"].includes(sourceRaw)
    ? (sourceRaw as EquipmentItem["source"])
    : "admin";

  const tags = Array.isArray(raw.tags)
    ? [...new Set(raw.tags.filter((t) => typeof t === "string").map((t) => t.trim()).filter(Boolean))].slice(0, 20)
    : [];

  const weightRaw = raw.weightKg === undefined || raw.weightKg === null || raw.weightKg === ""
    ? template?.defaultWeightKg ?? null
    : nonNegativeNumber(raw.weightKg);
  const powerRaw = raw.powerDrawW === undefined || raw.powerDrawW === null || raw.powerDrawW === ""
    ? template?.defaultPowerDrawW ?? null
    : nonNegativeNumber(raw.powerDrawW);
  const voltageRaw = raw.voltageV === undefined || raw.voltageV === null || raw.voltageV === ""
    ? null
    : nonNegativeNumber(raw.voltageV);
  if (weightRaw === null && raw.weightKg !== undefined && raw.weightKg !== null && raw.weightKg !== "") {
    errors.push("weightKg must be zero or a positive number.");
  }
  if (powerRaw === null && raw.powerDrawW !== undefined && raw.powerDrawW !== null && raw.powerDrawW !== "") {
    errors.push("powerDrawW must be zero or a positive number.");
  }
  if (voltageRaw === null && raw.voltageV !== undefined && raw.voltageV !== null && raw.voltageV !== "") {
    errors.push("voltageV must be zero or a positive number.");
  }
  const priceRaw = raw.unitPricePaise === undefined || raw.unitPricePaise === null || raw.unitPricePaise === ""
    ? null
    : nonNegativeNumber(raw.unitPricePaise);
  if (priceRaw === null && raw.unitPricePaise !== undefined && raw.unitPricePaise !== null && raw.unitPricePaise !== "") {
    errors.push("unitPricePaise must be zero or a positive number.");
  }

  const verified = options.isAdmin === false ? false : raw.verified !== false;
  const active = raw.active === undefined ? true : raw.active === true;

  if (errors.length > 0 || width === null || depth === null || height === null || clearanceRaw === null) {
    return { valid: false, errors, item: null };
  }

  const item: Omit<EquipmentItem, "equipmentId" | "createdAt" | "updatedAt"> = {
    name,
    category: template?.key ?? rawCategory,
    categoryLabel: typeof raw.categoryLabel === "string" && raw.categoryLabel.trim()
      ? raw.categoryLabel.trim().slice(0, 120)
      : template?.label ?? rawCategory,
    layer: layerRaw,
    footprintWidthM: width,
    footprintDepthM: depth,
    heightM: height,
    clearanceM: clearanceRaw,
    weightKg: weightRaw,
    powerDrawW: powerRaw,
    voltageV: voltageRaw,
    phase: typeof raw.phase === "string" ? raw.phase.trim().slice(0, 30) : null,
    riggingRequired: raw.riggingRequired === true || (raw.riggingRequired === undefined && template?.riggingRequired === true),
    indoorOutdoor,
    unitPricePaise: priceRaw === null ? null : Math.round(priceRaw),
    vendorId: typeof raw.vendorId === "string" && raw.vendorId.trim() ? raw.vendorId.trim().slice(0, 120) : null,
    verified,
    active,
    source,
    notes: typeof raw.notes === "string" && raw.notes.trim() ? raw.notes.trim().slice(0, 1000) : null,
    tags,
  };
  return { valid: true, errors: [], item };
}
