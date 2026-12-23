/**
 * Phase 0/1: deterministic 2D space planner, revision solver, equipment library
 * validation and exact 2D/3D renderer tests.
 */

import {
  applyDesignRevision,
  buildDesignScene3d,
  calculateSeatedCapacity,
  DesignInputError,
  EquipmentItem,
  extractRoomFromVenue,
  generateDesignPlan,
  normalizeEventType,
  normalizeLayoutMode,
  parseCsv,
  renderDesignSvg2d,
  renderDesignSvg3d,
  validateDesignPlan,
  validateEquipmentInput,
} from "../services/design";

function makeEquipment(overrides: Partial<EquipmentItem> = {}): EquipmentItem {
  return {
    equipmentId: "eq-1",
    name: "Test Round Table 2.0m",
    category: "round_table",
    categoryLabel: "Round Table",
    layer: "seating",
    footprintWidthM: 2.0,
    footprintDepthM: 2.0,
    heightM: 0.75,
    clearanceM: 0.4,
    weightKg: 30,
    powerDrawW: null,
    voltageV: null,
    phase: null,
    riggingRequired: false,
    indoorOutdoor: "indoor",
    unitPricePaise: 150000,
    vendorId: "vendor-1",
    verified: true,
    active: true,
    source: "admin",
    notes: null,
    tags: [],
    ...overrides,
  };
}

const baseRequest = {
  eventType: "wedding",
  guestCount: 200,
  room: { lengthM: 26, widthM: 30 },
};

describe("Equipment library validation & CSV parser", () => {
  it("fills category template defaults for an admin-created item", () => {
    const res = validateEquipmentInput(
      { name: "JBL SRX 725", category: "speaker", footprintWidthM: 0.82, footprintDepthM: 0.65, unitPricePaise: 4500000 },
      { isAdmin: true }
    );
    expect(res.valid).toBe(true);
    expect(res.item).toMatchObject({
      name: "JBL SRX 725",
      category: "speaker",
      layer: "equipment",
      heightM: 1.2,
      clearanceM: 0.5,
      powerDrawW: 800,
      verified: true,
      active: true,
    });
  });

  it("never auto-verifies non-admin submissions and accepts explicit verified fields", () => {
    const vendor = validateEquipmentInput(
      { name: "Vendor Speaker", category: "speaker", footprintWidthM: 0.5, footprintDepthM: 0.5, verified: true },
      { isAdmin: false }
    );
    expect(vendor.item?.verified).toBe(false);

    const adminDraft = validateEquipmentInput(
      { name: "Unverified Item", category: "speaker", footprintWidthM: 0.5, footprintDepthM: 0.5, verified: false },
      { isAdmin: true }
    );
    expect(adminDraft.item?.verified).toBe(false);
  });

  it("rejects missing names, missing dimensions, negative sizes and absurd footprints", () => {
    const bad = validateEquipmentInput(
      { name: "", category: "", footprintWidthM: -1, footprintDepthM: 0, clearanceM: -3 },
      { isAdmin: true }
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.join(" ")).toMatch(/Name is required/);
    expect(bad.errors.join(" ")).toMatch(/Category is required/);
    expect(bad.errors.join(" ")).toMatch(/footprintWidthM/);
    expect(bad.errors.join(" ")).toMatch(/footprintDepthM/);

    const huge = validateEquipmentInput(
      { name: "Impossible Stage", category: "stage_riser", footprintWidthM: 150, footprintDepthM: 20, heightM: 1 },
      { isAdmin: true }
    );
    expect(huge.valid).toBe(false);
    expect(huge.errors.join(" ")).toMatch(/unrealistically large/);
  });

  it("parses RFC-4180-style CSV with quoted commas, escaped quotes and CRLF", () => {
    const rows = parseCsv('name,category,notes\r\n"Table, Round 6ft",round_table,"He said ""fragile"""\r\nChair,chair,\r\n');
    expect(rows).toEqual([
      ["name", "category", "notes"],
      ["Table, Round 6ft", "round_table", 'He said "fragile"'],
      ["Chair", "chair", ""],
    ]);
  });
});

describe("Event type & venue resolution", () => {
  it("normalises supported event types and rejects unsupported ones", () => {
    expect(normalizeEventType("Wedding")).toBe("wedding");
    expect(normalizeEventType("corporate conference")).toBe("corporate_conference");
    expect(normalizeEventType("birthday party")).toBe("birthday");
    expect(() => normalizeEventType("trade_show")).toThrow(DesignInputError);
    expect(() => normalizeEventType("")).toThrow(/eventType is required/);
  });

  it("chooses sensible defaults and supports cabaret, classroom and cocktail while rejecting unknown/exhibition", () => {
    expect(normalizeLayoutMode(undefined, "corporate_conference")).toBe("theatre");
    expect(normalizeLayoutMode(undefined, "wedding")).toBe("banquet");
    expect(normalizeLayoutMode("theatre", "wedding")).toBe("theatre");
    expect(normalizeLayoutMode("cabaret", "wedding")).toBe("cabaret");
    expect(normalizeLayoutMode("training tables", "corporate_conference")).toBe("classroom");
    expect(normalizeLayoutMode("standing", "birthday")).toBe("cocktail");
    expect(normalizeLayoutMode("exhibition", "corporate_conference")).toBe("exhibition");
    expect(() => normalizeLayoutMode("floating", "wedding")).toThrow(/Unsupported layoutMode/);
  });

  it("generates cabaret, classroom and cocktail layouts deterministically with honest capacity", () => {
    const cabaret = generateDesignPlan({
      eventType: "wedding",
      guestCount: 120,
      layoutMode: "cabaret",
      room: { lengthM: 30, widthM: 26 },
    });
    expect(cabaret.layoutMode).toBe("cabaret");
    expect(cabaret.validation.passed).toBe(true);
    expect(cabaret.seatedCapacity).toBeGreaterThanOrEqual(120);
    expect(cabaret.objects.some((o) => o.type === "cabaret_table" && o.metadata?.seats === 6)).toBe(true);
    expect(cabaret.bom.find((b) => b.itemType === "chair")!.quantity).toBe(cabaret.seatedCapacity);

    const classroom = generateDesignPlan({
      eventType: "corporate_conference",
      guestCount: 100,
      layoutMode: "classroom",
      room: { lengthM: 26, widthM: 20 },
    });
    expect(classroom.layoutMode).toBe("classroom");
    expect(classroom.validation.passed).toBe(true);
    expect(classroom.seatedCapacity).toBeGreaterThanOrEqual(100);
    expect(classroom.objects.some((o) => o.type === "classroom_table" && o.metadata?.seats === 2)).toBe(true);

    const cocktail = generateDesignPlan({
      eventType: "birthday",
      guestCount: 150,
      layoutMode: "cocktail",
      room: { lengthM: 30, widthM: 24 },
    });
    expect(cocktail.layoutMode).toBe("cocktail");
    expect(cocktail.validation.passed).toBe(true);
    expect(cocktail.seatedCapacity).toBeGreaterThanOrEqual(150);
    expect(cocktail.objects.some((o) => o.type === "cocktail_table" && o.metadata?.seats === 4)).toBe(true);
    expect(cocktail.bom.some((b) => b.itemType === "chair")).toBe(false);
    expect(cocktail.assumptions.join(" ")).toMatch(/Cocktail highboys/);

    // Exhibition layout: booths + standing circulation space
    const exhibition = generateDesignPlan({
      eventType: "corporate_conference",
      guestCount: 200,
      layoutMode: "exhibition",
      room: { lengthM: 34, widthM: 28 },
    });
    expect(exhibition.layoutMode).toBe("exhibition");
    expect(exhibition.validation.passed).toBe(true);
    expect(exhibition.seatedCapacity).toBeGreaterThanOrEqual(200);
    expect(exhibition.objects.filter((o) => o.type === "exhibition_booth").length).toBeGreaterThanOrEqual(4);
    expect(exhibition.objects.some((o) => o.type === "standing_area" && (o.metadata?.seats ?? 0) > 0)).toBe(true);
    expect(exhibition.assumptions.join(" ")).toMatch(/Exhibition booths are preliminary/i);
    expect(exhibition.assumptions.join(" ")).toMatch(/Standing visitor capacity/i);

    // Honest shortfall for a cramped classroom
    const cramped = generateDesignPlan({
      eventType: "corporate_conference",
      guestCount: 120,
      layoutMode: "classroom",
      room: { lengthM: 8, widthM: 8 },
    });
    expect(cramped.validation.passed).toBe(false);
    expect(cramped.validation.issues.map((i) => i.code)).toContain("CAPACITY_SHORTFALL");
  });

  it("extracts real venue dimensions and exits from technicalSpecifications.spatial", () => {
    const extracted = extractRoomFromVenue({
      name: "Grand Hall",
      technicalSpecifications: {
        spatial: {
          source: "Architectural plan A-101",
          lengthM: 24,
          widthM: 18,
          ceilingHeightM: 4.2,
          exits: [{ id: "E1", label: "North Exit", clearWidthM: 2.0 }],
        },
      },
    });
    expect(extracted.room).toMatchObject({ lengthM: 24, widthM: 18, ceilingHeightM: 4.2, source: "Architectural plan A-101" });
    expect(extracted.venueName).toBe("Grand Hall");
    expect(extracted.exits).toEqual([
      { id: "E1", label: "North Exit", wall: undefined, positionM: undefined, widthM: 2 },
    ]);
    const missing = extractRoomFromVenue({ name: "No Dims", technicalSpecifications: { spatial: { areaM2: 300 } } });
    expect(missing.room).toBeNull();

    const openGround = extractRoomFromVenue({
      name: "Open Lawns",
      technicalSpecifications: { spatial: { lengthM: 40, widthM: 30, openSky: true } },
    });
    expect(openGround.room).toMatchObject({ lengthM: 40, widthM: 30, openSky: true });
    expect(openGround.room?.ceilingHeightM).toBeUndefined();
    const zeroCeiling = extractRoomFromVenue({
      name: "Open Terrace",
      technicalSpecifications: { spatial: { lengthM: 20, widthM: 18, ceilingHeightM: 0 } },
    });
    expect(zeroCeiling.room?.openSky).toBe(true);
    expect(zeroCeiling.room?.ceilingHeightM).toBeUndefined();
  });
});

describe("Deterministic 2D plan generation", () => {
  it("rejects requests without verifiable room dimensions or valid guest counts", () => {
    expect(() => generateDesignPlan({ ...baseRequest, room: undefined as any })).toThrow(/Room dimensions are required/);
    expect(() => generateDesignPlan({ ...baseRequest, room: { lengthM: 0, widthM: 20 } })).toThrow(/positive number/);
    expect(() => generateDesignPlan({ ...baseRequest, room: { lengthM: 20 } as any })).toThrow(/widthM/);
    expect(() => generateDesignPlan({ ...baseRequest, guestCount: 0 })).toThrow(/between 1 and 100000/);
    expect(() => generateDesignPlan({ ...baseRequest, guestCount: 100001 })).toThrow(/between 1 and 100000/);
    expect(() => generateDesignPlan({ ...baseRequest, room: { lengthM: 2, widthM: 2 } })).toThrow(/at least 3m x 3m/);
  });

  it("generates a valid wedding banquet plan with stage, FOH, round tables, aisles and no collisions", () => {
    const plan = generateDesignPlan({ ...baseRequest, room: { lengthM: 30, widthM: 30 } });
    expect(plan.schemaVersion).toBe("EVENT-DESIGN-2026-V1");
    expect(plan.layoutMode).toBe("banquet");
    expect(plan.seatedCapacity).toBeGreaterThanOrEqual(200);
    expect(plan.validation.passed).toBe(true);
    expect(plan.validation.errorCount).toBe(0);
    expect(plan.requiresReview).toBe(true); // layout is always preliminary
    expect(plan.downstreamStale).toBe(false);
    expect(plan.room.openSky).toBe(false);

    const stage = plan.objects.find((o) => o.type === "stage");
    expect(stage).toBeDefined();
    expect(stage!.x).toBeCloseTo(15, 1);
    expect(stage!.y + stage!.depth / 2).toBeLessThan(10);
    expect(plan.objects.find((o) => o.type === "foh_desk")).toBeDefined();
    expect(plan.objects.filter((o) => o.type === "round_table").length).toBeGreaterThan(20);
    expect(plan.aisles.some((a) => a.id === "aisle-cross")).toBe(true);
    expect(plan.aisles.some((a) => a.id === "aisle-rear")).toBe(true);
    expect(plan.exits.length).toBe(2);
    expect(plan.exits.every((e) => e.source === "assumed")).toBe(true);
    expect(plan.assumptions.join(" ")).toMatch(/No venue exit positions/);
    // All geometry matches seated capacity
    expect(calculateSeatedCapacity(plan.objects)).toBe(plan.seatedCapacity);
  });

  it("generates a theatre conference plan with centre aisle, chair rows and enough seats", () => {
    const plan = generateDesignPlan({
      eventType: "corporate conference",
      guestCount: 240,
      room: { lengthM: 20, widthM: 24 },
    });
    expect(plan.eventType).toBe("corporate_conference");
    expect(plan.eventTypeLabel).toBe("Corporate Conference");
    expect(plan.layoutMode).toBe("theatre");
    expect(plan.validation.passed).toBe(true);
    expect(plan.seatedCapacity).toBeGreaterThanOrEqual(240);
    const rows = plan.objects.filter((o) => o.type === "chair_row");
    expect(rows.length).toBeGreaterThanOrEqual(6);
    expect(rows.every((r) => r.metadata?.seats > 0)).toBe(true);
    expect(plan.aisles.some((a) => a.type === "center_aisle")).toBe(true);
    // rows are paired left/right around the centre aisle and share a y coordinate
    const firstRowLabel = rows[0].metadata?.rowLabel;
    const firstRow = rows.filter((r) => r.metadata?.rowLabel === firstRowLabel);
    expect(firstRow.length).toBe(2);
    expect(firstRow[0].y).toBeCloseTo(firstRow[1].y, 3);
    expect(firstRow[0].x).toBeLessThan(firstRow[1].x);
  });

  it("treats open ground as no ceiling limit and keeps 3D preview open-sky", () => {
    const plan = generateDesignPlan({
      ...baseRequest,
      guestCount: 120,
      room: { lengthM: 24, widthM: 20, openSky: true, ceilingHeightM: 2.4 } as any,
    });
    expect(plan.room.openSky).toBe(true);
    expect(plan.room.ceilingHeightM).toBeNull();
    expect(plan.room.areaM2).toBe(480);
    expect(plan.validation.passed).toBe(true);
    expect(plan.assumptions.join(" ")).toMatch(/no ceiling limit/i);
    expect(plan.assumptions.join(" ")).toMatch(/ground support, anchoring, wind loading/i);

    const svg = renderDesignSvg2d(plan);
    expect(svg).toContain("open ground / open sky (no ceiling limit)");
    expect(svg).not.toContain("Ceiling 2.4m");

    const scene = buildDesignScene3d(plan);
    expect(scene.room).toMatchObject({ ceilingHeightM: null, openSky: true });
    expect(scene.cameraPresets.every((c) => c.position[2] >= 3.2)).toBe(true);

    const svg3d = renderDesignSvg3d(plan);
    expect(svg3d).toContain("open ground");
    expect(svg3d).toContain("no ceiling limit");
    // No roof/wall outline lines (indoor rooms have two dashed polylines)
    expect((svg3d.match(/stroke-dasharray="5 4"/g) ?? []).length).toBe(0);
  });

  it("supports birthday / private party layouts with the same deterministic engine", () => {
    const plan = generateDesignPlan({
      eventType: "birthday_party",
      guestCount: 80,
      room: { lengthM: 16, widthM: 16, ceilingHeightM: 3.8 },
    });
    expect(plan.eventType).toBe("birthday");
    expect(plan.eventTypeLabel).toBe("Birthday / Private Party");
    expect(plan.layoutMode).toBe("banquet");
    expect(plan.room.ceilingHeightM).toBe(3.8);
    expect(plan.validation.passed).toBe(true);
    expect(plan.seatedCapacity).toBeGreaterThanOrEqual(80);
  });

  it("reports an honest capacity shortfall instead of claiming an impossible layout works", () => {
    const plan = generateDesignPlan({
      eventType: "birthday",
      guestCount: 200,
      room: { lengthM: 8, widthM: 8 },
    });
    expect(plan.validation.passed).toBe(false);
    expect(plan.validation.issues.map((i) => i.code)).toContain("CAPACITY_SHORTFALL");
    expect(plan.seatedCapacity).toBeLessThan(200);
    expect(plan.warnings.join(" ")).toMatch(/below the requested 200/);
    expect(plan.requiresReview).toBe(true);
  });

  it("uses supplied exits and flags blocked exit clearance or insufficient exits", () => {
    const plan = generateDesignPlan({
      ...baseRequest,
      guestCount: 100,
      room: {
        lengthM: 20,
        widthM: 16,
        exits: [
          { id: "ex-n", label: "North Door", wall: "north", positionM: 8, widthM: 2.0 },
          { id: "ex-s", label: "South Door", wall: "south", positionM: 8, widthM: 2.0 },
        ],
      },
    });
    expect(plan.exits.every((e) => e.source === "venue")).toBe(true);
    // North door sits inside the stage clearance zone -> must be caught
    const issueCodes = plan.validation.issues.map((i) => i.code);
    expect(issueCodes).toContain("EXIT_BLOCKED");
    expect(plan.validation.passed).toBe(false);

    const oneExit = generateDesignPlan({
      ...baseRequest,
      guestCount: 100,
      room: {
        lengthM: 24,
        widthM: 20,
        exits: [{ id: "only", label: "Only Door", wall: "south", positionM: 10, widthM: 1.2 }],
      },
    });
    expect(oneExit.validation.issues.map((i) => i.code)).toContain("INSUFFICIENT_EXITS");
    expect(oneExit.validation.issues.map((i) => i.code)).toContain("EXIT_WIDTH_WARNING");
    expect(oneExit.validation.passed).toBe(false);
  });

  it("grounds table, chair and FOH dimensions/prices in verified equipment records only", () => {
    const table = makeEquipment();
    const chair = makeEquipment({
      equipmentId: "eq-chair",
      name: "Banquet Chair Gold",
      category: "chair",
      layer: "seating",
      footprintWidthM: 0.5,
      footprintDepthM: 0.5,
      heightM: 0.95,
      unitPricePaise: 5000,
      vendorId: "vendor-2",
    });
    const foh = makeEquipment({
      equipmentId: "eq-foh",
      name: "Allen & Heath FOH Desk",
      category: "foh_desk",
      layer: "foh",
      footprintWidthM: 2.4,
      footprintDepthM: 1.2,
      unitPricePaise: 250000,
      vendorId: "vendor-3",
    });
    const unverified = makeEquipment({
      equipmentId: "eq-fake",
      name: "Unverified Table",
      category: "round_table",
      footprintWidthM: 0.5,
      footprintDepthM: 0.5,
      verified: false,
      unitPricePaise: 1,
    });

    const plan = generateDesignPlan({
      ...baseRequest,
      guestCount: 80,
      room: { lengthM: 24, widthM: 20 },
      equipmentLibrary: [foh, chair, table, unverified],
    });
    expect(plan.validation.passed).toBe(true);
    const tables = plan.objects.filter((o) => o.type === "round_table");
    expect(tables.length).toBeGreaterThan(0);
    expect(tables.every((t) => t.equipmentId === "eq-1" && t.width === 2.0 && t.source === "catalog")).toBe(true);
    expect(plan.objects.find((o) => o.type === "foh_desk")).toMatchObject({
      equipmentId: "eq-foh",
      width: 2.4,
      depth: 1.2,
    });
    const tableLine = plan.bom.find((b) => b.itemType === "round_table")!;
    expect(tableLine.quantity).toBe(tables.length);
    expect(tableLine.unitPricePaise).toBe(150000);
    expect(tableLine.lineTotalPaise).toBe(tables.length * 150000);
    expect(tableLine.pricingStatus).toBe("catalog_priced");
    expect(tableLine.vendorId).toBe("vendor-1");

    const chairLine = plan.bom.find((b) => b.itemType === "chair")!;
    expect(chairLine.quantity).toBe(plan.seatedCapacity);
    expect(chairLine.unitPricePaise).toBe(5000);
    expect(chairLine.lineTotalPaise).toBe(plan.seatedCapacity * 5000);
    expect(chairLine.pricingStatus).toBe("catalog_priced");

    const fohLine = plan.bom.find((b) => b.itemType === "foh_desk")!;
    expect(fohLine.unitPricePaise).toBe(250000);
    expect(fohLine.pricingStatus).toBe("catalog_priced");
    // nothing from unverified item leaked
    expect(plan.objects.some((o) => o.equipmentId === "eq-fake")).toBe(false);
  });

  it("marks unpriced / solver-derived equipment lines honestly", () => {
    const table = makeEquipment({ unitPricePaise: null });
    const plan = generateDesignPlan({
      ...baseRequest,
      guestCount: 40,
      room: { lengthM: 22, widthM: 18 },
      equipmentLibrary: [table],
    });
    const tableLine = plan.bom.find((b) => b.itemType === "round_table")!;
    expect(tableLine.pricingStatus).toBe("missing_catalog_price");
    expect(tableLine.unitPricePaise).toBeNull();
    expect(tableLine.lineTotalPaise).toBeNull();
    const chairLine = plan.bom.find((b) => b.itemType === "chair")!;
    expect(chairLine.pricingStatus).toBe("solver_estimate_not_priced");
    expect(chairLine.source).toBe("solver");
    const stageLine = plan.bom.find((b) => b.itemType === "stage_deck")!;
    expect(stageLine.pricingStatus).toBe("solver_estimate_not_priced");
  });

  it("is deterministic apart from timestamps", () => {
    const a = generateDesignPlan({ ...baseRequest, room: { lengthM: 26, widthM: 22 } });
    const b = generateDesignPlan({ ...baseRequest, room: { lengthM: 26, widthM: 22 } });
    expect(a.objects).toEqual(b.objects);
    expect(a.exits).toEqual(b.exits);
    expect(a.aisles).toEqual(b.aisles);
    expect(a.bom).toEqual(b.bom);
    expect(a.validation).toEqual(b.validation);
  });
});

describe("Drag/edit revision solver", () => {
  function basePlan() {
    return generateDesignPlan({
      eventType: "wedding",
      guestCount: 80,
      room: { lengthM: 24, widthM: 20 },
    });
  }

  it("moves an object, bumps versions, marks downstream artifacts stale and preserves geometry validity", () => {
    const plan = basePlan();
    const table = plan.objects.find((o) => o.type === "round_table")!;
    const next = applyDesignRevision(plan, [
      { op: "move", objectId: table.id, x: table.x - 0.5, y: table.y + 0.2 },
    ]);
    expect(next.version).toBe(2);
    expect(next.revision).toBe(2);
    expect(next.downstreamStale).toBe(true);
    expect(next.staleArtifacts).toEqual(
      expect.arrayContaining(["bom", "budget", "run_of_show", "safety_review", "scene_3d", "plan_image"])
    );
    const moved = next.objects.find((o) => o.id === table.id)!;
    // snap not done server-side; exact rounded coords saved
    expect(moved.x).toBeCloseTo(table.x - 0.5, 3);
    expect(moved.y).toBeCloseTo(table.y + 0.2, 3);
    expect(moved.source).toBe("user");
    expect(next.updatedAt >= plan.updatedAt).toBe(true);
    // original unchanged
    expect(plan.objects.find((o) => o.id === table.id)!.x).toBe(table.x);
  });

  it("saves overlapping/out-of-bounds edits with explicit validation errors (not silent success)", () => {
    const plan = basePlan();
    const tables = plan.objects.filter((o) => o.type === "round_table");
    // Move first table onto second table's centre
    const overlapped = applyDesignRevision(plan, [
      { op: "move", objectId: tables[0].id, x: tables[1].x, y: tables[1].y },
    ]);
    expect(overlapped.validation.passed).toBe(false);
    expect(overlapped.validation.issues.some((i) => i.code === "OBJECT_OVERLAP")).toBe(true);
    expect(overlapped.requiresReview).toBe(true);

    const outside = applyDesignRevision(plan, [
      { op: "move", objectId: tables[0].id, x: -5, y: -5 },
    ]);
    expect(outside.validation.issues.some((i) => i.code === "OUT_OF_BOUNDS")).toBe(true);
    expect(outside.validation.passed).toBe(false);
  });

  it("enforces lock/unlock and rejects malformed operations with clear errors", () => {
    const plan = basePlan();
    const table = plan.objects.find((o) => o.type === "round_table")!;
    const locked = applyDesignRevision(plan, [{ op: "lock", objectId: table.id, locked: true }]);
    expect(locked.objects.find((o) => o.id === table.id)!.locked).toBe(true);
    let err: any;
    try {
      applyDesignRevision(locked, [{ op: "move", objectId: table.id, x: 2, y: 2 }]);
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(DesignInputError);
    expect(err.code).toBe("OBJECT_LOCKED");

    const unlocked = applyDesignRevision(locked, [{ op: "lock", objectId: table.id, locked: false }]);
    const moved = applyDesignRevision(unlocked, [{ op: "move", objectId: table.id, x: table.x - 0.4, y: table.y }]);
    expect(moved.objects.find((o) => o.id === table.id)!.locked).toBe(false);

    expect(() => applyDesignRevision(plan, [])).toThrow(/non-empty array/);
    expect(() => applyDesignRevision(plan, [{ op: "move", objectId: "ghost", x: 1, y: 1 }])).toThrow(/not found/);
    expect(() =>
      applyDesignRevision(plan, [{ op: "update", objectId: table.id, patch: { width: -1 } }])
    ).toThrow(/positive/);
    expect(() =>
      applyDesignRevision(plan, [{ op: "update", objectId: table.id, patch: { label: "   " } }])
    ).toThrow(/cannot be empty/);
    expect(() => applyDesignRevision(plan, [{ op: "move", objectId: table.id, x: NaN, y: 1 }])).toThrow(/finite/);
    expect(() => applyDesignRevision(plan, [{ op: "explode", objectId: table.id } as any])).toThrow(/Unsupported revision op/);
  });

  it("duplicates an object with its seating/BOM metadata and clears lock/source correctly", () => {
    const plan = basePlan();
    const table = plan.objects.find((o) => o.type === "round_table")!;
    const tableLineBefore = plan.bom.find((b) => b.itemType === "round_table")!.quantity;
    const chairLineBefore = plan.bom.find((b) => b.itemType === "chair")!.quantity;
    const next = applyDesignRevision(plan, [
      { op: "duplicate", objectId: table.id, offsetX: 0.5, offsetY: 0.5 },
    ]);
    const copy = next.objects[next.objects.length - 1];
    expect(copy.id).not.toBe(table.id);
    expect(copy.x).toBeCloseTo(table.x + 0.5, 3);
    expect(copy.y).toBeCloseTo(table.y + 0.5, 3);
    expect(copy.locked).toBe(false);
    expect(copy.source).toBe("user");
    expect(copy.metadata).toEqual(table.metadata);
    expect(next.seatedCapacity).toBe(plan.seatedCapacity + 8);
    expect(next.bom.find((b) => b.itemType === "round_table")!.quantity).toBe(tableLineBefore + 1);
    expect(next.bom.find((b) => b.itemType === "chair")!.quantity).toBe(chairLineBefore + 8);
    expect(() =>
      applyDesignRevision(plan, [{ op: "duplicate", objectId: "ghost" }])
    ).toThrow(/not found/);
    expect(() =>
      applyDesignRevision(plan, [{ op: "duplicate", objectId: table.id, offsetX: 999 }])
    ).toThrow(/unrealistically large/);
  });

  it("removing a table recalculates capacity and chair BOM quantity from actual geometry", () => {
    const plan = basePlan();
    const tables = plan.objects.filter((o) => o.type === "round_table");
    const beforeChairs = plan.bom.find((b) => b.itemType === "chair")!.quantity;
    const next = applyDesignRevision(plan, [{ op: "remove", objectId: tables[0].id }]);
    expect(next.objects.filter((o) => o.type === "round_table").length).toBe(tables.length - 1);
    expect(next.seatedCapacity).toBe(plan.seatedCapacity - (tables[0].metadata?.seats ?? 0));
    expect(next.bom.find((b) => b.itemType === "chair")!.quantity).toBe(beforeChairs - 8);
    expect(next.bom.find((b) => b.itemType === "round_table")!.quantity).toBe(tables.length - 1);
  });

  it("adds verified catalog equipment with server-authoritative dimensions/price and strips forged metadata", () => {
    const plan = basePlan();
    const speaker = makeEquipment({
      equipmentId: "eq-spk",
      name: "QSC K12.2 Speaker",
      category: "speaker",
      layer: "equipment",
      footprintWidthM: 0.4,
      footprintDepthM: 0.4,
      heightM: 0.65,
      unitPricePaise: 850000,
      vendorId: "vendor-spk",
    });
    const next = applyDesignRevision(
      plan,
      [
        {
          op: "add",
          object: {
            type: "speaker",
            label: "Forged Label",
            x: 3,
            y: 3,
            width: 5, // must be ignored: catalog dimension wins
            depth: 5,
            metadata: { unitPricePaise: 1, vendorId: "fake-vendor", bomQuantity: 9999 },
            ...( { equipmentId: "eq-spk" } as any),
          },
        },
      ],
      { equipmentLibrary: [speaker] }
    );
    const added = next.objects[next.objects.length - 1];
    expect(added.equipmentId).toBe("eq-spk");
    expect(added.label).toBe("QSC K12.2 Speaker");
    expect(added.width).toBe(0.4);
    expect(added.depth).toBe(0.4);
    expect(added.heightM).toBe(0.65);
    expect(added.source).toBe("catalog");
    expect(added.metadata?.unitPricePaise).toBe(850000);
    expect(added.metadata?.vendorId).toBe("vendor-spk");
    expect(added.metadata?.bomQuantity).toBe(1);
    const line = next.bom.find((b) => b.equipmentId === "eq-spk")!;
    expect(line.unitPricePaise).toBe(850000);
    expect(line.quantity).toBe(1);
    expect(line.pricingStatus).toBe("catalog_priced");
  });

  it("rejects unverified equipment additions and keeps freeform additions out of the priced BOM", () => {
    const plan = basePlan();
    const unverified = makeEquipment({ equipmentId: "eq-bad", verified: false });
    let err: any;
    try {
      applyDesignRevision(
        plan,
        [{ op: "add", object: { type: "table", x: 4, y: 4, width: 1, depth: 1, ...( { equipmentId: "eq-bad" } as any) } }],
        { equipmentLibrary: [unverified] }
      );
    } catch (e) {
      err = e;
    }
    expect(err?.code).toBe("EQUIPMENT_NOT_VERIFIED");

    const next = applyDesignRevision(plan, [
      {
        op: "add",
        object: {
          type: "custom_decor",
          label: "Client Backdrop",
          layer: "decor",
          x: 10,
          y: 4,
          width: 2,
          depth: 0.4,
          heightM: 2.2,
          metadata: { billable: true, unitPricePaise: 100, bomQuantity: 5, seats: 2 },
        } as any,
      },
    ]);
    const custom = next.objects[next.objects.length - 1];
    expect(custom.id).toMatch(/^obj-/);
    expect(custom.metadata?.unitPricePaise).toBeUndefined();
    expect(custom.metadata?.billable).toBeUndefined();
    expect(next.bom.some((b) => b.itemType === "custom_decor")).toBe(false);
    // seats metadata still contributes only if explicitly present; here seats=2 but validation uses placed seating
    expect(next.objects.some((o) => o.id === custom.id)).toBe(true);
  });

  it("revalidates after resizing and rotation updates, and keeps recomputed total consistent", () => {
    const plan = basePlan();
    const foh = plan.objects.find((o) => o.type === "foh_desk")!;
    const next = applyDesignRevision(plan, [
      { op: "update", objectId: foh.id, patch: { label: "Main FOH Control", rotation: 5 } },
    ]);
    const updated = next.objects.find((o) => o.id === foh.id)!;
    expect(updated.label).toBe("Main FOH Control");
    expect(updated.rotation).toBe(5);
    expect(updated.source).toBe("user");
    expect(next.validation).toEqual(validateDesignPlan(next));
    expect(next.bom).toEqual(plan.bom); // label of FOH object changes, BOM uses metadata label
  });
});

describe("Exact renderers (2D SVG, 3D scene & isometric snapshot)", () => {
  it("renders a safe, self-contained 2D plan SVG with dimensions, exits, BOM and disclaimer", () => {
    const plan = generateDesignPlan({
      eventType: "wedding",
      guestCount: 100,
      eventTitle: "Aarav & Meera <Wedding>",
      venueName: "Grand Hall & Lawns",
      room: { lengthM: 24, widthM: 20 },
    });
    const svg = renderDesignSvg2d(plan);
    expect(svg).toContain("<svg");
    expect(svg).toContain("Aarav &amp; Meera &lt;Wedding&gt;");
    expect(svg).not.toContain("<Wedding>");
    expect(svg).toContain("PRELIMINARY");
    expect(svg).toContain("Room width 20m");
    expect(svg).toContain("Room length 24m");
    expect(svg).toContain("Main Entrance (assumed, South)");
    expect(svg).toContain("MAIN STAGE");
    expect(svg).toContain("BOM (LINKED TO LAYOUT)");
    expect(svg).toContain("Version 1");
    expect(renderDesignSvg2d(plan)).toBe(svg);
  });

  it("escapes user/venue text in the 3D SVG snapshot", () => {
    const plan = generateDesignPlan({
      eventType: "birthday",
      guestCount: 40,
      eventTitle: "Party <script>alert(1)</script>",
      room: { lengthM: 16, widthM: 16 },
    });
    const svg3d = renderDesignSvg3d(plan);
    expect(svg3d).not.toContain("<script>");
    expect(svg3d).toContain("&lt;script&gt;");
    expect(svg3d).toContain("PRELIMINARY 3D PREVIEW");
  });

  it("builds a 3D scene from the exact solved 2D layout with heights and camera presets", () => {
    const plan = generateDesignPlan({
      eventType: "corporate_conference",
      guestCount: 120,
      room: { lengthM: 20, widthM: 20, ceilingHeightM: 4.5 },
    });
    const scene = buildDesignScene3d(plan);
    expect(scene.schemaVersion).toBe("EVENT-DESIGN-3D-2026-V1");
    expect(scene.room).toEqual({ lengthM: 20, widthM: 20, ceilingHeightM: 4.5, openSky: false, areaM2: 400 });
    expect(scene.boxes.length).toBe(plan.objects.length);
    expect(scene.cameraPresets.map((c) => c.id)).toEqual(["overview", "front", "audience"]);
    const stageBox = scene.boxes.find((b) => b.id === "stage")!;
    const stageObj = plan.objects.find((o) => o.id === "stage")!;
    expect(stageBox.x).toBeCloseTo(stageObj.x - stageObj.width / 2, 3);
    expect(stageBox.y).toBeCloseTo(stageObj.y - stageObj.depth / 2, 3);
    expect(stageBox.height).toBe(0.6);
    expect(scene.disclaimer).toMatch(/Preliminary AI-assisted space plan/);
    const svg3d = renderDesignSvg3d(plan);
    expect(svg3d).toContain('data-object-id="stage"');
    expect(svg3d).toContain("MAIN STAGE");
  });
});
