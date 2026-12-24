/**
 * Applies the initial launch-region scope to Firestore.
 *
 * Launch regions for now: CG, MP, OD, MH, UK, DEL-NCR, TG, GJ.
 *  - locations: active=true + launchRegion code for launch regions, false otherwise
 *  - venues/vendors: status="active" when location is in a launch region, else "inactive"
 *
 * Reversible: re-run with more regions later to re-activate.
 *
 * Run: node scripts/apply-launch-regions.js
 */
"use strict";

const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
if (!credPath || !fs.existsSync(credPath)) {
  console.error("[FATAL] GOOGLE_APPLICATION_CREDENTIALS missing or file not found:", credPath);
  process.exit(1);
}
initializeApp({ credential: cert(JSON.parse(fs.readFileSync(credPath, "utf8"))) });
const db = getFirestore("user-data");

const BACKEND_OUT = path.join(__dirname, "..", "data_audit");
const ROOT_OUT = path.join(__dirname, "..", "..", "data_audit");

const STATE_TO_REGION = {
  chhattisgarh: "CG",
  "madhya pradesh": "MP",
  odisha: "OD",
  maharashtra: "MH",
  uttarakhand: "UK",
  telangana: "TG",
  delhi: "DEL-NCR",
  gujarat: "GJ",
};

const NCR_CITIES = new Set([
  "delhi", "new delhi", "gurugram", "gurgaon", "faridabad", "noida",
  "greater noida", "ghaziabad", "bahadurgarh", "sonipat", "meerut",
]);

// Explicit overrides for unresolved/ambiguous location records
const CITY_FALLBACK_REGION = {
  "new delhi": "DEL-NCR",
  "greater noida": "DEL-NCR",
  ghaziabad: "DEL-NCR",
  sonipat: "DEL-NCR",
  gurgaon: "DEL-NCR",
  ahmednagar: "MH",
  aurangabad: "MH",
  naukuchiatal: "UK",
};
const EXCLUDE_LOCATION_IDS = new Set(["loc_india", "loc_dholpur"]);

function norm(s) {
  return String(s || "").toLowerCase().replace(/[^a-z]+/g, " ").trim();
}

function parseCsvLine(line) {
  const out = [];
  let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; }
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

function loadResolvedStates() {
  const map = new Map();
  const csvPath = path.join(BACKEND_OUT, "locations_audit.csv");
  if (!fs.existsSync(csvPath)) return map;
  const lines = fs.readFileSync(csvPath, "utf8").replace(/^\ufeff/, "").split(/\r?\n/).filter(Boolean);
  const hdr = parseCsvLine(lines[0]);
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const row = {};
    hdr.forEach((h, idx) => (row[h] = cols[idx] || ""));
    map.set(row.record_id, { resolvedState: row.resolved_state || "", resolvedCountry: row.resolved_country || "" });
  }
  return map;
}

function regionForLocation(loc, geo) {
  const id = loc.locationId || loc.id;
  if (EXCLUDE_LOCATION_IDS.has(id)) return null;
  const city = norm(loc.city);
  const stateField = norm(loc.state);
  const resolved = norm(geo?.resolvedState || "");

  // NCR cities always map to DEL-NCR (Delhi, Gurugram, Noida, Faridabad, Ghaziabad, ...)
  if (NCR_CITIES.has(city)) return "DEL-NCR";
  if (CITY_FALLBACK_REGION[city]) return CITY_FALLBACK_REGION[city];

  // resolved state from geocoding first (fixes "state" holding city/district names)
  if (STATE_TO_REGION[resolved]) return STATE_TO_REGION[resolved];
  if (STATE_TO_REGION[stateField]) return STATE_TO_REGION[stateField];

  // Haryana / UP locations that are core NCR but geocoded state isn't a launch state
  if ((resolved === "haryana" || resolved === "uttar pradesh") && NCR_CITIES.has(city)) return "DEL-NCR";

  return null;
}

function csvEscape(v) {
  const s = v === undefined || v === null ? "" : String(v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

async function commitBatches(updates) {
  let written = 0;
  for (let i = 0; i < updates.length; i += 400) {
    const batch = db.batch();
    for (const u of updates.slice(i, i + 400)) batch.set(u.ref, u.data, { merge: true });
    await batch.commit();
    written += Math.min(400, updates.length - i);
    if (written % 4000 < 400 || written === updates.length) console.log(`  written ${written}/${updates.length}`);
  }
  return written;
}

async function main() {
  console.log("=== Applying launch regions: CG, MP, OD, MH, UK, DEL-NCR, TG, GJ ===");
  const geoMap = loadResolvedStates();
  const [locsSnap, venuesSnap, vendorsSnap] = await Promise.all([
    db.collection("locations").get(),
    db.collection("venues").get(),
    db.collection("vendors").get(),
  ]);

  const locUpdates = [];
  const activeLocationIds = new Map(); // id -> region
  const regionCounts = {};
  for (const doc of locsSnap.docs) {
    const loc = { id: doc.id, ...doc.data() };
    const id = loc.locationId || doc.id;
    const region = regionForLocation(loc, geoMap.get(id));
    if (region) {
      activeLocationIds.set(id, region);
      regionCounts[region] = (regionCounts[region] || 0) + 1;
    }
    locUpdates.push({
      ref: db.collection("locations").doc(doc.id),
      data: { active: Boolean(region), launchRegion: region, updatedAt: new Date().toISOString() },
    });
  }

  const venueUpdates = [];
  const venueCountsByRegion = {};
  for (const doc of venuesSnap.docs) {
    const v = doc.data();
    const region = activeLocationIds.get(v.locationId) || null;
    const status = region ? "active" : "inactive";
    if (region) venueCountsByRegion[region] = (venueCountsByRegion[region] || 0) + 1;
    venueUpdates.push({
      ref: db.collection("venues").doc(doc.id),
      data: { status, launchRegion: region, updatedAt: new Date().toISOString() },
    });
  }

  const vendorUpdates = [];
  const vendorCountsByRegion = {};
  for (const doc of vendorsSnap.docs) {
    const v = doc.data();
    const region = activeLocationIds.get(v.locationId) || null;
    const status = region ? "active" : "inactive";
    if (region) vendorCountsByRegion[region] = (vendorCountsByRegion[region] || 0) + 1;
    vendorUpdates.push({
      ref: db.collection("vendors").doc(doc.id),
      data: { status, launchRegion: region, updatedAt: new Date().toISOString() },
    });
  }

  const activeVenues = venueUpdates.filter((u) => u.data.status === "active").length;
  const activeVendors = vendorUpdates.filter((u) => u.data.status === "active").length;
  console.log("Locations:", activeLocationIds.size, "active /", locsSnap.size, "by region:", JSON.stringify(regionCounts));
  console.log("Venues:", activeVenues, "active /", venuesSnap.size, "by region:", JSON.stringify(venueCountsByRegion));
  console.log("Vendors:", activeVendors, "active /", vendorsSnap.size, "by region:", JSON.stringify(vendorCountsByRegion));

  console.log("Writing locations...");
  await commitBatches(locUpdates);
  console.log("Writing venues...");
  await commitBatches(venueUpdates);
  console.log("Writing vendors...");
  await commitBatches(vendorUpdates);

  // Save report CSV listing active locations + counts
  const vCount = {}, dCount = {};
  venuesSnap.docs.forEach((d, idx) => { const r = venueUpdates[idx].data.launchRegion; if (r) vCount[d.data().locationId] = (vCount[d.data().locationId] || 0) + 1; });
  vendorsSnap.docs.forEach((d, idx) => { const r = vendorUpdates[idx].data.launchRegion; if (r) dCount[d.data().locationId] = (dCount[d.data().locationId] || 0) + 1; });

  const rows = [];
  const headers = ["region", "location_id", "city", "state", "active_venues", "active_vendors"];
  for (const doc of locsSnap.docs) {
    const l = doc.data();
    const id = l.locationId || doc.id;
    const region = activeLocationIds.get(id);
    if (!region) continue;
    rows.push([region, id, l.city || "", l.state || "", vCount[id] || 0, dCount[id] || 0].map(csvEscape).join(","));
  }
  rows.sort();
  const csv = "\ufeff" + headers.join(",") + "\r\n" + rows.join("\r\n") + "\r\n";
  for (const dir of [BACKEND_OUT, ROOT_OUT]) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "launch_regions.csv"), csv, "utf8");
  }

  const summary = {
    generatedAt: new Date().toISOString(),
    launchRegions: ["CG", "MP", "OD", "MH", "UK", "DEL-NCR", "TG", "GJ"],
    locations: { total: locsSnap.size, active: activeLocationIds.size, byRegion: regionCounts },
    venues: { total: venuesSnap.size, active: activeVenues, byRegion: venueCountsByRegion },
    vendors: { total: vendorsSnap.size, active: activeVendors, byRegion: vendorCountsByRegion },
  };
  fs.writeFileSync(path.join(BACKEND_OUT, "launch_regions_summary.json"), JSON.stringify(summary, null, 2), "utf8");
  fs.writeFileSync(path.join(ROOT_OUT, "launch_regions_summary.json"), JSON.stringify(summary, null, 2), "utf8");

  // Store in Firestore for backend
  await db.collection("launch_config").doc("current").set(summary, { merge: true });

  console.log("=== Done ===");
  console.log(JSON.stringify(summary, null, 2));
  process.exit(0);
}

main().catch((e) => {
  console.error("[FATAL]", e);
  process.exit(1);
});
