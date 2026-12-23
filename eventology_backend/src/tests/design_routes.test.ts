/**
 * Integration tests for Admin Equipment & Kits API and Design/2D Space Planning API.
 * Uses an in-memory Firestore-shaped store and a controllable auth middleware.
 */

let mockUser: any = { uid: "admin-1", role: "admin", email: "admin@eventology.test" };

jest.mock("../middleware/auth", () => ({
  verifyFirebaseToken: (req: any, res: any, next: any) => {
    if (!mockUser) {
      res.status(401).json({ error: "Missing token" });
      return;
    }
    req.user = mockUser;
    next();
  },
}));

jest.mock("../llm/provider", () => ({
  getLLMProvider: jest.fn(() => ({
    invoke: jest.fn(async (messages: any) => {
      const serialized = JSON.stringify(messages);
      if (serialized.includes("image_url")) {
        return {
          content: JSON.stringify({
            name: "Vision Speaker",
            category: "speaker",
            footprintWidthM: 0.5,
            footprintDepthM: 0.4,
            heightM: 0.8,
            weightKg: 10,
            powerDrawW: 600,
            voltageV: 230,
            unitPriceInr: 42000,
          }),
        };
      }
      throw new Error("provider offline in tests");
    }),
  })),
}));

jest.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: () => new Date().toISOString(),
  },
}));

var mockStore: Record<string, Record<string, any>> = {
  venues: {},
  events: {},
  vendors: {},
  equipment_items: {},
  equipment_kits: {},
  event_designs: {},
  event_design_revisions: {},
  event_design_feedback: {},
  event_design_evaluation_runs: {},
};
var mockCounter = 1;

function makeDoc(colName: string, id?: string) {
  let docId = id;
  const ensureId = () => {
    if (!docId) docId = `${colName}-${mockCounter++}`;
    return docId;
  };
  return {
    get id() {
      return ensureId();
    },
    get: jest.fn(async () => {
      const actualId = ensureId();
      const data = mockStore[colName]?.[actualId];
      return {
        id: actualId,
        exists: data !== undefined,
        data: () => (data ? JSON.parse(JSON.stringify(data)) : undefined),
      };
    }),
    set: jest.fn(async (data: any, options?: { merge?: boolean }) => {
      const actualId = ensureId();
      if (!mockStore[colName]) mockStore[colName] = {};
      mockStore[colName][actualId] =
        options?.merge && mockStore[colName][actualId]
          ? { ...mockStore[colName][actualId], ...JSON.parse(JSON.stringify(data)) }
          : JSON.parse(JSON.stringify(data));
    }),
    update: jest.fn(async (data: any) => {
      const actualId = ensureId();
      if (!mockStore[colName]?.[actualId]) throw new Error("not-found");
      mockStore[colName][actualId] = {
        ...mockStore[colName][actualId],
        ...JSON.parse(JSON.stringify(data)),
      };
    }),
    delete: jest.fn(async () => {
      const actualId = ensureId();
      delete mockStore[colName]?.[actualId];
    }),
  };
}

function makeQuery(colName: string, filters: Array<{ field: string; value: any }> = [], limitN?: number) {
  return {
    where(field: string, _op: string, value: any) {
      return makeQuery(colName, [...filters, { field, value }], limitN);
    },
    limit(n: number) {
      return makeQuery(colName, filters, n);
    },
    async get() {
      const entries = Object.entries(mockStore[colName] ?? {}).filter(([, data]) =>
        filters.every((f) => data[f.field] === f.value)
      );
      const limited = limitN !== undefined ? entries.slice(0, limitN) : entries;
      const docs = limited.map(([id, data]) => ({
        id,
        exists: true,
        data: () => JSON.parse(JSON.stringify(data)),
      }));
      return {
        docs,
        forEach(cb: (doc: any) => void) {
          docs.forEach(cb);
        },
      };
    },
  };
}

jest.mock("../config/firebase", () => ({
  db: {
    collection: (colName: string) => {
      const query = makeQuery(colName);
      return {
        ...query,
        doc: (id?: string) => makeDoc(colName, id),
        get: () => query.get(),
        where: (field: string, op: string, value: any) => makeQuery(colName).where(field, op, value),
        limit: (n: number) => makeQuery(colName).limit(n),
      };
    },
  },
}));

import express from "express";
import axios from "axios";
import { Server } from "http";
import { adminEquipmentRouter } from "../api/equipment_routes";
import { designRouter } from "../api/design_routes";
import { VendorRfqService } from "../services/vendor_rfq_service";
import { LiveOperationsService } from "../services/logistics/live_operations_service";

let server: Server;
let baseUrl = "";

function resetStore() {
  mockStore.venues = {};
  mockStore.events = {};
  mockStore.vendors = {};
  mockStore.equipment_items = {};
  mockStore.equipment_kits = {};
  mockStore.event_designs = {};
  mockStore.event_design_revisions = {};
  mockStore.event_design_feedback = {};
  mockStore.event_design_evaluation_runs = {};
  mockCounter = 1;
  mockUser = { uid: "admin-1", role: "admin", email: "admin@eventology.test" };
}

const request = (method: string, path: string, data?: any) =>
  axios.request({
    method: method as any,
    url: `${baseUrl}${path}`,
    data,
    validateStatus: () => true,
    headers: { "Content-Type": "application/json" },
  });

async function createEquipment(body: Record<string, any>) {
  mockUser = { uid: "admin-1", role: "admin" };
  const res = await request("post", "/api/admin/equipment", body);
  expect(res.status).toBe(201);
  return res.data.item;
}

beforeAll(async () => {
  const app = express();
  app.use(express.json({ limit: "2mb" }));
  app.use("/api/admin/equipment", adminEquipmentRouter);
  app.use("/api/design", designRouter);
  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", () => resolve());
  });
  const addr: any = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

beforeEach(() => {
  resetStore();
});

describe("Admin Equipment & Kits Library API", () => {
  it("rejects non-admin users from the admin equipment API but lets them read the verified design catalog", async () => {
    mockUser = { uid: "user-1", role: "user" };
    const adminList = await request("get", "/api/admin/equipment");
    expect(adminList.status).toBe(403);

    const catalog = await request("get", "/api/design/equipment");
    expect(catalog.status).toBe(200);
    expect(catalog.data.items).toEqual([]);
  });

  it("creates, lists, updates and deletes equipment with validated dimensions", async () => {
    mockUser = { uid: "admin-1", role: "admin" };
    const created = await request("post", "/api/admin/equipment", {
      name: "Round Table 6ft",
      category: "round_table",
      footprintWidthM: 1.8,
      footprintDepthM: 1.8,
      weightKg: 32,
      unitPricePaise: 150000,
      vendorId: "vendor-table",
    });
    expect(created.status).toBe(201);
    expect(created.data.item).toMatchObject({
      name: "Round Table 6ft",
      category: "round_table",
      heightM: 0.75,
      clearanceM: 0.6,
      verified: true,
      active: true,
    });
    const id = created.data.item.equipmentId;
    expect(id).toBeTruthy();

    const list = await request("get", "/api/admin/equipment?verified=true&active=true");
    expect(list.status).toBe(200);
    expect(list.data.count).toBe(1);

    const updated = await request("patch", `/api/admin/equipment/${id}`, {
      unitPricePaise: 175000,
      notes: "New rate card Oct 2026",
    });
    expect(updated.status).toBe(200);
    expect(updated.data.item.unitPricePaise).toBe(175000);
    expect(updated.data.item.notes).toBe("New rate card Oct 2026");

    const bad = await request("post", "/api/admin/equipment", {
      name: "Broken",
      category: "speaker",
      footprintWidthM: -2,
      footprintDepthM: 1,
    });
    expect(bad.status).toBe(400);
    expect(bad.data.errors.join(" ")).toMatch(/footprintWidthM/);

    const removed = await request("delete", `/api/admin/equipment/${id}`);
    expect(removed.status).toBe(200);
    const empty = await request("get", "/api/admin/equipment");
    expect(empty.data.count).toBe(0);
    const missing = await request("delete", `/api/admin/equipment/${id}`);
    expect(missing.status).toBe(404);
  });

  it("imports CSV item-by-item and reports invalid rows instead of silently skipping them", async () => {
    mockUser = { uid: "admin-1", role: "admin" };
    const csv = [
      "name,category,footprintWidthM,footprintDepthM,heightM,unitPriceInr,verified,notes",
      'Banquet Chair Gold,chair,0.5,0.5,0.95,350,true,"Gold frame, cushion"',
      "Bad Table,round_table,-1,1.8,0.75,2000,true,invalid width",
    ].join("\n");
    const res = await request("post", "/api/admin/equipment/import", { csv });
    expect(res.status).toBe(200);
    expect(res.data.totalRows).toBe(2);
    expect(res.data.created).toHaveLength(1);
    expect(res.data.created[0]).toMatchObject({
      name: "Banquet Chair Gold",
      category: "chair",
      unitPricePaise: 35000,
      source: "import",
      verified: true,
    });
    expect(res.data.errors).toHaveLength(1);
    expect(res.data.errors[0].row).toBe(3);
    expect(res.data.errors[0].errors.join(" ")).toMatch(/footprintWidthM/);

    const catalog = await request("get", "/api/design/equipment");
    expect(catalog.status).toBe(200);
    expect(catalog.data.items).toHaveLength(1);
    expect(catalog.data.items[0].name).toBe("Banquet Chair Gold");

    const badCsv = await request("post", "/api/admin/equipment/import", { csv: "name\nNo category" });
    expect(badCsv.status).toBe(400);
  });

  it("keeps vendor gear submissions as unverified drafts until an admin approves them", async () => {
    mockStore.vendors["vendor-1"] = { userId: "vendor-user", businessName: "Sound Bros" };
    mockUser = { uid: "vendor-user", role: "vendor" };

    const templates = await request("get", "/api/design/vendor/equipment/templates");
    expect(templates.status).toBe(200);
    expect(templates.data.templates.some((t: any) => t.key === "round_table")).toBe(true);

    // Vendor tries to self-verify/self-activate; server must force draft/privatized fields.
    const submitted = await request("post", "/api/design/vendor/equipment", {
      name: "Vendor PA Speaker",
      category: "speaker",
      footprintWidthM: 0.5,
      footprintDepthM: 0.45,
      heightM: 0.8,
      unitPricePaise: 900000,
      verified: true,
      active: true,
      source: "admin",
    });
    expect(submitted.status).toBe(201);
    const item = submitted.data.item;
    expect(item).toMatchObject({
      name: "Vendor PA Speaker",
      vendorId: "vendor-1",
      source: "vendor",
      verified: false,
      active: false,
    });
    const itemId = item.equipmentId;

    // Vendor can list and edit its own unapproved draft; still cannot self-verify.
    mockUser = { uid: "vendor-user", role: "vendor" };
    const myList = await request("get", "/api/design/vendor/equipment");
    expect(myList.status).toBe(200);
    expect(myList.data.items).toHaveLength(1);

    const edited = await request("patch", `/api/design/vendor/equipment/${itemId}`, {
      notes: "Includes stand and cable",
      verified: true,
      active: true,
    });
    expect(edited.status).toBe(200);
    expect(edited.data.item).toMatchObject({
      notes: "Includes stand and cable",
      verified: false,
      active: false,
      source: "vendor",
    });

    // Not available in the planner catalog while unverified
    mockUser = { uid: "customer-1", role: "user" };
    const catalog = await request("get", "/api/design/equipment");
    expect(catalog.status).toBe(200);
    expect(catalog.data.items).toHaveLength(0);

    // Another vendor cannot edit/delete it
    mockStore.vendors["vendor-2"] = { userId: "vendor-2-user", businessName: "Other Vendor" };
    mockUser = { uid: "vendor-2-user", role: "vendor" };
    expect(
      (await request("patch", `/api/design/vendor/equipment/${itemId}`, { notes: "hijack" })).status
    ).toBe(403);
    expect((await request("delete", `/api/design/vendor/equipment/${itemId}`)).status).toBe(403);

    // Admin sees it in the pending vendor source filter and approves it
    mockUser = { uid: "admin-1", role: "admin" };
    const pending = await request("get", "/api/admin/equipment?source=vendor&verified=false");
    expect(pending.status).toBe(200);
    expect(pending.data.items.map((i: any) => i.equipmentId)).toEqual([itemId]);

    const approved = await request("patch", `/api/admin/equipment/${itemId}`, {
      verified: true,
      active: true,
    });
    expect(approved.status).toBe(200);
    expect(approved.data.item).toMatchObject({ verified: true, active: true });

    mockUser = { uid: "customer-1", role: "user" };
    const catalogAfter = await request("get", "/api/design/equipment");
    expect(catalogAfter.data.items.map((i: any) => i.equipmentId)).toEqual([itemId]);

    // Approved equipment is locked for the vendor
    mockUser = { uid: "vendor-user", role: "vendor" };
    const lockedEdit = await request("patch", `/api/design/vendor/equipment/${itemId}`, {
      notes: "change after approval",
    });
    expect(lockedEdit.status).toBe(409);
    expect(lockedEdit.data.code).toBe("VENDOR_GEAR_LOCKED");
    const lockedDelete = await request("delete", `/api/design/vendor/equipment/${itemId}`);
    expect(lockedDelete.status).toBe(409);
  });

  it("manages equipment kits/packages and exposes verified active kits with priced items", async () => {
    mockUser = { uid: "admin-1", role: "admin" };
    const table = await createEquipment({
      name: "Round Table 6ft",
      category: "round_table",
      footprintWidthM: 1.8,
      footprintDepthM: 1.8,
      unitPricePaise: 150000,
    });
    const chair = await createEquipment({
      name: "Banquet Chair",
      category: "chair",
      footprintWidthM: 0.5,
      footprintDepthM: 0.5,
      unitPricePaise: 5000,
    });
    const unverified = await createEquipment({
      name: "Draft Speaker",
      category: "speaker",
      footprintWidthM: 0.5,
      footprintDepthM: 0.5,
      verified: false,
    });

    const created = await request("post", "/api/admin/equipment/kits", {
      name: "Table + 8 Chairs",
      description: "Standard banquet set",
      items: [
        { equipmentId: table.equipmentId, quantity: 1 },
        { equipmentId: chair.equipmentId, quantity: 8 },
      ],
    });
    expect(created.status).toBe(201);
    expect(created.data.kit).toMatchObject({
      name: "Table + 8 Chairs",
      verified: true,
      active: true,
      description: "Standard banquet set",
    });
    const kitId = created.data.kit.kitId;

    const emptyItems = await request("post", "/api/admin/equipment/kits", {
      name: "Empty Kit",
      items: [],
    });
    expect(emptyItems.status).toBe(400);
    expect(emptyItems.data.code).toBe("KIT_INVALID");

    const badQty = await request("post", "/api/admin/equipment/kits", {
      name: "Bad Quantity Kit",
      items: [{ equipmentId: chair.equipmentId, quantity: 0 }],
    });
    expect(badQty.status).toBe(400);

    const unverifiedKit = await request("post", "/api/admin/equipment/kits", {
      name: "Unverified Kit",
      items: [{ equipmentId: unverified.equipmentId, quantity: 1 }],
    });
    expect(unverifiedKit.status).toBe(400);
    expect(unverifiedKit.data.code).toBe("KIT_ITEM_INVALID");

    const adminList = await request("get", "/api/admin/equipment/kits");
    expect(adminList.status).toBe(200);
    expect(adminList.data.kits).toHaveLength(1);

    // Customer planning catalog is expanded and priced
    mockUser = { uid: "customer-1", role: "user" };
    const catalog = await request("get", "/api/design/kits");
    expect(catalog.status).toBe(200);
    expect(catalog.data.kits).toHaveLength(1);
    expect(catalog.data.kits[0]).toMatchObject({
      kitId,
      name: "Table + 8 Chairs",
      totalPricePaise: 150000 + 8 * 5000,
      hasUnpricedItems: false,
    });
    expect(catalog.data.kits[0].items).toHaveLength(2);
    expect(catalog.data.kits[0].items[0]).toMatchObject({
      equipmentId: table.equipmentId,
      quantity: 1,
      name: "Round Table 6ft",
    });

    // Deactivating hides from customer catalog; editing quantities updates price
    mockUser = { uid: "admin-1", role: "admin" };
    const updated = await request("patch", `/api/admin/equipment/kits/${kitId}`, {
      active: false,
      items: [
        { equipmentId: table.equipmentId, quantity: 1 },
        { equipmentId: chair.equipmentId, quantity: 10 },
      ],
    });
    expect(updated.status).toBe(200);
    expect(updated.data.kit.active).toBe(false);

    mockUser = { uid: "customer-1", role: "user" };
    const hidden = await request("get", "/api/design/kits");
    expect(hidden.data.kits).toHaveLength(0);

    mockUser = { uid: "admin-1", role: "admin" };
    const reactivated = await request("patch", `/api/admin/equipment/kits/${kitId}`, {
      active: true,
    });
    expect(reactivated.status).toBe(200);
    const repriced = await request("get", "/api/admin/equipment/kits");
    expect(repriced.data.kits[0].items[1].quantity).toBe(10);

    const removed = await request("delete", `/api/admin/equipment/kits/${kitId}`);
    expect(removed.status).toBe(200);
    const missing = await request("delete", `/api/admin/equipment/kits/${kitId}`);
    expect(missing.status).toBe(404);
  });

  it("serves category templates and validates empty CSV/body errors", async () => {
    const templates = await request("get", "/api/admin/equipment/templates");
    expect(templates.status).toBe(200);
    expect(templates.data.templates.some((t: any) => t.key === "round_table")).toBe(true);
    expect(templates.data.templates.some((t: any) => t.key === "foh_desk")).toBe(true);

    const empty = await request("post", "/api/admin/equipment/import", { csv: "" });
    expect(empty.status).toBe(400);
  });
});

describe("Design / 2D Space Planning API", () => {
  async function seedLibrary() {
    const table = await createEquipment({
      name: "Round Table 6ft",
      category: "round_table",
      footprintWidthM: 1.8,
      footprintDepthM: 1.8,
      unitPricePaise: 150000,
      vendorId: "vendor-table",
    });
    const chair = await createEquipment({
      name: "Banquet Chair Gold",
      category: "chair",
      footprintWidthM: 0.5,
      footprintDepthM: 0.5,
      heightM: 0.95,
      unitPricePaise: 5000,
      vendorId: "vendor-chair",
    });
    const foh = await createEquipment({
      name: "FOH Control Desk",
      category: "foh_desk",
      footprintWidthM: 2.4,
      footprintDepthM: 1.2,
      heightM: 1.0,
      unitPricePaise: 250000,
      vendorId: "vendor-foh",
    });
    return { table, chair, foh };
  }

  it("resolves venue dimensions from Firestore, uses the verified equipment library and saves a priced plan", async () => {
    const { table, chair, foh } = await seedLibrary();
    mockUser = { uid: "customer-1", role: "user" };

    mockStore.venues["venue-1"] = {
      name: "Grand Hall",
      technicalSpecifications: {
        spatial: {
          source: "Architectural plan A-101",
          lengthM: 30,
          widthM: 30,
          ceilingHeightM: 4.0,
          exits: [
            { id: "EX-1", label: "South Main", clearWidthM: 2.4 },
            { id: "EX-2", label: "East Side", clearWidthM: 2.0 },
          ],
        },
      },
    };

    const res = await request("post", "/api/design/generate", {
      venueId: "venue-1",
      eventType: "wedding",
      guestCount: 200,
      eventTitle: "Riya & Kabir Wedding",
      workflowId: "wf-1",
    });
    expect(res.status).toBe(201);
    const design = res.data.design;
    expect(design.designId).toBeTruthy();
    expect(design.ownerId).toBe("customer-1");
    expect(design.venueName).toBe("Grand Hall");
    expect(design.room).toMatchObject({ lengthM: 30, widthM: 30, ceilingHeightM: 4.0, source: "Architectural plan A-101" });
    expect(design.workflowId).toBe("wf-1");
    expect(design.validation.passed).toBe(true);
    expect(design.seatedCapacity).toBeGreaterThanOrEqual(200);
    expect(design.requiresReview).toBe(true);

    // equipment catalog values were used
    const tableObj = design.objects.find((o: any) => o.type === "round_table");
    expect(tableObj.equipmentId).toBe(table.equipmentId);
    expect(tableObj.metadata.unitPricePaise).toBe(150000);
    expect(design.objects.find((o: any) => o.type === "foh_desk").equipmentId).toBe(foh.equipmentId);
    const tableBom = design.bom.find((b: any) => b.itemType === "round_table");
    expect(tableBom.unitPricePaise).toBe(150000);
    expect(tableBom.pricingStatus).toBe("catalog_priced");
    const chairBom = design.bom.find((b: any) => b.itemType === "chair");
    expect(chairBom.equipmentId).toBe(chair.equipmentId);
    expect(chairBom.quantity).toBe(design.seatedCapacity);
    expect(chairBom.lineTotalPaise).toBe(design.seatedCapacity * 5000);

    // exits came from venue spatial profile (no wall supplied -> still sourced from venue, assigned automatically)
    expect(design.exits).toHaveLength(2);
    expect(design.exits.map((e: any) => e.label)).toEqual(["South Main", "East Side"]);
  });

  it("rejects missing room data and unknown venues with actionable errors", async () => {
    mockUser = { uid: "customer-1", role: "user" };
    const noDims = await request("post", "/api/design/generate", {
      eventType: "wedding",
      guestCount: 100,
      room: {},
    });
    expect(noDims.status).toBe(400);
    expect(noDims.data.code).toBe("ROOM_DIMENSIONS_MISSING");
    expect(noDims.data.error).toMatch(/Room dimensions are missing/);

    const noVenue = await request("post", "/api/design/generate", {
      venueId: "venue-does-not-exist",
      eventType: "wedding",
      guestCount: 100,
    });
    expect(noVenue.status).toBe(404);
    expect(noVenue.data.code).toBe("VENUE_NOT_FOUND");

    const badVenueProfile = await request("post", "/api/design/generate", {
      venueId: "venue-nodims",
      eventType: "birthday",
      guestCount: 50,
    });
    // venue wasn't seeded -> 404; seed now an incomplete profile
    expect(badVenueProfile.status).toBe(404);
    mockStore.venues["venue-nodims"] = { name: "No Dims", technicalSpecifications: { spatial: { areaM2: 300 } } };
    const stillNoDims = await request("post", "/api/design/generate", {
      venueId: "venue-nodims",
      eventType: "birthday",
      guestCount: 50,
    });
    expect(stillNoDims.status).toBe(400);
    expect(stillNoDims.data.code).toBe("ROOM_DIMENSIONS_MISSING");
  });

  it("lists venue spatial profiles and the signed-in user's events for the planner picker", async () => {
    mockUser = { uid: "customer-1", role: "user" };
    mockStore.venues["venue-1"] = {
      name: "Grand Hall",
      technicalSpecifications: { spatial: { lengthM: 30, widthM: 24, ceilingHeightM: 4.2, source: "Plan A-1" } },
    };
    mockStore.venues["venue-open"] = {
      name: "Open Lawns",
      technicalSpecifications: { spatial: { lengthM: 40, widthM: 30, openSky: true, source: "Site plan" } },
    };
    mockStore.venues["venue-nodims"] = {
      name: "No Dimensions Hall",
      technicalSpecifications: { spatial: { areaM2: 300 } },
    };
    mockStore.events["evt-1"] = {
      customerId: "customer-1",
      title: "Riya & Kabir Wedding",
      status: "draft",
      guestCount: 220,
      eventDate: "2027-02-14T00:00:00.000Z",
      venueId: "venue-1",
      workflowId: "wf-9",
      requirements: { eventType: "wedding" },
    };
    mockStore.events["evt-2"] = {
      customerId: "other-user",
      title: "Other Event",
      guestCount: 50,
    };

    const venues = await request("get", "/api/design/venues");
    expect(venues.status).toBe(200);
    expect(venues.data.venues.map((v: any) => v.venueId)).toEqual(["venue-1", "venue-open"]);
    expect(venues.data.venues[0]).toMatchObject({
      name: "Grand Hall",
      lengthM: 30,
      widthM: 24,
      ceilingHeightM: 4.2,
      openSky: false,
    });
    expect(venues.data.venues[1]).toMatchObject({ openSky: true });
    expect(venues.data.venues[1].ceilingHeightM).toBeUndefined();

    const events = await request("get", "/api/design/events");
    expect(events.status).toBe(200);
    expect(events.data.events).toHaveLength(1);
    expect(events.data.events[0]).toMatchObject({
      eventId: "evt-1",
      title: "Riya & Kabir Wedding",
      guestCount: 220,
      eventType: "wedding",
      venueId: "venue-1",
      workflowId: "wf-9",
    });
    expect(events.data.events.some((e: any) => e.title === "Other Event")).toBe(false);

    // Event with only userId (legacy) still works via fallback
    mockStore.events = {
      "evt-legacy": {
        userId: "customer-1",
        title: "Legacy Birthday",
        guestCount: 60,
        requirements: { eventType: "birthday" },
      },
    };
    const fallback = await request("get", "/api/design/events");
    expect(fallback.data.events[0]).toMatchObject({
      eventId: "evt-legacy",
      eventType: "birthday",
      guestCount: 60,
    });
  });

  it("generates open-ground plans with no ceiling limit from a venue or direct request", async () => {
    mockUser = { uid: "customer-1", role: "user" };
    mockStore.venues["venue-open"] = {
      name: "Open Lawns",
      technicalSpecifications: {
        spatial: { lengthM: 40, widthM: 30, openSky: true, source: "Open ground site plan" },
      },
    };
    const res = await request("post", "/api/design/generate", {
      venueId: "venue-open",
      eventType: "birthday",
      guestCount: 150,
    });
    expect(res.status).toBe(201);
    const design = res.data.design;
    expect(design.room).toMatchObject({ openSky: true, ceilingHeightM: null, areaM2: 1200 });
    expect(design.assumptions.join(" ")).toMatch(/no ceiling limit/i);

    const id = design.designId;
    const scene = await request("get", `/api/design/${id}/export?format=scene3d`);
    expect(scene.status).toBe(200);
    expect(scene.data.scene.room).toMatchObject({ openSky: true, ceilingHeightM: null });
    const svg = await request("get", `/api/design/${id}/export?format=svg`);
    expect(svg.data).toContain("no ceiling limit");

    // Direct openSky room: any supplied ceilingHeightM is ignored, not treated as a limit.
    const direct = await request("post", "/api/design/preview", {
      eventType: "wedding",
      guestCount: 120,
      room: { lengthM: 30, widthM: 24, ceilingHeightM: 2.2, openSky: true },
    });
    expect(direct.status).toBe(200);
    expect(direct.data.design.room).toMatchObject({ openSky: true, ceilingHeightM: null });
  });

  it("previews plans without saving and enforces ownership on load/list/revision/export/delete", async () => {
    mockUser = { uid: "customer-1", role: "user" };
    const preview = await request("post", "/api/design/preview", {
      eventType: "corporate_conference",
      guestCount: 120,
      room: { lengthM: 20, widthM: 22 },
    });
    expect(preview.status).toBe(200);
    expect(preview.data.design.validation.passed).toBe(true);
    expect(preview.data.design.designId).toBeUndefined();

    const listAfterPreview = await request("get", "/api/design");
    expect(listAfterPreview.status).toBe(200);
    expect(listAfterPreview.data.designs).toHaveLength(0);

    const created = await request("post", "/api/design/generate", {
      eventType: "birthday",
      guestCount: 40,
      room: { lengthM: 16, widthM: 16 },
    });
    expect(created.status).toBe(201);
    const id = created.data.design.designId;

    const ownerGet = await request("get", `/api/design/${id}`);
    expect(ownerGet.status).toBe(200);
    expect(ownerGet.data.design.designId).toBe(id);

    const ownerList = await request("get", "/api/design");
    expect(ownerList.data.designs).toHaveLength(1);

    // another customer cannot read or edit
    mockUser = { uid: "customer-2", role: "user" };
    expect((await request("get", `/api/design/${id}`)).status).toBe(403);
    expect((await request("post", `/api/design/${id}/revision`, { operations: [{ op: "lock", objectId: "stage" }] })).status).toBe(403);
    expect((await request("get", `/api/design/${id}/export?format=svg`)).status).toBe(403);
    expect((await request("delete", `/api/design/${id}`)).status).toBe(403);
    const otherList = await request("get", "/api/design");
    expect(otherList.data.designs).toHaveLength(0);

    // admin can see all and access any
    mockUser = { uid: "admin-1", role: "admin" };
    const adminAll = await request("get", "/api/design?all=true");
    expect(adminAll.data.designs).toHaveLength(1);
    expect((await request("get", `/api/design/${id}`)).status).toBe(200);

    // owner deletes
    mockUser = { uid: "customer-1", role: "user" };
    expect((await request("delete", `/api/design/${id}`)).status).toBe(200);
    expect((await request("get", `/api/design/${id}`)).status).toBe(404);

    // missing auth
    mockUser = null;
    expect((await request("get", "/api/design/equipment")).status).toBe(401);
  });

  it("applies drag/edit revisions: move, lock, add catalog equipment, recompute BOM and validate collisions", async () => {
    const { table: catalogTable } = await seedLibrary();
    mockUser = { uid: "customer-1", role: "user" };
    const created = await request("post", "/api/design/generate", {
      eventType: "wedding",
      guestCount: 80,
      room: { lengthM: 24, widthM: 20 },
    });
    expect(created.status).toBe(201);
    const plan = created.data.design;
    const id = plan.designId;
    const tables = plan.objects.filter((o: any) => o.type === "round_table");
    expect(tables.length).toBeGreaterThan(1);

    // move a table
    const moved = await request("post", `/api/design/${id}/revision`, {
      operations: [{ op: "move", objectId: tables[0].id, x: tables[0].x - 0.3, y: tables[0].y }],
    });
    expect(moved.status).toBe(200);
    expect(moved.data.design.version).toBe(2);
    expect(moved.data.design.designId).toBe(id);
    expect(moved.data.design.ownerId).toBe("customer-1");
    expect(moved.data.design.downstreamStale).toBe(true);
    expect(moved.data.design.staleArtifacts).toContain("bom");
    expect(moved.data.design.validation.passed).toBe(true);

    // lock and verify locked edit fails with 409
    const locked = await request("post", `/api/design/${id}/revision`, {
      operations: [{ op: "lock", objectId: tables[1].id, locked: true }],
    });
    expect(locked.status).toBe(200);
    const blocked = await request("post", `/api/design/${id}/revision`, {
      operations: [{ op: "move", objectId: tables[1].id, x: 5, y: 5 }],
    });
    expect(blocked.status).toBe(409);
    expect(blocked.data.code).toBe("OBJECT_LOCKED");

    // overlapping move is saved with explicit validation errors (honest, not silent)
    const overlap = await request("post", `/api/design/${id}/revision`, {
      operations: [{ op: "move", objectId: tables[0].id, x: tables[1].x, y: tables[1].y }],
    });
    expect(overlap.status).toBe(200);
    expect(overlap.data.design.validation.passed).toBe(false);
    expect(overlap.data.design.validation.issues.some((i: any) => i.code === "OBJECT_OVERLAP")).toBe(true);

    // add verified catalog equipment: server uses catalog price/dimensions
    const initialTableQty = plan.bom.find((b: any) => b.itemType === "round_table").quantity;
    const addRes = await request("post", `/api/design/${id}/revision`, {
      operations: [
        {
          op: "add",
          object: {
            type: "round_table",
            label: "Fake",
            x: 18,
            y: 18,
            width: 3.5,
            depth: 3.5,
            equipmentId: catalogTable.equipmentId,
            metadata: { unitPricePaise: 1, bomQuantity: 5000 },
          },
        },
      ],
    });
    expect(addRes.status).toBe(200);
    const added = addRes.data.design.objects[addRes.data.design.objects.length - 1];
    expect(added.equipmentId).toBe(catalogTable.equipmentId);
    expect(added).toBeTruthy();
    expect(added.width).toBe(1.8);
    expect(added.label).toBe("Round Table 6ft");
    const addedLine = addRes.data.design.bom.find((b: any) => b.equipmentId === catalogTable.equipmentId);
    expect(addedLine.unitPricePaise).toBe(150000);
    expect(addedLine.quantity).toBe(initialTableQty + 1);

    // unknown/unverified equipment rejected
    const badAdd = await request("post", `/api/design/${id}/revision`, {
      operations: [{ op: "add", object: { type: "table", x: 4, y: 4, width: 1, depth: 1, equipmentId: "eq-ghost" } }],
    });
    expect(badAdd.status).toBe(400);
    expect(badAdd.data.code).toBe("EQUIPMENT_NOT_VERIFIED");

    // invalid revision shapes rejected
    const emptyOps = await request("post", `/api/design/${id}/revision`, { operations: [] });
    expect(emptyOps.status).toBe(400);
    const missingObj = await request("post", `/api/design/${id}/revision`, {
      operations: [{ op: "move", objectId: "ghost", x: 1, y: 1 }],
    });
    expect(missingObj.status).toBe(400);
    expect(missingObj.data.error).toMatch(/not found/i);
  });

  it("exports exact 2D SVG, 3D isometric SVG, 3D scene JSON and plan JSON from the saved design", async () => {
    mockUser = { uid: "customer-1", role: "user" };
    const created = await request("post", "/api/design/generate", {
      eventType: "wedding",
      guestCount: 100,
      eventTitle: "Export Test <Wedding>",
      room: { lengthM: 24, widthM: 20 },
    });
    const plan = created.data.design;
    const id = plan.designId;

    const svg = await request("get", `/api/design/${id}/export?format=svg`);
    expect(svg.status).toBe(200);
    expect(svg.headers["content-type"]).toMatch(/image\/svg\+xml/);
    expect(svg.headers["content-disposition"]).toMatch(/inline; filename="event-plan-v1-r1\.svg"/);
    expect(svg.data).toContain("<svg");
    expect(svg.data).toContain("Export Test &lt;Wedding&gt;");
    expect(svg.data).toContain("MAIN STAGE");
    expect(svg.data).toContain("PRELIMINARY");

    const svgDl = await request("get", `/api/design/${id}/export?format=svg&download=true`);
    expect(svgDl.headers["content-disposition"]).toMatch(/attachment; filename="event-plan-v1-r1\.svg"/);

    const svg3d = await request("get", `/api/design/${id}/export?format=svg3d`);
    expect(svg3d.status).toBe(200);
    expect(svg3d.headers["content-type"]).toMatch(/image\/svg\+xml/);
    expect(svg3d.data).toContain("PRELIMINARY 3D PREVIEW");
    expect(svg3d.data).toContain('data-object-id="stage"');

    const scene = await request("get", `/api/design/${id}/export?format=scene3d`);
    expect(scene.status).toBe(200);
    expect(scene.data.scene.schemaVersion).toBe("EVENT-DESIGN-3D-2026-V1");
    expect(scene.data.scene.boxes.length).toBe(plan.objects.length);
    expect(scene.data.scene.room).toMatchObject({ lengthM: 24, widthM: 20, areaM2: 480 });
    expect(scene.data.scene.cameraPresets.length).toBe(3);

    const json = await request("get", `/api/design/${id}/export?format=json`);
    expect(json.status).toBe(200);
    expect(json.data.design.designId).toBe(id);
    expect(json.data.design.objects.length).toBe(plan.objects.length);

    // Binary/vector downloads (fetch bytes explicitly)
    const binary = (format: string) =>
      axios.request({
        method: "get",
        url: `${baseUrl}/api/design/${id}/export?format=${format}&download=true`,
        responseType: "arraybuffer",
        validateStatus: () => true,
      });

    const png = await binary("png");
    expect(png.status).toBe(200);
    expect(png.headers["content-type"]).toMatch(/image\/png/);
    expect(png.headers["content-disposition"]).toMatch(/attachment; filename="event-plan-v1-r1\.png"/);
    const pngBuf = Buffer.from(png.data);
    expect(pngBuf.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect(pngBuf.length).toBeGreaterThan(10000);

    const pdf = await binary("pdf");
    expect(pdf.status).toBe(200);
    expect(pdf.headers["content-type"]).toMatch(/application\/pdf/);
    expect(pdf.headers["content-disposition"]).toMatch(/event-plan-v1-r1\.pdf/);
    const pdfBuf = Buffer.from(pdf.data);
    expect(pdfBuf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(pdfBuf.length).toBeGreaterThan(5000);
    // Schedule page(s) present in the PDF page tree
    expect(pdfBuf.toString("latin1")).toMatch(/\/Count [2-9]/);

    const dxf = await binary("dxf");
    expect(dxf.status).toBe(200);
    expect(dxf.headers["content-type"]).toMatch(/application\/dxf/);
    expect(dxf.headers["content-disposition"]).toMatch(/event-plan-v1-r1\.dxf/);
    const dxfText = Buffer.from(dxf.data).toString("utf8");
    expect(dxfText).toContain("AC1009");
    expect(dxfText).toContain("ENTITIES");
    expect(dxfText).toContain("CIRCLE");
    expect(dxfText).toContain("PRELIMINARY");
    expect(dxfText).toContain("$INSUNITS");

    const glb = await binary("glb");
    expect(glb.status).toBe(200);
    expect(glb.headers["content-type"]).toMatch(/model\/gltf-binary/);
    expect(glb.headers["content-disposition"]).toMatch(/event-plan-v1-r1\.glb/);
    const glbBuf = Buffer.from(glb.data);
    expect(glbBuf.toString("ascii", 0, 4)).toBe("glTF");
    expect(glbBuf.readUInt32LE(4)).toBe(2);
    expect(glbBuf.readUInt32LE(8)).toBe(glbBuf.length);
    const jsonLen = glbBuf.readUInt32LE(12);
    expect(glbBuf.readUInt32LE(16)).toBe(0x4e4f534a);
    const gltf = JSON.parse(glbBuf.toString("utf8", 20, 20 + jsonLen));
    expect(gltf.asset.version).toBe("2.0");
    expect(gltf.meshes[0].primitives[0].attributes.COLOR_0).toBe(1);
    expect(gltf.accessors[0].count).toBeGreaterThan(24);

    const badFormat = await request("get", `/api/design/${id}/export?format=stl`);
    expect(badFormat.status).toBe(400);
  });

  it("keeps revision history, supports restore/undo, duplicates objects and rejects stale expectedVersion", async () => {
    mockUser = { uid: "customer-1", role: "user" };
    const created = await request("post", "/api/design/generate", {
      eventType: "wedding",
      guestCount: 80,
      room: { lengthM: 24, widthM: 20 },
    });
    expect(created.status).toBe(201);
    const plan = created.data.design;
    const id = plan.designId;
    expect(created.data.historyEntryId).toBeTruthy();

    // Initial history snapshot exists
    const h1 = await request("get", `/api/design/${id}/history`);
    expect(h1.status).toBe(200);
    expect(h1.data.entries).toHaveLength(1);
    expect(h1.data.entries[0]).toMatchObject({ version: 1, revision: 1, label: "Plan generated" });
    const initialEntryId = h1.data.entries[0].entryId;
    const table = plan.objects.find((o: any) => o.type === "round_table");
    const originalX = table.x;

    // Stale expectedVersion is rejected without writing
    const stale = await request("post", `/api/design/${id}/revision`, {
      expectedVersion: 99,
      operations: [{ op: "move", objectId: table.id, x: originalX + 0.5, y: table.y }],
    });
    expect(stale.status).toBe(409);
    expect(stale.data.code).toBe("DESIGN_VERSION_CONFLICT");

    // Move with correct expectedVersion and label
    const moved = await request("post", `/api/design/${id}/revision`, {
      expectedVersion: 1,
      label: "Moved table 01",
      operations: [{ op: "move", objectId: table.id, x: originalX + 0.5, y: table.y }],
    });
    expect(moved.status).toBe(200);
    expect(moved.data.design.version).toBe(2);
    expect(moved.data.historyEntryId).toBeTruthy();
    const movedTable = moved.data.design.objects.find((o: any) => o.id === table.id);
    expect(movedTable.x).toBeCloseTo(originalX + 0.5, 3);

    // Duplicate operation copies metadata and updates BOM/capacity
    const tableCountBefore = moved.data.design.objects.length;
    const dup = await request("post", `/api/design/${id}/revision`, {
      expectedVersion: 2,
      label: "Duplicated table",
      operations: [{ op: "duplicate", objectId: table.id, offsetX: 0.25, offsetY: 0.25 }],
    });
    expect(dup.status).toBe(200);
    expect(dup.data.design.objects.length).toBe(tableCountBefore + 1);
    const copy = dup.data.design.objects[dup.data.design.objects.length - 1];
    expect(copy.id).not.toBe(table.id);
    expect(copy.metadata.seats).toBe(table.metadata.seats);
    expect(dup.data.design.seatedCapacity).toBeGreaterThan(moved.data.design.seatedCapacity);

    const h2 = await request("get", `/api/design/${id}/history`);
    expect(h2.data.entries).toHaveLength(3);
    expect(h2.data.entries[0]).toMatchObject({ version: 3, label: "Duplicated table" });
    expect(h2.data.entries.some((e: any) => e.label === "Moved table 01")).toBe(true);

    // Another user cannot inspect or restore history
    mockUser = { uid: "customer-2", role: "user" };
    expect((await request("get", `/api/design/${id}/history`)).status).toBe(403);
    expect((await request("post", `/api/design/${id}/restore`, { entryId: initialEntryId })).status).toBe(403);

    // Owner restores the initial version as a new forward revision (history kept)
    mockUser = { uid: "customer-1", role: "user" };
    const restored = await request("post", `/api/design/${id}/restore`, { entryId: initialEntryId });
    expect(restored.status).toBe(200);
    expect(restored.data.design.version).toBe(4);
    expect(restored.data.design.objects).toHaveLength(plan.objects.length);
    const restoredTable = restored.data.design.objects.find((o: any) => o.id === table.id);
    expect(restoredTable.x).toBeCloseTo(originalX, 3);
    expect(restored.data.design.downstreamStale).toBe(true);
    expect(restored.data.design.requiresReview).toBe(true);

    const h3 = await request("get", `/api/design/${id}/history`);
    expect(h3.data.entries).toHaveLength(4);
    expect(h3.data.entries[0]).toMatchObject({ version: 4, label: "Restored v1/r1" });
    expect(h3.data.entries[0].restoredFrom).toBe(initialEntryId);

    const missing = await request("post", `/api/design/${id}/restore`, { entryId: "ghost-entry" });
    expect(missing.status).toBe(404);
    expect(missing.data.code).toBe("REVISION_NOT_FOUND");
    const noEntry = await request("post", `/api/design/${id}/restore`, {});
    expect(noEntry.status).toBe(400);
  });

  it("exposes owner-scoped chat-agent space planner tools (draft, summary, suggestions only)", async () => {
    mockUser = { uid: "customer-1", role: "user" };
    const draft = await request("post", "/api/design/agent/create-draft", {
      eventType: "birthday",
      guestCount: 60,
      eventTitle: "Agent Draft Party",
      room: { lengthM: 18, widthM: 18 },
    });
    expect(draft.status).toBe(201);
    expect(draft.data.draft).toMatchObject({
      eventTitle: "Agent Draft Party",
      guestCount: 60,
      requiresReview: true,
      historyEntryId: expect.any(String),
    });
    const id = draft.data.draft.designId;

    const summary = await request("get", `/api/design/agent/${id}/summary`);
    expect(summary.status).toBe(200);
    expect(summary.data.summary.designId).toBe(id);
    expect(summary.data.summary.critiqueGrade).toBeDefined();
    expect(summary.data.summary.safetyStatus).toBeDefined();

    const suggest = await request("post", `/api/design/agent/${id}/suggest`);
    expect(suggest.status).toBe(200);
    expect(suggest.data.mode).toBe("deterministic_fallback");
    expect(suggest.data.review.deterministicCritique.score).toBeGreaterThan(0);

    mockUser = { uid: "customer-2", role: "user" };
    expect((await request("get", `/api/design/agent/${id}/summary`)).status).toBe(403);
    expect((await request("post", `/api/design/agent/${id}/suggest`)).status).toBe(403);

    // Owner immutable: body cannot assign another owner
    mockUser = { uid: "customer-1", role: "user" };
    const spoof = await request("post", "/api/design/agent/create-draft", {
      eventType: "birthday",
      guestCount: 30,
      ownerId: "customer-2",
      room: { lengthM: 15, widthM: 15 },
    });
    expect(spoof.status).toBe(201);
    mockUser = { uid: "customer-2", role: "user" };
    expect((await request("get", `/api/design/agent/${spoof.data.draft.designId}/summary`)).status).toBe(403);
  });

  it("builds plan details (stage plot, run-of-show, safety, critique), stores feedback and runs golden evaluation", async () => {
    mockUser = { uid: "customer-1", role: "user" };
    const created = await request("post", "/api/design/generate", {
      eventType: "corporate_conference",
      guestCount: 160,
      eventTitle: "Annual Summit",
      room: { lengthM: 24, widthM: 24 },
    });
    const id = created.data.design.designId;

    const details = await request("get", `/api/design/${id}/plan-details`);
    expect(details.status).toBe(200);
    expect(details.data.stagePlot.stagePresent).toBe(true);
    expect(details.data.stagePlot.zones.length).toBeGreaterThanOrEqual(3);
    expect(details.data.stagePlot.loadInPath.length).toBeGreaterThan(1);
    expect(details.data.runOfShow.segments.length).toBeGreaterThanOrEqual(7);
    expect(details.data.runOfShow.segments[0].startMin).toBeLessThan(0);
    expect(details.data.safety.status).toBeDefined();
    expect(details.data.safety.exitCount).toBe(2);
    expect(details.data.critique.score).toBeGreaterThan(0);
    expect(["A", "B", "C", "D"]).toContain(details.data.critique.grade);

    // Another user cannot view details or submit feedback
    mockUser = { uid: "customer-2", role: "user" };
    expect((await request("get", `/api/design/${id}/plan-details`)).status).toBe(403);
    expect((await request("post", `/api/design/${id}/feedback`, { decision: "accepted" })).status).toBe(403);
    expect((await request("post", `/api/design/${id}/ai-review`)).status).toBe(403);

    // AI review bridge fails closed to deterministic suggestions if provider unavailable
    mockUser = { uid: "customer-1", role: "user" };
    const ai = await request("post", `/api/design/${id}/ai-review`);
    expect(ai.status).toBe(200);
    expect(ai.data.review.mode).toBe("deterministic_fallback");
    expect(Array.isArray(ai.data.review.layoutSuggestions)).toBe(true);
    expect(Array.isArray(ai.data.review.riskNotes)).toBe(true);
    expect(ai.data.review.deterministicCritique.score).toBeGreaterThan(0);
    const fb = await request("post", `/api/design/${id}/feedback`, {
      decision: "accepted",
      reason: "Works for the summit",
      tags: ["clear-plan", "clear-plan", "good-flow"],
    });
    expect(fb.status).toBe(201);
    expect(fb.data.feedback).toMatchObject({ decision: "accepted" });
    expect(fb.data.feedback.feedbackId).toBeTruthy();
    const badFb = await request("post", `/api/design/${id}/feedback`, { decision: "maybe" });
    expect(badFb.status).toBe(400);

    // Golden evaluation is admin-only and records a run
    expect((await request("post", "/api/design/evaluate")).status).toBe(403);
    mockUser = { uid: "admin-1", role: "admin" };
    const runRes = await request("post", "/api/design/evaluate");
    expect(runRes.status).toBe(200);
    const run = runRes.data.run;
    expect(run.total).toBe(9);
    expect(run.allPassed).toBe(true);
    expect(run.averageScore).toBeGreaterThanOrEqual(90);
    expect(run.failureClusters).toEqual([]);
    expect(run.runId).toBeTruthy();
    const latest = await request("get", "/api/design/evaluate/latest");
    expect(latest.status).toBe(200);
    expect(latest.data.run.runId).toBe(run.runId);

    const summary = await request("get", "/api/design/feedback-summary");
    expect(summary.status).toBe(200);
    expect(summary.data.summary.total).toBe(1);
    expect(summary.data.summary.byDecision.accepted).toBe(1);
    expect(summary.data.summary.topTags.map((t: any) => t.tag)).toContain("clear-plan");
    expect(summary.data.summary.averageCritiqueScore).toBeGreaterThan(0);

    mockUser = { uid: "customer-1", role: "user" };
    expect((await request("get", "/api/design/feedback-summary")).status).toBe(403);
  });

  it("accepts safe PDF/image spec uploads, rejects bad magic, and creates only unverified drafts", async () => {
    mockUser = { uid: "admin-1", role: "admin" };
    const pdf = Buffer.from(
      [
        "%PDF-1.4",
        "1 0 obj",
        "<< /Length 240 >>",
        "stream",
        "BT /F1 12 Tf (Name: QSC K12.2 Speaker) Tj T* (Dimensions: 0.4 x 0.4 x 0.65 m) Tj T* (Weight: 15 kg) Tj T* (Power: 1000W) Tj T* (Price: INR 85,000) Tj ET",
        "endstream",
        "endobj",
        "%%EOF",
      ].join("\n")
    ).toString("base64");
    const pdfRes = await request("post", "/api/admin/equipment/spec-file-draft", {
      fileName: "../spec.pdf",
      mimeType: "application/pdf",
      dataBase64: pdf,
    });
    expect(pdfRes.status).toBe(201);
    expect(pdfRes.data.item).toMatchObject({
      name: "QSC K12.2 Speaker",
      category: "speaker",
      footprintWidthM: 0.4,
      footprintDepthM: 0.4,
      heightM: 0.65,
      weightKg: 15,
      powerDrawW: 1000,
      unitPricePaise: 8500000,
      source: "ai_draft",
      verified: false,
      active: false,
    });

    // Minimal PNG magic + bytes; vision provider mocked in tests
    const png = Buffer.concat([
      Buffer.from("89504e470d0a1a0a", "hex"),
      Buffer.from("fake png bytes for mock vision path"),
    ]).toString("base64");
    const imgRes = await request("post", "/api/admin/equipment/spec-file-draft", {
      fileName: "speaker.png",
      mimeType: "image/png",
      dataBase64: `data:image/png;base64,${png}`,
    });
    expect(imgRes.status).toBe(201);
    expect(imgRes.data.item).toMatchObject({
      name: "Vision Speaker",
      footprintWidthM: 0.5,
      footprintDepthM: 0.4,
      heightM: 0.8,
      unitPricePaise: 4200000,
      source: "ai_draft",
      verified: false,
      active: false,
    });

    const bad = await request("post", "/api/admin/equipment/spec-file-draft", {
      fileName: "payload.exe",
      dataBase64: Buffer.from("MZ-not-a-spec-file").toString("base64"),
    });
    expect(bad.status).toBe(400);
    expect(bad.data.code).toBe("UNSUPPORTED_FILE");

    const badB64 = await request("post", "/api/admin/equipment/spec-file-draft", {
      dataBase64: "not@@valid base64!!",
    });
    expect(badB64.status).toBe(400);

    const empty = await request("post", "/api/admin/equipment/spec-file-draft", {});
    expect(empty.status).toBe(400);

    // Non-admin (customer) blocked by admin middleware
    mockUser = { uid: "customer-1", role: "user" };
    expect(
      (
        await request("post", "/api/admin/equipment/spec-file-draft", {
          dataBase64: pdf,
        })
      ).status
    ).toBe(403);
  });

  it("provides preliminary logistics draft and syncs required technical review holds without auto-approval", async () => {
    mockUser = { uid: "customer-1", role: "user" };
    const created = await request("post", "/api/design/generate", {
      eventType: "wedding",
      guestCount: 120,
      eventTitle: "Logistics Test",
      room: { lengthM: 24, widthM: 20 },
    });
    const id = created.data.design.designId;

    const draft = await request("get", `/api/design/${id}/logistics-draft`);
    expect(draft.status).toBe(200);
    expect(draft.data.draft.loadInSchedule.tasks.length).toBeGreaterThan(3);
    expect(draft.data.draft.runOfShow.cues.length).toBeGreaterThan(3);
    expect(draft.data.draft.assumptions.join(" ")).toMatch(/confirm with venue/i);

    const sync = await request("post", `/api/design/${id}/sync-operations`);
    expect(sync.status).toBe(200);
    expect(sync.data.reviews.requested).toBe(true);
    expect(sync.data.reviews.holds.length).toBeGreaterThanOrEqual(1);
    expect(sync.data.reviews.holds[0]).toMatchObject({
      status: "pending",
      requiredRole: "fire_safety_engineer",
      triggeringStatus: "requires_review",
    });
    expect(sync.data.reviews.note).toMatch(/no booking approval/i);
    expect(sync.data.linkage.eventLinked).toBe(false);
    expect(sync.data.linkage.liveOps.created).toBe(false);
    expect(sync.data.linkage.procurement.status).toBe("draft");
    expect(sync.data.linkage.procurement.packageCount).toBeGreaterThan(0);
    expect(sync.data.linkage.procurement.note).toMatch(/not dispatched/i);
    const procWorkflowId = sync.data.linkage.procurement.workflowId;
    const procPackages = await VendorRfqService.getPackagesByWorkflow(procWorkflowId);
    expect(procPackages.length).toBeGreaterThan(0);
    expect(procPackages.every((p) => p.status === "draft")).toBe(true);

    mockUser = { uid: "customer-2", role: "user" };
    expect((await request("get", `/api/design/${id}/logistics-draft`)).status).toBe(403);
    expect((await request("post", `/api/design/${id}/sync-operations`)).status).toBe(403);
  });

  it("links a synced design to its event record, Live Operations session, and draft procurement without overwriting a live session", async () => {
    mockUser = { uid: "customer-1", role: "user" };
    mockStore.events["evt_design_link"] = {
      eventId: "evt_design_link",
      customerId: "customer-1",
      title: "Linked Design Event",
      status: "confirmed",
      requirements: {},
    };

    const created = await request("post", "/api/design/generate", {
      eventType: "wedding",
      guestCount: 100,
      eventTitle: "Linked Design Event",
      eventId: "evt_design_link",
      workflowId: "wf_design_link",
      room: { lengthM: 24, widthM: 20 },
    });
    expect(created.status).toBe(201);
    const id = created.data.design.designId;

    const first = await request("post", `/api/design/${id}/sync-operations`);
    expect(first.status).toBe(200);
    expect(first.data.linkage.eventLinked).toBe(true);
    expect(first.data.linkage.liveOps.created).toBe(true);
    expect(first.data.linkage.liveOps.sessionId).toBe("live-ros-evt_design_link");
    expect(first.data.linkage.procurement.workflowId).toBe("wf_design_link");
    expect(first.data.linkage.procurement.status).toBe("draft");
    expect(first.data.linkage.procurement.packageCount).toBeGreaterThan(0);

    // Event document carries the plan, stage plot, ROS draft, logistics draft and artifact
    const eventDoc = mockStore.events["evt_design_link"];
    expect(eventDoc.requirements.spacePlan.designId).toBe(id);
    expect(eventDoc.requirements.artifacts.some((a: any) => a.artifactId === `space-plan-${id}`)).toBe(true);
    expect(eventDoc.stagePlot).toBeDefined();
    expect(eventDoc.runOfShowDraft.segments.length).toBeGreaterThan(0);
    expect(eventDoc.logisticsDraft.loadInSchedule.tasks.length).toBeGreaterThan(0);
    const crawlCues = LiveOperationsService.getSession("evt_design_link")?.cues ?? [];
    expect(crawlCues.length).toBeGreaterThan(0);

    // Second sync preserves the running live session and does not duplicate artifacts
    const second = await request("post", `/api/design/${id}/sync-operations`);
    expect(second.status).toBe(200);
    expect(second.data.linkage.liveOps.created).toBe(false);
    expect(second.data.linkage.liveOps.sessionId).toBe("live-ros-evt_design_link");
    expect(mockStore.events["evt_design_link"].requirements.artifacts.filter((a: any) => a.artifactId === `space-plan-${id}`).length).toBe(1);
  });

  it("shares plans with view/comment tokens, supports comments, and revokes links securely", async () => {
    mockUser = { uid: "customer-share-1", role: "user" };
    const created = await request("post", "/api/design/generate", {
      eventType: "wedding",
      guestCount: 80,
      eventTitle: "Shared Plan Test",
      room: { lengthM: 20, widthM: 16 },
    });
    expect(created.status).toBe(201);
    const id = created.data.design.designId;

    // Owner creates view-only + comment-enabled links
    const viewShare = await request("post", `/api/design/${id}/share`, { permission: "view" });
    expect(viewShare.status).toBe(201);
    expect(viewShare.data.share.permission).toBe("view");
    const viewToken = viewShare.data.share.token;
    expect(viewToken).toMatch(/^[a-f0-9]{48}$/);

    const commentShare = await request("post", `/api/design/${id}/share`, { permission: "comment" });
    expect(commentShare.status).toBe(201);
    const commentToken = commentShare.data.share.token;

    const listed = await request("get", `/api/design/${id}/shares`);
    expect(listed.status).toBe(200);
    expect(listed.data.shares.length).toBeGreaterThanOrEqual(2);

    // Unauthenticated visitor reads only the shared plan (no ownerId)
    mockUser = null as any;
    const shared = await request("get", `/api/design/shared/${viewToken}`);
    expect(shared.status).toBe(200);
    expect(shared.data.permission).toBe("view");
    expect(shared.data.design.designId).toBe(id);
    expect(shared.data.design.ownerId).toBeUndefined();
    expect(shared.data.design.bom.length).toBeGreaterThan(0);
    expect(shared.data.details.critique).toBeDefined();

    // View-only token rejects comments; comment token accepts named review comments
    const rejected = await request("post", `/api/design/shared/${viewToken}/comments`, {
      authorName: "Reviewer",
      text: "Not allowed on view-only link",
    });
    expect(rejected.status).toBe(403);
    expect(rejected.data.code).toBe("DESIGN_SHARE_VIEW_ONLY");

    const added = await request("post", `/api/design/shared/${commentToken}/comments`, {
      authorName: "Priya Reviewer",
      text: "Please widen the center aisle slightly.",
    });
    expect(added.status).toBe(201);
    expect(added.data.comment.authorName).toBe("Priya Reviewer");
    expect(added.data.comment.viaShare).toBe(true);

    // Owner can add a comment and read the thread; comments never alter geometry
    mockUser = { uid: "customer-share-1", role: "user" };
    const ownerComment = await request("post", `/api/design/${id}/comments`, {
      text: "Acknowledged - will review with the venue.",
    });
    expect(ownerComment.status).toBe(201);
    const thread = await request("get", `/api/design/${id}/comments`);
    expect(thread.status).toBe(200);
    expect(thread.data.comments.length).toBe(2);
    const afterComments = await request("get", `/api/design/${id}`);
    expect(afterComments.data.design.version).toBe(created.data.design.version);
    expect(afterComments.data.design.revision).toBe(created.data.design.revision);

    // Another user cannot create/revoke shares
    mockUser = { uid: "customer-share-2", role: "user" };
    expect((await request("post", `/api/design/${id}/share`, { permission: "view" })).status).toBe(403);
    expect((await request("delete", `/api/design/${id}/shares/${viewToken}`)).status).toBe(403);

    // Revocation takes effect immediately for public access
    mockUser = { uid: "customer-share-1", role: "user" };
    const revoked = await request("delete", `/api/design/${id}/shares/${viewToken}`);
    expect(revoked.status).toBe(200);
    expect(revoked.data.revoked).toBe(true);
    mockUser = null as any;
    const afterRevoke = await request("get", `/api/design/shared/${viewToken}`);
    expect(afterRevoke.status).toBe(404);
    expect(afterRevoke.data.code).toBe("DESIGN_SHARE_REVOKED");
    expect((await request("get", `/api/design/shared/not-a-token`)).status).toBe(404);
  });

  it("extracts spec-sheet text into unverified draft equipment and imports vendor CSV drafts safely", async () => {
    mockUser = { uid: "admin-1", role: "admin" };
    const spec = await request("post", "/api/admin/equipment/spec-draft", {
      text: [
        "Name: JBL SRX 725",
        "2-way passive speaker",
        "Dimensions: 612 x 381 x 405 mm",
        "Weight: 27 kg",
        "Power: 1500W",
        "Voltage: 230V",
        "Price: INR 85,000",
      ].join("\n"),
    });
    expect(spec.status).toBe(201);
    expect(spec.data.missingFields).toEqual([]);
    expect(spec.data.item).toMatchObject({
      name: "JBL SRX 725",
      category: "speaker",
      footprintWidthM: 0.612,
      footprintDepthM: 0.381,
      heightM: 0.405,
      weightKg: 27,
      powerDrawW: 1500,
      voltageV: 230,
      unitPricePaise: 8500000,
      source: "ai_draft",
      verified: false,
      active: false,
    });
    const incomplete = await request("post", "/api/admin/equipment/spec-draft", {
      text: "Mystery box\nNo dimensions here",
    });
    expect(incomplete.status).toBe(422);
    expect(incomplete.data.missingFields).toEqual(
      expect.arrayContaining(["category", "footprintWidthM", "footprintDepthM", "heightM"])
    );

    mockStore.vendors["vendor-1"] = { userId: "vendor-user", businessName: "Sound Bros" };
    mockUser = { uid: "vendor-user", role: "vendor" };
    const csv = [
      "name,category,footprintWidthM,footprintDepthM,heightM,unitPriceInr,verified,active",
      "Vendor Chair,chair,0.5,0.5,0.9,450,true,true",
      "=CMD(),chair,0.5,0.5,0.9,500,false,false",
    ].join("\n");
    const imported = await request("post", "/api/design/vendor/equipment/import", { csv });
    expect(imported.status).toBe(200);
    expect(imported.data.created).toHaveLength(2);
    expect(imported.data.created[0]).toMatchObject({
      name: "Vendor Chair",
      vendorId: "vendor-1",
      source: "vendor",
      verified: false,
      active: false,
    });
    // Spreadsheet formula triggers are neutralised in imported labels
    expect(imported.data.created[1].name).toBe("'=CMD()");
    const myGear = await request("get", "/api/design/vendor/equipment");
    expect(myGear.data.items.map((i: any) => i.name)).toContain("Vendor Chair");

    // Vendor claim spoofing: vendorId claim must match the vendor profile owner
    mockUser = { uid: "attacker-user", role: "vendor", vendorId: "vendor-1" };
    expect((await request("get", "/api/design/vendor/equipment")).status).toBe(403);

    // Suspended vendor cannot submit or list gear
    mockStore.vendors["vendor-1"].status = "suspended";
    mockUser = { uid: "vendor-user", role: "vendor" };
    expect((await request("get", "/api/design/vendor/equipment")).status).toBe(403);
    expect(
      (
        await request("post", "/api/design/vendor/equipment", {
          name: "Blocked Speaker",
          category: "speaker",
          footprintWidthM: 0.5,
          footprintDepthM: 0.5,
        })
      ).status
    ).toBe(403);
  });
});
