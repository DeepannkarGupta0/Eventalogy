/**
 * Deterministic 2D Space Planner for Eventalogy.
 *
 * The AI proposes event type, guest count, layout mode and room data.
 * This module owns all geometry: stage, seating, aisles, exits, capacity,
 * collisions and BOM derivation. No LLM calls, no invented dimensions.
 *
 * Units: metres. Origin: top-left of room (0,0).
 * x runs left-right (0..widthM), y runs top-bottom (0..lengthM).
 */

import {
  CanonicalEventType,
  DESIGN_PLAN_DISCLAIMER,
  DesignAisle,
  DesignBomLine,
  DesignExit,
  DesignExitInput,
  DesignInputError,
  DesignIssue,
  DesignObject,
  DesignPlan,
  DesignPlanRequest,
  DesignRect,
  DesignRevisionOperation,
  DesignRoomInput,
  DesignValidation,
} from "./design_types";
import type { EquipmentItem } from "./equipment_catalog";

export const DESIGN_PLAN_SCHEMA_VERSION = "EVENT-DESIGN-2026-V1" as const;
export const DESIGN_PLAN_GENERATED_BY = "deterministic-space-planner-v1";

const EVENT_LABELS: Record<CanonicalEventType, string> = {
  wedding: "Wedding",
  corporate_conference: "Corporate Conference",
  birthday: "Birthday / Private Party",
};

const DEFAULT_CEILING_M = 3.5;
const CELL_GAP_M = 1.2;
const SIDE_AISLE_M = 1.2;
const CROSS_AISLE_M = 1.2;
const REAR_AISLE_M = 1.2;
const MIN_AISLE_WIDTH_M = 1.0;

export function normalizeEventType(raw: unknown): CanonicalEventType {
  if (typeof raw !== "string" || !raw.trim()) {
    throw new DesignInputError("eventType is required. Supported: wedding, corporate_conference, birthday.");
  }
  const v = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (["wedding", "shaadi", "marriage", "reception"].includes(v)) return "wedding";
  if (
    ["corporate_conference", "conference", "corporate", "corporate_event", "summit", "seminar"].includes(v)
  ) {
    return "corporate_conference";
  }
  if (["birthday", "birthday_party", "private_party", "party", "anniversary"].includes(v)) {
    return "birthday";
  }
  throw new DesignInputError(
    `Unsupported eventType "${raw}". Currently supported: wedding, corporate_conference, birthday.`
  );
}

export type NormalizedLayoutMode =
  | "banquet"
  | "theatre"
  | "cabaret"
  | "classroom"
  | "cocktail"
  | "exhibition";

export function normalizeLayoutMode(
  raw: unknown,
  eventType: CanonicalEventType
): NormalizedLayoutMode {
  const fallback: NormalizedLayoutMode = eventType === "corporate_conference" ? "theatre" : "banquet";
  if (raw === undefined || raw === null || raw === "") return fallback;
  if (typeof raw !== "string") throw new DesignInputError("layoutMode must be a string.");
  const v = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (["banquet", "rounds", "round_tables", "dinner", "gala"].includes(v)) return "banquet";
  if (["theatre", "theater", "auditorium", "rows"].includes(v)) return "theatre";
  if (["cabaret", "cabaret_rounds"].includes(v)) return "cabaret";
  if (["classroom", "class", "training", "training_tables"].includes(v)) return "classroom";
  if (["cocktail", "standing", "reception", "cocktail_standing"].includes(v)) return "cocktail";
  if (["exhibition", "expo", "booths"].includes(v)) return "exhibition";
  throw new DesignInputError(
    `Unsupported layoutMode "${raw}". Supported: banquet, theatre, cabaret, classroom, cocktail, exhibition.`
  );
}

function positive(raw: unknown, label: string): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() ? Number(raw) : NaN;
  if (!Number.isFinite(n) || n <= 0) throw new DesignInputError(`${label} must be a positive number.`);
  return Math.round(n * 1000) / 1000;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function rectForObject(o: DesignObject): DesignRect {
  return {
    x: round(o.x - o.width / 2),
    y: round(o.y - o.depth / 2),
    width: o.width,
    depth: o.depth,
  };
}

function rectsOverlap(a: DesignRect, b: DesignRect, epsilon = 0.001): boolean {
  return (
    a.x < b.x + b.width - epsilon &&
    a.x + a.width > b.x + epsilon &&
    a.y < b.y + b.depth - epsilon &&
    a.y + a.depth > b.y + epsilon
  );
}

function findEquipment(
  library: EquipmentItem[] | undefined,
  category: string
): EquipmentItem | undefined {
  if (!library || library.length === 0) return undefined;
  return library
    .filter(
      (e) =>
        e.verified === true &&
        e.active === true &&
        e.category.toLowerCase() === category.toLowerCase()
    )
    .sort((a, b) => a.name.localeCompare(b.name) || a.equipmentId.localeCompare(b.equipmentId))[0];
}

function makeExit(
  input: DesignExitInput,
  index: number,
  widthM: number,
  lengthM: number,
  source: "venue" | "assumed"
): DesignExit {
  const defaults: Array<DesignExit["wall"]> = ["south", "east", "west", "north"];
  const wall = input.wall ?? defaults[index % defaults.length];
  const defaultWidth = 2.0;
  const width = input.widthM !== undefined ? Number(input.widthM) : defaultWidth;
  const safeWidth = Number.isFinite(width) && width > 0 ? round(width) : defaultWidth;
  const wallLength = wall === "north" || wall === "south" ? widthM : lengthM;
  const defaultPos = wallLength / 2;
  const pos = input.positionM !== undefined ? Number(input.positionM) : defaultPos;
  const safePos = Number.isFinite(pos) ? clamp(round(pos), 0, wallLength) : defaultPos;
  const label = (input.label ?? `${wall[0].toUpperCase()}${wall.slice(1)} Exit`).trim().slice(0, 80);
  const clearanceDepth = 1.0;
  let clearanceZone: DesignRect;
  if (wall === "south") {
    clearanceZone = {
      x: round(clamp(safePos - safeWidth / 2, 0, Math.max(0, widthM - safeWidth))),
      y: round(Math.max(0, lengthM - clearanceDepth)),
      width: round(Math.min(safeWidth, widthM)),
      depth: round(Math.min(clearanceDepth, lengthM)),
    };
  } else if (wall === "north") {
    clearanceZone = {
      x: round(clamp(safePos - safeWidth / 2, 0, Math.max(0, widthM - safeWidth))),
      y: 0,
      width: round(Math.min(safeWidth, widthM)),
      depth: round(Math.min(clearanceDepth, lengthM)),
    };
  } else if (wall === "east") {
    clearanceZone = {
      x: round(Math.max(0, widthM - clearanceDepth)),
      y: round(clamp(safePos - safeWidth / 2, 0, Math.max(0, lengthM - safeWidth))),
      width: round(Math.min(clearanceDepth, widthM)),
      depth: round(Math.min(safeWidth, lengthM)),
    };
  } else {
    clearanceZone = {
      x: 0,
      y: round(clamp(safePos - safeWidth / 2, 0, Math.max(0, lengthM - safeWidth))),
      width: round(Math.min(clearanceDepth, widthM)),
      depth: round(Math.min(safeWidth, lengthM)),
    };
  }
  return {
    id: (input.id ?? `exit-${index + 1}`).toString().slice(0, 40),
    label,
    wall,
    positionM: safePos,
    widthM: safeWidth,
    clearanceZone,
    source,
  };
}

export function recalculateBom(objects: DesignObject[]): DesignBomLine[] {
  const map = new Map<string, DesignBomLine>();
  const addLine = (line: DesignBomLine) => {
    if (!Number.isFinite(line.quantity) || line.quantity <= 0) return;
    const key = `${line.itemType}|${line.label}|${line.equipmentId ?? ""}|${line.unitPricePaise ?? "none"}|${line.vendorId ?? ""}|${line.pricingStatus}|${line.unit}|${line.source}`;
    const existing = map.get(key);
    if (existing) {
      existing.quantity = round(existing.quantity + line.quantity);
      existing.lineTotalPaise =
        existing.unitPricePaise !== null
          ? Math.round(existing.quantity * existing.unitPricePaise)
          : null;
    } else {
      map.set(key, {
        ...line,
        quantity: round(line.quantity),
        lineTotalPaise:
          line.unitPricePaise !== null ? Math.round(line.quantity * line.unitPricePaise) : null,
      });
    }
  };

  for (const obj of objects) {
    const meta = obj.metadata ?? {};
    if (meta.billable === true) {
      const quantity = Number(meta.bomQuantity ?? meta.seats ?? 1);
      if (!Number.isFinite(quantity) || quantity <= 0) continue;
      const itemType = typeof meta.bomItemType === "string" ? meta.bomItemType : obj.type;
      const label = typeof meta.bomLabel === "string" ? meta.bomLabel : obj.label;
      const unit = typeof meta.bomUnit === "string" ? meta.bomUnit : "unit";
      const equipmentId = obj.equipmentId ?? (typeof meta.equipmentId === "string" ? meta.equipmentId : undefined);
      const unitPrice =
        typeof meta.unitPricePaise === "number" && Number.isFinite(meta.unitPricePaise)
          ? meta.unitPricePaise
          : null;
      const vendorId = typeof meta.vendorId === "string" ? meta.vendorId : null;
      const pricingStatus: DesignBomLine["pricingStatus"] =
        meta.pricingStatus === "catalog_priced" ||
        meta.pricingStatus === "missing_catalog_price" ||
        meta.pricingStatus === "solver_estimate_not_priced"
          ? meta.pricingStatus
          : unitPrice !== null
            ? "catalog_priced"
            : equipmentId
              ? "missing_catalog_price"
              : "solver_estimate_not_priced";
      addLine({
        itemType,
        label,
        quantity,
        unit,
        unitPricePaise: unitPrice,
        lineTotalPaise: unitPrice !== null ? Math.round(quantity * unitPrice) : null,
        pricingStatus,
        equipmentId,
        vendorId,
        source: equipmentId ? "catalog" : "solver",
      });
    }

    // Tables can carry their paired seating requirement (e.g. chairs per round table).
    const seatBom = meta.seatBom;
    if (seatBom && typeof seatBom === "object") {
      const qty = Number(seatBom.quantityPerObject ?? meta.seats ?? 0);
      const price =
        typeof seatBom.unitPricePaise === "number" && Number.isFinite(seatBom.unitPricePaise)
          ? seatBom.unitPricePaise
          : null;
      const equipmentId =
        typeof seatBom.equipmentId === "string" && seatBom.equipmentId ? seatBom.equipmentId : undefined;
      const pricingStatus: DesignBomLine["pricingStatus"] =
        seatBom.pricingStatus === "catalog_priced" ||
        seatBom.pricingStatus === "missing_catalog_price" ||
        seatBom.pricingStatus === "solver_estimate_not_priced"
          ? seatBom.pricingStatus
          : equipmentId
            ? price !== null
              ? "catalog_priced"
              : "missing_catalog_price"
            : "solver_estimate_not_priced";
      addLine({
        itemType: typeof seatBom.itemType === "string" ? seatBom.itemType : "chair",
        label: typeof seatBom.label === "string" ? seatBom.label : "Chair",
        quantity: qty,
        unit: typeof seatBom.unit === "string" ? seatBom.unit : "seat",
        unitPricePaise: price,
        lineTotalPaise: price !== null ? Math.round(qty * price) : null,
        pricingStatus,
        equipmentId,
        vendorId: typeof seatBom.vendorId === "string" ? seatBom.vendorId : null,
        source: equipmentId ? "catalog" : "solver",
      });
    }
  }
  return Array.from(map.values());
}

export function calculateSeatedCapacity(objects: DesignObject[]): number {
  let seats = 0;
  for (const obj of objects) {
    const s = obj.metadata?.seats;
    if (typeof s === "number" && Number.isFinite(s) && s > 0) seats += Math.floor(s);
  }
  return seats;
}

export function validateDesignPlan(
  planLike: Pick<
    DesignPlan,
    "eventType" | "layoutMode" | "guestCount" | "room" | "objects" | "exits" | "aisles"
  >
): DesignValidation {
  const issues: DesignIssue[] = [];
  const room: DesignRect = { x: 0, y: 0, width: planLike.room.widthM, depth: planLike.room.lengthM };

  // Basic geometry + bounds
  const validObjects: DesignObject[] = [];
  for (const obj of planLike.objects) {
    if (
      !Number.isFinite(obj.x) ||
      !Number.isFinite(obj.y) ||
      !Number.isFinite(obj.width) ||
      !Number.isFinite(obj.depth) ||
      obj.width <= 0 ||
      obj.depth <= 0
    ) {
      issues.push({
        code: "INVALID_OBJECT_GEOMETRY",
        severity: "error",
        message: `"${obj.label}" has invalid position or size.`,
        objectIds: [obj.id],
      });
      continue;
    }
    validObjects.push(obj);
    const r = rectForObject(obj);
    const out =
      r.x < -0.001 ||
      r.y < -0.001 ||
      r.x + r.width > room.width + 0.001 ||
      r.y + r.depth > room.depth + 0.001;
    if (out) {
      issues.push({
        code: "OUT_OF_BOUNDS",
        severity: "error",
        message: `"${obj.label}" extends outside the room boundary.`,
        objectIds: [obj.id],
      });
    }
    const notch = planLike.room.shape === "l_shape" ? planLike.room.notch : undefined;
    if (notch && notch.widthM > 0 && notch.depthM > 0) {
      const notchRect: DesignRect = {
        x: room.width - notch.widthM,
        y: 0,
        width: notch.widthM,
        depth: notch.depthM,
      };
      if (rectsOverlap(r, notchRect)) {
        issues.push({
          code: "OBJECT_IN_NOTCH",
          severity: "error",
          message: `"${obj.label}" is inside the L-shaped room cut-out (notch). Move it into the usable floor area.`,
          objectIds: [obj.id],
        });
      }
    }
  }

  // Object-object overlaps
  for (let i = 0; i < validObjects.length; i++) {
    const a = validObjects[i];
    const ra = rectForObject(a);
    for (let j = i + 1; j < validObjects.length; j++) {
      const b = validObjects[j];
      if (rectsOverlap(ra, rectForObject(b))) {
        issues.push({
          code: "OBJECT_OVERLAP",
          severity: "error",
          message: `"${a.label}" overlaps "${b.label}".`,
          objectIds: [a.id, b.id],
        });
      }
    }
  }

  // Aisles: minimum width + keep clear of solid objects
  for (const aisle of planLike.aisles) {
    if (!Number.isFinite(aisle.widthM) || aisle.widthM < MIN_AISLE_WIDTH_M - 0.001) {
      issues.push({
        code: "AISLE_TOO_NARROW",
        severity: "error",
        message: `"${aisle.label}" is narrower than the ${MIN_AISLE_WIDTH_M.toFixed(1)}m planning minimum.`,
      });
    }
    const ar: DesignRect = { x: aisle.x, y: aisle.y, width: aisle.width, depth: aisle.depth };
    for (const obj of validObjects) {
      if (rectsOverlap(ar, rectForObject(obj))) {
        issues.push({
          code: "AISLE_BLOCKED",
          severity: "error",
          message: `"${obj.label}" blocks "${aisle.label}".`,
          objectIds: [obj.id],
        });
      }
    }
  }

  // Exits: clear zone must stay free, door width and minimum exits screening
  for (const ex of planLike.exits) {
    if (ex.widthM < 0.8) {
      issues.push({
        code: "EXIT_TOO_NARROW",
        severity: "error",
        message: `"${ex.label}" is only ${ex.widthM.toFixed(2)}m wide; below the 0.8m absolute planning minimum.`,
      });
    } else if (ex.widthM < 1.5) {
      issues.push({
        code: "EXIT_WIDTH_WARNING",
        severity: "warning",
        message: `"${ex.label}" is ${ex.widthM.toFixed(2)}m wide; verify exit width against local fire norms.`,
      });
    }
    for (const obj of validObjects) {
      if (rectsOverlap(ex.clearanceZone, rectForObject(obj))) {
        issues.push({
          code: "EXIT_BLOCKED",
          severity: "error",
          message: `"${obj.label}" blocks the clearance zone of "${ex.label}".`,
          objectIds: [obj.id],
        });
      }
    }
  }
  if (planLike.exits.length < 2 && planLike.guestCount > 50) {
    issues.push({
      code: "INSUFFICIENT_EXITS",
      severity: "error",
      message: `Only ${planLike.exits.length} exit recorded for ${planLike.guestCount} guests; at least 2 independent exits are normally required for assembly events.`,
    });
  }
  if (planLike.exits.length === 0) {
    issues.push({
      code: "NO_EXITS",
      severity: "error",
      message: "No exits recorded. Add venue exits before relying on this layout.",
    });
  }

  // Capacity derived only from actually placed seating objects
  const seated = calculateSeatedCapacity(validObjects);
  if (seated < planLike.guestCount) {
    issues.push({
      code: "CAPACITY_SHORTFALL",
      severity: "error",
      message: `Placed layout accommodates ${seated} of ${planLike.guestCount} guests (seated / standing capacity; ${planLike.guestCount - seated} short). Reduce guests, enlarge the room or change layout mode.`,
    });
  }

  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;
  return { passed: errorCount === 0, issues, errorCount, warningCount };
}

function buildExits(raw: DesignPlanRequest, widthM: number, lengthM: number): {
  exits: DesignExit[];
  assumptions: string[];
} {
  const supplied = [
    ...(Array.isArray(raw.room.exits) ? raw.room.exits : []),
    ...(Array.isArray(raw.venueExits) ? raw.venueExits : []),
  ];
  const assumptions: string[] = [];
  if (supplied.length === 0) {
    assumptions.push(
      "No venue exit positions were supplied. Two preliminary exits (south main entrance, east secondary) are assumed at 2.0m width and must be verified on site."
    );
    return {
      exits: [
        makeExit({ id: "exit-main", label: "Main Entrance (assumed, South)", wall: "south", widthM: 2.4 }, 0, widthM, lengthM, "assumed"),
        makeExit({ id: "exit-secondary", label: "Secondary Exit (assumed, East)", wall: "east", widthM: 2.0 }, 1, widthM, lengthM, "assumed"),
      ],
      assumptions,
    };
  }
  const assumptionsLocal: string[] = [];
  const exits = supplied.map((ex, idx) => {
    if (ex.wall === undefined) {
      assumptionsLocal.push(`Exit "${ex.label ?? idx + 1}" had no wall position; assigned to a wall automatically (must be verified).`);
    }
    const normalized: DesignExitInput = {
      ...ex,
      widthM: ex.widthM ?? (ex as any).clearWidthM,
    };
    return makeExit(normalized, idx, widthM, lengthM, ex.wall ? "venue" : "assumed");
  });
  return { exits, assumptions: assumptionsLocal };
}

function makeAisle(
  id: string,
  label: string,
  type: DesignAisle["type"],
  rect: DesignRect
): DesignAisle {
  return {
    id,
    label,
    type,
    x: round(rect.x),
    y: round(rect.y),
    width: round(rect.width),
    depth: round(rect.depth),
    widthM: round(Math.min(rect.width, rect.depth)),
  };
}

export function generateDesignPlan(request: DesignPlanRequest): DesignPlan {
  if (!request || typeof request !== "object") throw new DesignInputError("Design request body is required.");
  const eventType = normalizeEventType(request.eventType);
  const layoutMode = normalizeLayoutMode(request.layoutMode, eventType);
  const guestRaw = Number(request.guestCount);
  if (!Number.isFinite(guestRaw) || guestRaw < 1 || guestRaw > 100000) {
    throw new DesignInputError("guestCount must be a whole number between 1 and 100000.");
  }
  const guestCount = Math.floor(guestRaw);

  if (!request.room || typeof request.room !== "object") {
    throw new DesignInputError(
      "Room dimensions are required (room.lengthM and room.widthM). Guessing room size is not allowed."
    );
  }
  const lengthM = positive(request.room.lengthM, "room.lengthM");
  const widthM = positive(request.room.widthM, "room.widthM");
  if (lengthM > 500 || widthM > 500) {
    throw new DesignInputError("Room dimensions above 500m are not supported. Check the units (metres).");
  }
  if (lengthM < 3 || widthM < 3) {
    throw new DesignInputError("Room must be at least 3m x 3m for any event layout.");
  }

  const assumptions: string[] = [];
  const warnings: string[] = [];

  const openSky = request.room.openSky === true;
  let ceilingHeightM: number | null;
  if (openSky) {
    // Open ground / open sky: no roof or ceiling limit. Height still must be
    // verified for ground support, wind loading and rigging by a professional.
    ceilingHeightM = null;
    assumptions.push(
      "Open ground / open-sky venue: no ceiling limit is applied. Heights are not roof-constrained; ground support, anchoring, wind loading and weather safety must be verified by a qualified professional."
    );
  } else if (request.room.ceilingHeightM === undefined) {
    ceilingHeightM = DEFAULT_CEILING_M;
    assumptions.push(
      `Ceiling height not supplied; ${DEFAULT_CEILING_M}m assumed for 3D preview only (not a structural measurement).`
    );
  } else {
    ceilingHeightM = positive(request.room.ceilingHeightM, "room.ceilingHeightM");
  }

  const library = request.equipmentLibrary ?? [];
  const chairItem = findEquipment(library, "chair");
  const fohItem = findEquipment(library, "foh_desk");

  const stageRequired = request.stageRequired !== false;
  const stageWidth = stageRequired
    ? round(clamp(Math.min(12, widthM * 0.48), 2.4, Math.max(2.4, widthM - 3.0)))
    : 0;
  const stageDepth = stageRequired
    ? round(clamp(Math.min(4.5, lengthM * 0.14), 2.0, Math.max(2.0, lengthM * 0.3)))
    : 0;
  if (stageRequired && stageWidth > widthM - 2 * SIDE_AISLE_M) {
    warnings.push(
      `Room is narrow (${widthM}m): stage width was reduced to fit, leaving less than standard side clearance.`
    );
  }

  const objects: DesignObject[] = [];
  const aisles: DesignAisle[] = [];

  // --- Stage ---
  const sideAisle = widthM >= 6 ? SIDE_AISLE_M : 0;
  // Keep objects clear of the wall-side exit clearance band on narrow rooms too.
  const lateralBuffer = widthM >= 6 ? sideAisle + 0.3 : Math.min(1.1, Math.max(0, widthM / 2 - 0.25));
  let stageFitDepth = 0;
  if (stageRequired) {
    const maxStageWidth = Math.max(0.5, widthM - 2 * Math.max(sideAisle, widthM >= 6 ? SIDE_AISLE_M : 1.1));
    const stageWidthClamped = clamp(Math.min(12, widthM * 0.48), 0.5, Math.max(0.5, maxStageWidth));
    const fitWidth = Math.max(0.5, Math.min(stageWidthClamped, widthM - 2 * sideAisle));
    const fitDepth = Math.max(0.5, Math.min(stageDepth, lengthM * 0.35));
    stageFitDepth = fitDepth;
    objects.push({
      id: "stage",
      type: "stage",
      label: "Main Stage",
      layer: "stage",
      shape: "rect",
      x: round(widthM / 2),
      y: round(fitDepth / 2),
      width: round(fitWidth),
      depth: round(fitDepth),
      heightM: 0.6,
      source: "solver",
      metadata: {
        billable: true,
        bomItemType: "stage_deck",
        bomLabel: "Stage deck (preliminary)",
        bomQuantity: 1,
        bomUnit: "deck",
        pricingStatus: "solver_estimate_not_priced",
        standardRiserHeightM: 0.6,
      },
    });
    aisles.push(
      makeAisle("aisle-cross", "Front cross aisle", "cross_aisle", {
        x: 0,
        y: fitDepth,
        width: widthM,
        depth: Math.min(CROSS_AISLE_M, Math.max(0, lengthM - fitDepth)),
      })
    );
  }

  // --- Aisles: side & rear ---
  if (sideAisle > 0) {
    const aisleTop = stageRequired ? Math.min(lengthM, stageFitDepth + CROSS_AISLE_M) : 0;
    aisles.push(
      makeAisle("aisle-left", "Left side aisle", "side_aisle", {
        x: 0,
        y: aisleTop,
        width: sideAisle,
        depth: Math.max(0, lengthM - aisleTop - REAR_AISLE_M),
      })
    );
    aisles.push(
      makeAisle("aisle-right", "Right side aisle", "side_aisle", {
        x: widthM - sideAisle,
        y: aisleTop,
        width: sideAisle,
        depth: Math.max(0, lengthM - aisleTop - REAR_AISLE_M),
      })
    );
  }
  aisles.push(
    makeAisle("aisle-rear", "Rear circulation aisle", "perimeter_aisle", {
      x: 0,
      y: Math.max(0, lengthM - REAR_AISLE_M),
      width: widthM,
      depth: Math.min(REAR_AISLE_M, lengthM),
    })
  );

  // --- FOH desk (rear centre) ---
  const includeFoh =
    stageRequired &&
    lengthM >= 12 &&
    widthM >= 8 &&
    (layoutMode !== "theatre" || (lengthM >= 14 && widthM >= 9));
  let fohDepth = 1.5;
  let fohWidth = Math.min(3.0, widthM * 0.4);
  let fohY = lengthM - REAR_AISLE_M - fohDepth / 2;
  if (includeFoh) {
    if (fohItem) {
      fohWidth = clamp(fohItem.footprintWidthM, 1.0, widthM - 2 * sideAisle);
      fohDepth = clamp(fohItem.footprintDepthM, 0.8, 2.5);
    } else {
      assumptions.push("FOH control desk size assumed as 3.0m x 1.5m (no verified FOH desk in equipment library).");
    }
    const fohTop = round(lengthM - REAR_AISLE_M - fohDepth);
    fohY = round(fohTop + fohDepth / 2);
    const priced = fohItem?.unitPricePaise !== null && fohItem?.unitPricePaise !== undefined;
    objects.push({
      id: "foh-desk",
      type: "foh_desk",
      label: fohItem?.name ?? "FOH Control Desk",
      layer: "foh",
      shape: "rect",
      x: round(widthM / 2),
      y: fohY,
      width: round(fohWidth),
      depth: round(fohDepth),
      heightM: fohItem?.heightM ?? 1.0,
      equipmentId: fohItem?.equipmentId,
      source: fohItem ? "catalog" : "solver",
      metadata: {
        billable: true,
        bomItemType: "foh_desk",
        bomLabel: fohItem?.name ?? "FOH Control Desk (preliminary)",
        bomQuantity: 1,
        bomUnit: "unit",
        unitPricePaise: fohItem?.unitPricePaise ?? null,
        vendorId: fohItem?.vendorId ?? null,
        pricingStatus: fohItem
          ? priced
            ? "catalog_priced"
            : "missing_catalog_price"
          : "solver_estimate_not_priced",
      },
    });
  }

  // --- Seating zone ---
  const seatStartY = stageRequired ? stageFitDepth + CROSS_AISLE_M : Math.min(1.2, lengthM * 0.25);
  const rearReserved = includeFoh ? REAR_AISLE_M + fohDepth + 0.9 : REAR_AISLE_M + 0.9;
  const seatZone: DesignRect = {
    x: lateralBuffer,
    y: round(seatStartY),
    width: round(Math.max(0, widthM - 2 * lateralBuffer)),
    depth: round(Math.max(0, lengthM - seatStartY - rearReserved)),
  };

  let seatedCapacity = 0;
  if (seatZone.width > 1 && seatZone.depth > 1) {
    if (layoutMode === "banquet" || layoutMode === "cabaret" || layoutMode === "cocktail") {
      const roundMode = layoutMode;
      const tableCategory =
        roundMode === "cocktail" ? "cocktail_table" : roundMode === "cabaret" ? "cabaret_table" : "round_table";
      const tableItem = findEquipment(library, tableCategory);
      const defaultDiameter = roundMode === "banquet" ? 1.8 : roundMode === "cabaret" ? 1.5 : 0.8;
      const tableDiameter = tableItem ? clamp(tableItem.footprintWidthM, 0.6, 2.4) : defaultDiameter;
      const seatsPerTable = roundMode === "banquet" ? 8 : roundMode === "cabaret" ? 6 : 4;
      const gapDefault = roundMode === "banquet" ? CELL_GAP_M : roundMode === "cabaret" ? 1.4 : 1.0;
      const roundLabel = roundMode === "banquet" ? "Round table" : roundMode === "cabaret" ? "Cabaret table" : "Cocktail highboy";
      if (!tableItem) {
        assumptions.push(
          `${roundLabel}s assumed as ${defaultDiameter}m diameter with ${gapDefault}m spacing gap and ${seatsPerTable} ${roundMode === "cocktail" ? "standing guests" : "seats"} per table (no verified ${tableCategory} in equipment library).`
        );
      }
      const gap = tableItem?.clearanceM
        ? clamp(tableItem.clearanceM, gapDefault, 2.0)
        : gapDefault;
      const cell = tableDiameter + gap;
      const cols = Math.floor((seatZone.width + gap) / cell);
      const rows = Math.floor((seatZone.depth + gap) / cell);
      const maxTables = Math.max(0, cols * rows);
      const requiredTables = Math.ceil(guestCount / seatsPerTable);
      const placeCount = Math.min(requiredTables, maxTables);
      const chairPriced =
        chairItem?.unitPricePaise !== null && chairItem?.unitPricePaise !== undefined;
      const seatBom =
        roundMode === "cocktail"
          ? null
          : {
              itemType: "chair",
              label: chairItem?.name ?? `${roundMode === "cabaret" ? "Cabaret" : "Banquet"} chair (preliminary, linked to tables)`,
              quantityPerObject: seatsPerTable,
              unit: "seat",
              equipmentId: chairItem?.equipmentId,
              unitPricePaise: chairItem?.unitPricePaise ?? null,
              vendorId: chairItem?.vendorId ?? null,
              pricingStatus: chairItem
                ? chairPriced
                  ? "catalog_priced"
                  : "missing_catalog_price"
                : "solver_estimate_not_priced",
            };
      const usedRows = placeCount > 0 ? Math.ceil(placeCount / cols) : 0;
      const gridHeight = usedRows > 0 ? usedRows * tableDiameter + (usedRows - 1) * gap : 0;
      const gridStartY = seatZone.y + Math.max(0, (seatZone.depth - gridHeight) / 2);
      let remaining = placeCount;
      let objSeq = 1;
      for (let r = 0; r < usedRows; r++) {
        const inRow = Math.min(cols, remaining);
        if (inRow <= 0) break;
        const rowWidth = inRow * tableDiameter + (inRow - 1) * gap;
        const startX = seatZone.x + (seatZone.width - rowWidth) / 2 + tableDiameter / 2;
        for (let c = 0; c < inRow; c++) {
          const x = startX + c * cell;
          const y = gridStartY + tableDiameter / 2 + r * cell;
          const priced = tableItem?.unitPricePaise !== null && tableItem?.unitPricePaise !== undefined;
          objects.push({
            id: `table-${String(objSeq).padStart(2, "0")}`,
            type: tableCategory,
            label: `${roundLabel} ${objSeq} (${seatsPerTable} ${roundMode === "cocktail" ? "standing" : "seats"})`,
            layer: "seating",
            shape: "circle",
            x: round(x),
            y: round(y),
            width: round(tableDiameter),
            depth: round(tableDiameter),
            heightM: tableItem?.heightM ?? (roundMode === "cocktail" ? 1.05 : 0.75),
            equipmentId: tableItem?.equipmentId,
            source: tableItem ? "catalog" : "solver",
            metadata: {
              seats: seatsPerTable,
              billable: true,
              bomItemType: tableCategory,
              bomLabel: tableItem?.name ?? `${roundLabel} (preliminary)`,
              bomQuantity: 1,
              bomUnit: "table",
              unitPricePaise: tableItem?.unitPricePaise ?? null,
              vendorId: tableItem?.vendorId ?? null,
              pricingStatus: tableItem
                ? priced
                  ? "catalog_priced"
                  : "missing_catalog_price"
                : "solver_estimate_not_priced",
              ...(seatBom ? { seatBom } : {}),
            },
          });
          objSeq++;
        }
        remaining -= inRow;
      }
      seatedCapacity = placeCount * seatsPerTable;
    } else if (layoutMode === "classroom") {
      // Classroom rows: rectangular tables with 2 seats each, linked chair seats in BOM.
      const tableItem = findEquipment(library, "classroom_table");
      const tableWidth = tableItem ? clamp(tableItem.footprintWidthM, 1.0, 2.4) : 1.8;
      const tableDepth = tableItem ? clamp(tableItem.footprintDepthM, 0.35, 0.8) : 0.5;
      const gapX = 0.25;
      const gapY = 1.0;
      const seatsPerTable = 2;
      if (!tableItem) {
        assumptions.push(
          `Classroom tables assumed as 1.8m x 0.5m with 2 seats each and 1.0m row circulation gap (no verified classroom_table in equipment library).`
        );
      }
      const cols = Math.floor((seatZone.width + gapX) / (tableWidth + gapX));
      const rows = Math.floor((seatZone.depth + gapY) / (tableDepth + gapY));
      const maxTables = Math.max(0, cols * rows);
      const requiredTables = Math.ceil(guestCount / seatsPerTable);
      const placeCount = Math.min(requiredTables, maxTables);
      const chairPriced =
        chairItem?.unitPricePaise !== null && chairItem?.unitPricePaise !== undefined;
      const seatBom = {
        itemType: "chair",
        label: chairItem?.name ?? "Classroom chair (preliminary, linked to tables)",
        quantityPerObject: seatsPerTable,
        unit: "seat",
        equipmentId: chairItem?.equipmentId,
        unitPricePaise: chairItem?.unitPricePaise ?? null,
        vendorId: chairItem?.vendorId ?? null,
        pricingStatus: chairItem
          ? chairPriced
            ? "catalog_priced"
            : "missing_catalog_price"
          : "solver_estimate_not_priced",
      };
      const usedRows = placeCount > 0 ? Math.ceil(placeCount / cols) : 0;
      const gridHeight = usedRows > 0 ? usedRows * tableDepth + (usedRows - 1) * gapY : 0;
      const gridStartY = seatZone.y + Math.max(0, (seatZone.depth - gridHeight) / 2);
      let remaining = placeCount;
      let objSeq = 1;
      for (let r = 0; r < usedRows; r++) {
        const inRow = Math.min(cols, remaining);
        if (inRow <= 0) break;
        const rowWidth = inRow * tableWidth + (inRow - 1) * gapX;
        const startX = seatZone.x + (seatZone.width - rowWidth) / 2 + tableWidth / 2;
        for (let c = 0; c < inRow; c++) {
          const x = startX + c * (tableWidth + gapX);
          const y = gridStartY + tableDepth / 2 + r * (tableDepth + gapY);
          const priced = tableItem?.unitPricePaise !== null && tableItem?.unitPricePaise !== undefined;
          objects.push({
            id: `table-${String(objSeq).padStart(2, "0")}`,
            type: "classroom_table",
            label: `Classroom table ${objSeq} (2 seats)`,
            layer: "seating",
            shape: "rect",
            x: round(x),
            y: round(y),
            width: round(tableWidth),
            depth: round(tableDepth),
            heightM: tableItem?.heightM ?? 0.75,
            equipmentId: tableItem?.equipmentId,
            source: tableItem ? "catalog" : "solver",
            metadata: {
              seats: seatsPerTable,
              billable: true,
              bomItemType: "classroom_table",
              bomLabel: tableItem?.name ?? "Classroom table (preliminary)",
              bomQuantity: 1,
              bomUnit: "table",
              unitPricePaise: tableItem?.unitPricePaise ?? null,
              vendorId: tableItem?.vendorId ?? null,
              pricingStatus: tableItem
                ? priced
                  ? "catalog_priced"
                  : "missing_catalog_price"
                : "solver_estimate_not_priced",
              seatBom,
            },
          });
          objSeq++;
        }
        remaining -= inRow;
      }
      seatedCapacity = placeCount * seatsPerTable;
    } else if (layoutMode === "exhibition") {
      // Exhibition: grid of booths in the upper seating zone + a clear standing/circulation area below.
      const boothItem = findEquipment(library, "exhibition_booth");
      const boothWidth = boothItem ? clamp(boothItem.footprintWidthM, 1.5, 6) : 3.0;
      const boothDepth = boothItem ? clamp(boothItem.footprintDepthM, 1.5, 6) : 3.0;
      const gap = 1.5;
      const zoneTotalDepth = seatZone.depth;
      const boothZoneDepth = Math.max(0, Math.min(zoneTotalDepth * 0.55, zoneTotalDepth - 1.0));
      const maxCols = Math.floor((seatZone.width + gap) / (boothWidth + gap));
      const maxRows = Math.floor((boothZoneDepth + gap) / (boothDepth + gap));
      const capacityFit = maxCols * Math.floor((seatZone.depth + gap) / (boothDepth + gap));
      const requestedBooths = Math.max(1, Math.round(guestCount / 20));
      const boothsToPlace = Math.min(requestedBooths, Math.max(0, capacityFit));
      assumptions.push(
        "Exhibition booths are preliminary placeholders (1 booth per 20 expected visitors, capped by room fit). Confirm exhibitor count, booth sizes and aisle widths with the venue."
      );
      if (!boothItem) {
        assumptions.push(
          "Exhibition booths assumed as 3.0m x 3.0m with 1.5m aisle gap (no verified exhibition_booth in equipment library)."
        );
      }
      let placed = 0;
      let boothSeq = 1;
      const cols = Math.max(1, maxCols);
      const rowsUsed = boothsToPlace > 0 ? Math.ceil(boothsToPlace / cols) : 0;
      for (let r = 0; r < rowsUsed && r < maxRows; r++) {
        const inRow = Math.min(cols, boothsToPlace - placed);
        if (inRow <= 0) break;
        const rowWidth = inRow * boothWidth + (inRow - 1) * gap;
        const startX = seatZone.x + (seatZone.width - rowWidth) / 2 + boothWidth / 2;
        for (let c = 0; c < inRow; c++) {
          const priced = boothItem?.unitPricePaise !== null && boothItem?.unitPricePaise !== undefined;
          objects.push({
            id: `booth-${String(boothSeq).padStart(2, "0")}`,
            type: "exhibition_booth",
            label: `Exhibition booth ${boothSeq}`,
            layer: "equipment",
            shape: "rect",
            x: round(startX + c * (boothWidth + gap)),
            y: round(seatZone.y + boothDepth / 2 + r * (boothDepth + gap)),
            width: round(boothWidth),
            depth: round(boothDepth),
            heightM: boothItem?.heightM ?? 2.5,
            equipmentId: boothItem?.equipmentId,
            source: boothItem ? "catalog" : "solver",
            metadata: {
              seats: 0,
              billable: true,
              bomItemType: "exhibition_booth",
              bomLabel: boothItem?.name ?? "Exhibition booth (preliminary)",
              bomQuantity: 1,
              bomUnit: "booth",
              unitPricePaise: boothItem?.unitPricePaise ?? null,
              vendorId: boothItem?.vendorId ?? null,
              pricingStatus: boothItem
                ? priced
                  ? "catalog_priced"
                  : "missing_catalog_price"
                : "solver_estimate_not_priced",
            },
          });
          placed++;
          boothSeq++;
        }
      }
      const standingY = seatZone.y + rowsUsed * boothDepth + Math.max(0, rowsUsed - 1) * gap + 1.2;
      const standingDepth = seatZone.y + seatZone.depth - standingY;
      if (standingDepth > 0.5) {
        // Preliminary standing density: 0.5 m2 per visitor. Marked as assumption and review-required.
        const standingSeats = Math.floor((seatZone.width * standingDepth) / 0.5);
        objects.push({
          id: "standing-area",
          type: "standing_area",
          label: "Standing & circulation area",
          layer: "circulation",
          shape: "rect",
          x: round(seatZone.x + seatZone.width / 2),
          y: round(standingY + standingDepth / 2),
          width: round(seatZone.width),
          depth: round(standingDepth),
          heightM: 0.05,
          source: "solver",
          metadata: {
            seats: standingSeats,
            standingDensityM2PerVisitor: 0.5,
            billable: false,
          },
        });
        seatedCapacity = standingSeats;
        assumptions.push(
          `Standing visitor capacity in the circulation area is estimated at 0.5 m2 per person (${standingSeats} visitors); verify occupancy against local fire norms.`
        );
      } else {
        assumptions.push("No standing/circulation area fit after booth placement in this room.");
      }
    } else {
      // Theatre rows
      const seatPitch = chairItem ? clamp(chairItem.footprintWidthM + 0.05, 0.5, 0.75) : 0.55;
      const chairDepth = chairItem ? clamp(chairItem.footprintDepthM, 0.4, 0.7) : 0.5;
      const rowPitch = chairDepth + 0.4;
      if (!chairItem) {
        assumptions.push("Theatre chairs assumed as 0.55m seat pitch and 0.9m row pitch (no verified chair in equipment library).");
      }
      const useCenterAisle = seatZone.width >= 12;
      const centreAisleWidth = useCenterAisle ? CROSS_AISLE_M : 0;
      const blockWidth = useCenterAisle
        ? (seatZone.width - centreAisleWidth) / 2
        : seatZone.width;
      const seatsPerBlock = Math.floor(blockWidth / seatPitch);
      if (seatsPerBlock > 0) {
        const seatsPerRow = seatsPerBlock * (useCenterAisle ? 2 : 1);
        const maxRows = Math.floor((seatZone.depth - chairDepth) / rowPitch) + 1;
        const rowsNeeded = Math.min(maxRows, Math.ceil(guestCount / seatsPerRow));
        let seq = 0;
        for (let r = 0; r < rowsNeeded; r++) {
          const y = seatZone.y + chairDepth / 2 + r * rowPitch;
          const rowLetter = rowLabel(r);
          const blocks = useCenterAisle
            ? [
                {
                  side: "left" as const,
                  x: seatZone.x + (seatsPerBlock * seatPitch) / 2,
                },
                {
                  side: "right" as const,
                  x: seatZone.x + blockWidth + centreAisleWidth + (seatsPerBlock * seatPitch) / 2,
                },
              ]
            : [{ side: undefined, x: seatZone.x + (seatsPerBlock * seatPitch) / 2 }];
          for (const block of blocks) {
            seq++;
            const priced = chairItem?.unitPricePaise !== null && chairItem?.unitPricePaise !== undefined;
            const rowWidth = seatsPerBlock * seatPitch;
            objects.push({
              id: `row-${String(seq).padStart(3, "0")}`,
              type: "chair_row",
              label: `Row ${rowLetter}${block.side ? ` ${block.side === "left" ? "L" : "R"}` : ""} (${seatsPerBlock} seats)`,
              layer: "seating",
              shape: "rect",
              x: round(block.x),
              y: round(y),
              width: round(rowWidth),
              depth: round(chairDepth),
              heightM: chairItem?.heightM ?? 0.9,
              equipmentId: chairItem?.equipmentId,
              source: chairItem ? "catalog" : "solver",
              metadata: {
                seats: seatsPerBlock,
                rowLabel: rowLetter,
                billable: true,
                bomItemType: "chair",
                bomLabel: chairItem?.name ?? "Chair (preliminary)",
                bomQuantity: seatsPerBlock,
                bomUnit: "seat",
                unitPricePaise: chairItem?.unitPricePaise ?? null,
                vendorId: chairItem?.vendorId ?? null,
                pricingStatus: chairItem
                  ? priced
                    ? "catalog_priced"
                    : "missing_catalog_price"
                  : "solver_estimate_not_priced",
              },
            });
            seatedCapacity += seatsPerBlock;
          }
        }
        if (useCenterAisle) {
          aisles.push(
            makeAisle("aisle-centre", "Centre aisle", "center_aisle", {
              x: round(seatZone.x + blockWidth),
              y: seatZone.y,
              width: centreAisleWidth,
              depth: seatZone.depth,
            })
          );
        }
      }
    }
  } else {
    warnings.push("Room has no usable seating zone after stage and aisle reservations.");
  }

  if (seatedCapacity < guestCount) {
    warnings.push(
      `Room fits ${seatedCapacity} seated guests in ${layoutMode} mode, below the requested ${guestCount}.`
    );
  }

  if (objects.length > 2000) {
    throw new DesignInputError(
      "This layout needs more than 2000 placed objects. Split the venue/guest count or reduce the room size for an editable interactive plan.",
      "LAYOUT_TOO_LARGE",
      413
    );
  }

  // --- Exits ---
  const exitResult = buildExits(request, widthM, lengthM);
  assumptions.push(...exitResult.assumptions);

  // --- BOM (derived from placed objects + linked equipment) ---
  const bom = recalculateBom(objects);

  const now = new Date().toISOString();
  const draft: DesignPlan = {
    schemaVersion: DESIGN_PLAN_SCHEMA_VERSION,
    eventTitle: request.eventTitle?.trim().slice(0, 160) || undefined,
    eventType,
    eventTypeLabel: EVENT_LABELS[eventType],
    layoutMode,
    guestCount,
    seatedCapacity,
    room: {
      lengthM,
      widthM,
      ceilingHeightM,
      openSky,
      areaM2: round(lengthM * widthM),
      source: request.room.source ?? (request.venueId ? `venue:${request.venueId}` : "client_supplied"),
    },
    venueId: request.venueId,
    venueName: request.venueName,
    units: "m",
    origin: "top_left",
    objects,
    exits: exitResult.exits,
    aisles,
    validation: { passed: true, issues: [], errorCount: 0, warningCount: 0 },
    bom,
    assumptions: Array.from(new Set(assumptions)),
    warnings: Array.from(new Set(warnings)),
    version: 1,
    revision: 1,
    requiresReview: true,
    downstreamStale: false,
    staleArtifacts: [],
    createdAt: now,
    updatedAt: now,
    generatedBy: DESIGN_PLAN_GENERATED_BY,
    disclaimer: DESIGN_PLAN_DISCLAIMER,
  };

  draft.validation = validateDesignPlan(draft);
  return draft;
}

function rowLabel(index: number): string {
  // A..Z, AA..AZ etc.
  let n = index;
  let label = "";
  while (n >= 0) {
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26) - 1;
  }
  return label;
}

function defaultBomUnit(category: string): string {
  if (category === "chair") return "seat";
  if (category === "round_table") return "table";
  return "unit";
}

export function applyDesignRevision(
  plan: DesignPlan,
  operations: DesignRevisionOperation[],
  options: { equipmentLibrary?: EquipmentItem[] } = {}
): DesignPlan {
  if (!Array.isArray(operations) || operations.length === 0) {
    throw new DesignInputError("operations must be a non-empty array.");
  }
  const next: DesignPlan = JSON.parse(JSON.stringify(plan));
  const validLayers = [
    "stage",
    "seating",
    "foh",
    "circulation",
    "decor",
    "catering",
    "equipment",
    "power",
    "rigging",
    "annotation",
  ];

  const findObj = (id: string): DesignObject => {
    const obj = next.objects.find((o) => o.id === id);
    if (!obj) throw new DesignInputError(`Object "${id}" was not found.`, "OBJECT_NOT_FOUND");
    return obj;
  };

  for (const op of operations) {
    if (!op || typeof op !== "object" || typeof (op as any).op !== "string") {
      throw new DesignInputError("Each revision operation must have an op field.");
    }
    if (op.op === "move") {
      const obj = findObj(op.objectId);
      if (obj.locked) throw new DesignInputError(`"${obj.label}" is locked. Unlock it before moving.`, "OBJECT_LOCKED", 409);
      if (!Number.isFinite(op.x) || !Number.isFinite(op.y)) throw new DesignInputError("move coordinates must be finite numbers.");
      obj.x = round(op.x);
      obj.y = round(op.y);
      obj.source = "user";
    } else if (op.op === "update") {
      const obj = findObj(op.objectId);
      if (obj.locked) throw new DesignInputError(`"${obj.label}" is locked. Unlock it before editing.`, "OBJECT_LOCKED", 409);
      const patch = op.patch ?? {};
      for (const key of ["x", "y", "rotation", "width", "depth", "heightM"] as const) {
        if (patch[key] !== undefined) {
          if (typeof patch[key] !== "number" || !Number.isFinite(patch[key])) {
            throw new DesignInputError(`${key} must be a finite number.`);
          }
          if ((key === "width" || key === "depth" || key === "heightM") && (patch[key] as number) <= 0) {
            throw new DesignInputError(`${key} must be positive.`);
          }
          (obj as any)[key] = round(patch[key] as number);
        }
      }
      if (patch.label !== undefined) {
        if (typeof patch.label !== "string" || !patch.label.trim()) throw new DesignInputError("label cannot be empty.");
        obj.label = patch.label.trim().slice(0, 120);
      }
      if (patch.locked !== undefined) obj.locked = patch.locked === true;
      obj.source = "user";
    } else if (op.op === "remove") {
      const obj = findObj(op.objectId);
      if (obj.locked) throw new DesignInputError(`"${obj.label}" is locked. Unlock it before deleting.`, "OBJECT_LOCKED", 409);
      next.objects = next.objects.filter((o) => o.id !== op.objectId);
    } else if (op.op === "lock") {
      const obj = findObj(op.objectId);
      obj.locked = op.locked === undefined ? true : op.locked === true;
    } else if (op.op === "duplicate") {
      const source = findObj(op.objectId);
      const offsetX = op.offsetX === undefined ? 0.5 : Number(op.offsetX);
      const offsetY = op.offsetY === undefined ? 0.5 : Number(op.offsetY);
      if (!Number.isFinite(offsetX) || !Number.isFinite(offsetY)) {
        throw new DesignInputError("duplicate offsets must be finite numbers.");
      }
      if (Math.abs(offsetX) > next.room.widthM || Math.abs(offsetY) > next.room.lengthM) {
        throw new DesignInputError("duplicate offset is unrealistically large for this room.");
      }
      let seq = next.objects.length + 1;
      let id = `obj-${String(seq).padStart(3, "0")}`;
      while (next.objects.some((x) => x.id === id)) id = `obj-${String(++seq).padStart(3, "0")}`;
      const copy: DesignObject = JSON.parse(JSON.stringify(source));
      copy.id = id;
      copy.x = round(source.x + offsetX);
      copy.y = round(source.y + offsetY);
      copy.locked = false;
      copy.source = "user";
      next.objects.push(copy);
    } else if (op.op === "add") {
      const o = op.object;
      if (!o || typeof o !== "object") throw new DesignInputError("add operation requires an object.");
      if (!Number.isFinite(o.x) || !Number.isFinite(o.y)) throw new DesignInputError("Object coordinates must be finite numbers.");
      if (!Number.isFinite(o.width) || !Number.isFinite(o.depth) || o.width <= 0 || o.depth <= 0) {
        throw new DesignInputError("Object width and depth must be positive numbers.");
      }
      if (o.width > next.room.widthM * 2 || o.depth > next.room.lengthM * 2) {
        throw new DesignInputError("Object size is unrealistically larger than the room.");
      }
      let seq = next.objects.length + 1;
      let id = `obj-${String(seq).padStart(3, "0")}`;
      while (next.objects.some((x) => x.id === id)) id = `obj-${String(++seq).padStart(3, "0")}`;
      const layer = validLayers.includes(o.layer as string) ? (o.layer as DesignObject["layer"]) : "equipment";
      const meta: Record<string, any> = {};
      if (o.metadata && typeof o.metadata === "object") {
        for (const k of Object.keys(o.metadata)) {
          const v = (o.metadata as any)[k];
          if (v === null || ["string", "number", "boolean"].includes(typeof v)) meta[k] = v;
        }
      }
      let equipmentId: string | undefined;
      let linkedEquipment: EquipmentItem | undefined;
      if ((o as any).equipmentId) {
        const wanted = String((o as any).equipmentId);
        const found = (options.equipmentLibrary ?? []).find(
          (e) => e.equipmentId === wanted && e.verified === true && e.active === true
        );
        if (!found) {
          throw new DesignInputError(
            `Equipment "${wanted}" is not in the verified active equipment library. Add/verify it in Admin first.`,
            "EQUIPMENT_NOT_VERIFIED"
          );
        }
        linkedEquipment = found;
        equipmentId = found.equipmentId;
        meta.billable = true;
        meta.bomItemType = found.category;
        meta.bomLabel = found.name;
        meta.bomQuantity = 1;
        meta.bomUnit = defaultBomUnit(found.category);
        meta.unitPricePaise = found.unitPricePaise ?? null;
        meta.vendorId = found.vendorId ?? null;
        meta.pricingStatus =
          found.unitPricePaise !== null && found.unitPricePaise !== undefined
            ? "catalog_priced"
            : "missing_catalog_price";
      } else {
        // Client-added freeform objects never enter the priced BOM automatically;
        // only verified catalog equipment can create billable lines.
        delete meta.unitPricePaise;
        delete meta.vendorId;
        delete meta.pricingStatus;
        delete meta.billable;
        delete meta.bomQuantity;
      }
      next.objects.push({
        id,
        type: linkedEquipment ? linkedEquipment.category : String(o.type || "custom_object").slice(0, 60),
        label: linkedEquipment
          ? linkedEquipment.name
          : String(o.label || o.type || "Custom object").slice(0, 120),
        layer: linkedEquipment ? linkedEquipment.layer : layer,
        shape: o.shape === "circle" ? "circle" : "rect",
        x: round(o.x),
        y: round(o.y),
        width: round(linkedEquipment ? linkedEquipment.footprintWidthM : o.width),
        depth: round(linkedEquipment ? linkedEquipment.footprintDepthM : o.depth),
        rotation: Number.isFinite(o.rotation) ? round(o.rotation as number) : undefined,
        heightM: linkedEquipment
          ? linkedEquipment.heightM
          : Number.isFinite(o.heightM) && (o.heightM as number) > 0
            ? round(o.heightM as number)
            : undefined,
        equipmentId,
        source: linkedEquipment ? "catalog" : "user",
        metadata: Object.keys(meta).length ? meta : undefined,
      });
    } else {
      throw new DesignInputError(`Unsupported revision op "${(op as any).op}".`);
    }
  }

  next.version = plan.version + 1;
  next.revision = plan.revision + 1;
  next.updatedAt = new Date().toISOString();
  next.requiresReview = true;
  next.downstreamStale = true;
  next.staleArtifacts = Array.from(
    new Set([
      ...(plan.staleArtifacts ?? []),
      "bom",
      "budget",
      "stage_plot",
      "run_of_show",
      "safety_review",
      "scene_3d",
      "plan_image",
    ])
  );
  next.seatedCapacity = calculateSeatedCapacity(next.objects);
  next.bom = recalculateBom(next.objects);
  next.validation = validateDesignPlan(next);
  return next;
}

export function extractRoomFromVenue(venueData: any): {
  room: DesignRoomInput | null;
  venueName?: string;
  exits: DesignExitInput[];
} {
  const name = typeof venueData?.name === "string" ? venueData.name : undefined;
  const spatial = venueData?.technicalSpecifications?.spatial;
  if (!spatial) return { room: null, venueName: name, exits: [] };
  const lengthM = Number(spatial.lengthM);
  const widthM = Number(spatial.widthM);
  const rawCeiling = spatial.ceilingHeightM;
  const openSky =
    spatial.openSky === true ||
    spatial.openGround === true ||
    spatial.isOpenAir === true ||
    (rawCeiling !== undefined && rawCeiling !== null && rawCeiling !== "" && Number(rawCeiling) === 0);
  const room: DesignRoomInput | null =
    Number.isFinite(lengthM) && lengthM > 0 && Number.isFinite(widthM) && widthM > 0
      ? {
          lengthM,
          widthM,
          ...(openSky
            ? { openSky: true }
            : {
                ceilingHeightM:
                  Number.isFinite(Number(rawCeiling)) && Number(rawCeiling) > 0
                    ? Number(rawCeiling)
                    : undefined,
              }),
          exits: [],
          source: spatial.source || `venue:${name ?? "unknown"}`,
        }
      : null;
  const exits: DesignExitInput[] = Array.isArray(spatial.exits)
    ? spatial.exits.map((ex: any, idx: number) => ({
        id: ex.id ?? `venue-exit-${idx + 1}`,
        label: ex.label ?? `Exit ${idx + 1}`,
        wall: ex.wall,
        positionM: ex.positionM,
        widthM: Number.isFinite(Number(ex.clearWidthM))
          ? Number(ex.clearWidthM)
          : Number(ex.widthM),
      }))
    : [];
  return { room, venueName: name, exits };
}
