/**
 * Ingests verified scraped records from scrape_output/*.jsonl into Firestore.
 *
 * - only accepted/verified records (HTTP 200 + name-on-page match) from launch regions
 * - drops shared/platform phone numbers (seen on many listings)
 * - dedupes against existing Firestore data by doc id, sourceUrl, name+city, phone
 * - creates new active locations in launch regions when needed
 *
 * Run: node scripts/ingest-scraped.js [--dry-run]
 */
"use strict";

const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");
const L = require("./scrape-lib");

const DRY_RUN = process.argv.includes("--dry-run");
const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
if (!credPath || !fs.existsSync(credPath)) {
  console.error("[FATAL] Missing credentials:", credPath);
  process.exit(1);
}
initializeApp({ credential: cert(JSON.parse(fs.readFileSync(credPath, "utf8"))) });
const db = getFirestore("user-data");

const BACKEND_OUT = path.join(__dirname, "..", "data_audit");
const ROOT_OUT = path.join(__dirname, "..", "..", "data_audit");
for (const d of [BACKEND_OUT, ROOT_OUT]) fs.mkdirSync(d, { recursive: true });

const SOURCES = ["venuelook", "weddingbazaar", "setmyevent", "spalba", "bookeventz", "osm"];

function normKey(s) { return L.norm(s); }
function shortHash(s) { return crypto.createHash("md5").update(String(s)).digest("hex").slice(0, 6); }
function csvEscape(v) {
  const s = v === undefined || v === null ? "" : String(v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function loadAccepted() {
  const records = [];
  for (const src of SOURCES) {
    const file = path.join(L.SCRAPE_DIR, `${src}.jsonl`);
    if (!fs.existsSync(file)) continue;
    const seenUrl = new Set();
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
      if (!line.trim()) continue;
      let obj;
      try { obj = JSON.parse(line); } catch (_) { continue; }
      if (!obj.accepted || !obj.verified) continue;
      const url = String(obj.url || obj.sourceUrl || "").replace(/\/$/, "");
      if (!url || seenUrl.has(url)) continue;
      seenUrl.add(url);
      obj.url = url;
      records.push(obj);
    }
  }
  return records;
}

async function main() {
  console.log("=== Ingest scraped records ===");
  const records = loadAccepted();
  console.log("Accepted verified scraped records:", records.length);
  if (!records.length) { console.log("Nothing to ingest yet."); process.exit(0); }

  // Shared phone detection: a number appearing on > 3 distinct records is likely a platform/helpdesk number
  const phoneCounts = new Map();
  for (const r of records) {
    const p = L.normalizePhone(r.phone);
    r.phone = p;
    if (p) phoneCounts.set(p, (phoneCounts.get(p) || 0) + 1);
  }
  let droppedShared = 0;
  for (const r of records) {
    if (r.phone && phoneCounts.get(r.phone) > 3) { r.phone = ""; droppedShared++; }
  }
  console.log("Dropped shared/platform phones:", droppedShared);

  const [locsSnap, venSnap, vndSnap] = await Promise.all([
    db.collection("locations").get(),
    db.collection("venues").get(),
    db.collection("vendors").get(),
  ]);
  const locCity = new Map();
  locsSnap.docs.forEach((d) => locCity.set(d.data().locationId || d.id, d.data().city || ""));
  const existingIds = new Set();
  const existingUrls = new Set();
  const existingKeys = new Set(); // name|city
  const existingPhones = new Set();
  let existingVenueCount = 0, existingVendorCount = 0;
  venSnap.docs.forEach((d) => {
    const x = d.data(); existingIds.add(d.id); existingVenueCount++;
    if (x.sourceUrl) existingUrls.add(String(x.sourceUrl).replace(/\/$/, ""));
    existingKeys.add(`V|${normKey(x.name)}|${normKey(locCity.get(x.locationId) || x.city || "")}`);
    const p = L.normalizePhone(x.contactPhone); if (p) existingPhones.add(p);
  });
  vndSnap.docs.forEach((d) => {
    const x = d.data(); existingIds.add(d.id); existingVendorCount++;
    if (x.sourceUrl) existingUrls.add(String(x.sourceUrl).replace(/\/$/, ""));
    existingKeys.add(`D|${normKey(x.businessName)}|${normKey(locCity.get(x.locationId) || x.city || "")}`);
    const p = L.normalizePhone(x.phone); if (p) existingPhones.add(p);
  });
  console.log(`Existing: venues=${existingVenueCount} vendors=${existingVendorCount} urls=${existingUrls.size}`);

  const usedIds = new Set(existingIds);
  const usedKeys = new Set(existingKeys);
  const usedPhones = new Set(existingPhones);
  const newLocations = new Map();

  const venuesToWrite = [];
  const vendorsToWrite = [];
  const skipped = {};
  const skip = (reason) => { skipped[reason] = (skipped[reason] || 0) + 1; };

  for (const r of records) {
    const isVenue = r.type === "venue";
    const name = isVenue ? r.name : r.businessName;
    if (!name || !r.city) { skip("missing_name_or_city"); continue; }
    const typeKey = isVenue ? "V" : "D";
    const cityKey = normKey(r.city);
    const nameCityKey = `${typeKey}|${normKey(name)}|${cityKey}`;
    if (existingUrls.has(r.url)) { skip("existing_url"); continue; }
    if (usedKeys.has(nameCityKey)) { skip("duplicate_name_city"); continue; }
    if (r.phone && usedPhones.has(r.phone)) { skip("duplicate_phone"); continue; }

    const idPrefix = isVenue ? `v_${r.source.slice(0, 3)}_` : `vend_${r.source.slice(0, 3)}_`;
    let baseSlug = L.slugify(name).slice(0, 42);
    if (!baseSlug) baseSlug = shortHash(r.url);
    let docId = `${idPrefix}${baseSlug}`;
    if (usedIds.has(docId)) docId = `${idPrefix}${baseSlug}_${shortHash(r.url)}`;
    if (usedIds.has(docId)) { skip("duplicate_doc_id"); continue; }

    // location handling: reuse existing doc id if location exists in Firestore even if inactive? only accept launch
    let locId = r.locationId;
    if (r.newLocation && r.newLocation.locationId) {
      const newLocId = r.newLocation.locationId;
      if (!newLocations.has(newLocId)) newLocations.set(newLocId, r.newLocation);
      locId = newLocId;
    }
    const now = Timestamp.now();
    if (isVenue) {
      const doc = {
        venueId: docId,
        name: String(name).trim(),
        description: (r.description || `${name} — event venue in ${r.city}.`).slice(0, 1200),
        venueTypeId: r.venueTypeId || "vt_banquet_hall",
        locationId: locId,
        city: r.city,
        state: r.state || "",
        address: r.address || "",
        capacity: r.capacity || 0,
        amenities: Array.isArray(r.amenities) ? r.amenities : [],
        images: Array.isArray(r.images) ? r.images : [],
        sourceUrl: r.url,
        source: r.source,
        launchRegion: r.region,
        verified: true,
        verification: "live_source_page_name_match",
        verifiedAt: new Date().toISOString(),
        status: "active",
        createdAt: now,
        updatedAt: now,
      };
      if (r.pincode) doc.pincode = String(r.pincode);
      if (r.phone) doc.contactPhone = r.phone;
      if (r.email) doc.contactEmail = r.email;
      if (r.priceFrom) doc.priceFrom = r.priceFrom;
      if (r.priceRange) doc.priceRange = r.priceRange;
      if (r.rating) doc.rating = r.rating;
      venuesToWrite.push({ id: docId, doc, meta: r });
    } else {
      const doc = {
        vendorId: docId,
        userId: "system_seed",
        businessName: String(name).trim(),
        ownerName: String(name).trim(),
        description: (r.description || `${name} — event vendor in ${r.city}.`).slice(0, 1200),
        categoryIds: [r.categoryId || "cat_planners"],
        locationId: locId,
        city: r.city,
        state: r.state || "",
        address: r.address || "",
        pricingModel: "quote",
        portfolioImages: Array.isArray(r.images) ? r.images : [],
        sourceUrl: r.url,
        source: r.source,
        launchRegion: r.region,
        verified: true,
        verification: "live_source_page_name_match",
        verifiedAt: new Date().toISOString(),
        status: "active",
        createdAt: now,
        updatedAt: now,
      };
      if (r.pincode) doc.pincode = String(r.pincode);
      if (r.phone) doc.phone = r.phone;
      if (r.email) doc.email = r.email;
      if (r.rating) doc.rating = r.rating;
      vendorsToWrite.push({ id: docId, doc, meta: r });
    }
    usedIds.add(docId);
    usedKeys.add(nameCityKey);
    if (r.phone) usedPhones.add(r.phone);
  }

  const allWrites = [
    ...venuesToWrite.map((w) => ({ col: "venues", ...w })),
    ...vendorsToWrite.map((w) => ({ col: "vendors", ...w })),
  ];
  console.log(`New records to write: venues=${venuesToWrite.length} vendors=${vendorsToWrite.length} locations=${newLocations.size}`);
  console.log("Skipped:", JSON.stringify(skipped));

  // group by region/source for summary
  const byRegion = {}, bySource = {}, withPhoneByType = { venue: 0, vendor: 0 };
  for (const w of allWrites) {
    const reg = w.meta.region || "?";
    byRegion[reg] = byRegion[reg] || { venues: 0, vendors: 0 };
    if (w.col === "venues") { byRegion[reg].venues++; if (w.meta.phone) withPhoneByType.venue++; }
    else { byRegion[reg].vendors++; if (w.meta.phone) withPhoneByType.vendor++; }
    bySource[w.meta.source] = (bySource[w.meta.source] || 0) + 1;
  }
  const summary = {
    generatedAt: new Date().toISOString(),
    dryRun: DRY_RUN,
    acceptedScraped: records.length,
    newVenues: venuesToWrite.length,
    newVendors: vendorsToWrite.length,
    newLocations: newLocations.size,
    withPhone: withPhoneByType,
    byRegion,
    bySource,
    skipped,
  };
  fs.writeFileSync(path.join(BACKEND_OUT, "scraped_ingest_summary.json"), JSON.stringify(summary, null, 2), "utf8");
  fs.writeFileSync(path.join(ROOT_OUT, "scraped_ingest_summary.json"), JSON.stringify(summary, null, 2), "utf8");

  // CSV of new records
  const csvHeaders = ["col", "id", "name", "city", "state", "region", "source", "phone", "email", "address", "pincode", "capacity", "priceFrom", "rating", "images", "source_url"];
  const csvLines = [csvHeaders.join(",")];
  for (const w of allWrites) {
    const m = w.meta;
    csvLines.push([
      w.col, w.id, m.type === "venue" ? m.name : m.businessName, m.city, m.state, m.region, m.source,
      m.phone || "", m.email || "", m.address || "", m.pincode || "", m.capacity || "", m.priceFrom || "",
      m.rating || "", Array.isArray(m.images) ? m.images.length : 0, m.url,
    ].map(csvEscape).join(","));
  }
  const csv = "\ufeff" + csvLines.join("\r\n") + "\r\n";
  fs.writeFileSync(path.join(BACKEND_OUT, "scraped_new_records.csv"), csv, "utf8");
  fs.writeFileSync(path.join(ROOT_OUT, "scraped_new_records.csv"), csv, "utf8");

  if (DRY_RUN) { console.log("Dry run complete.", JSON.stringify(summary)); process.exit(0); }

  // write new locations first
  let written = 0, locationWritten = 0;
  const nowIso = new Date().toISOString();
  try {
    for (const loc of newLocations.values()) {
      await db.collection("locations").doc(loc.locationId).set({
        locationId: loc.locationId,
        country: "India",
        state: loc.state || "",
        city: loc.city,
        area: loc.city,
        pincode: "",
        latitude: 0,
        longitude: 0,
        timezone: "Asia/Kolkata",
        active: true,
        launchRegion: loc.region,
        createdAt: Timestamp.now(),
        updatedAt: nowIso,
      }, { merge: true });
      locationWritten++;
    }
    console.log(`Locations written: ${locationWritten}`);

    // write records in batches of 350
    for (let i = 0; i < allWrites.length; i += 350) {
      const batch = db.batch();
      for (const w of allWrites.slice(i, i + 350)) {
        batch.set(db.collection(w.col).doc(w.id), w.doc);
      }
      await batch.commit();
      written += Math.min(350, allWrites.length - i);
      if (written % 3500 < 350 || written === allWrites.length) console.log(`Written ${written}/${allWrites.length}`);
    }
  } catch (e) {
    console.error("[WRITE ERROR]", e.message || e);
    const remaining = allWrites.slice(written);
    fs.writeFileSync(path.join(L.SCRAPE_DIR, "pending_ingest.json"), JSON.stringify(remaining));
    console.error(`Saved ${remaining.length} pending records to scrape_output/pending_ingest.json`);
    process.exit(1);
  }

  // update summary with written count
  summary.written = written;
  summary.locationsWritten = locationWritten;
  fs.writeFileSync(path.join(BACKEND_OUT, "scraped_ingest_summary.json"), JSON.stringify(summary, null, 2), "utf8");
  fs.writeFileSync(path.join(ROOT_OUT, "scraped_ingest_summary.json"), JSON.stringify(summary, null, 2), "utf8");
  await db.collection("data_audits").doc("scraped_ingest").set(summary, { merge: true });
  console.log("=== Ingest complete ===");
  console.log(JSON.stringify(summary, null, 2));
  process.exit(0);
}

main().catch((e) => { console.error("[FATAL]", e); process.exit(1); });
