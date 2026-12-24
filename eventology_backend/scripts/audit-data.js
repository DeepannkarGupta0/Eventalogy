/**
 * Eventology scraped-data internet audit.
 *
 * Checks every record in catalog collections:
 *  - field completeness / placeholders / formats / duplicates (local)
 *  - live source page reachability + name match (internet)
 *  - image URL health (internet)
 *  - location city/state geocoding via OpenStreetMap Nominatim (internet)
 *
 * Writes CSV files + summary to eventology_backend/data_audit/ and mirrors
 * them to <repo>/data_audit/ for download. Checkpointed and resumable.
 *
 * Run: node scripts/audit-data.js
 */
"use strict";

const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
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
const CKPT = path.join(BACKEND_OUT, ".checkpoints");
for (const d of [BACKEND_OUT, ROOT_OUT, CKPT]) fs.mkdirSync(d, { recursive: true });

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36";
const COLLECTIONS = ["venues", "vendors", "locations", "services", "packages", "categories", "eventTypes"];
const SOURCE_CONCURRENCY = 12;
const HOST_CONCURRENCY = 4;
const IMAGE_CONCURRENCY = 30;
const FETCH_TIMEOUT_MS = 20000;
const IMAGE_TIMEOUT_MS = 8000;
const NOMINATIM_DELAY_MS = 1100;

const logFile = path.join(CKPT, "progress.log");
function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  console.log(line);
  try { fs.appendFileSync(logFile, line + "\n"); } catch (_) {}
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

function normalize(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function compact(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }

const STOPWORDS = new Set(["the", "and", "of", "by", "at", "in", "for", "a", "an", "to"]);
function nameTokens(name) {
  return normalize(name).split(" ").filter((t) => t.length >= 3 && !STOPWORDS.has(t));
}

function csvEscape(v) {
  const s = v === undefined || v === null ? "" : String(v);
  if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}
function toCsv(headers, rows) {
  const lines = [headers.join(",")];
  for (const row of rows) lines.push(headers.map((h) => csvEscape(row[h])).join(","));
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---------- checkpoint helpers ----------
function loadJsonl(file) {
  const map = new Map();
  if (!fs.existsSync(file)) return map;
  const lines = fs.readFileSync(file, "utf8").split("\n");
  for (const line of lines) {
    if (!line.trim()) continue;
    try { const obj = JSON.parse(line); map.set(obj.k, obj); } catch (_) {}
  }
  return map;
}
function appendJsonl(file, obj) {
  fs.appendFileSync(file, JSON.stringify(obj) + "\n");
}

// ---------- concurrency pool ----------
async function runPool(items, concurrency, worker, onProgress) {
  let idx = 0;
  let done = 0;
  const total = items.length;
  const start = Date.now();
  async function runner() {
    while (true) {
      const i = idx++;
      if (i >= total) return;
      try { await worker(items[i], i); } catch (e) { /* worker handles */ }
      done++;
      if (onProgress && (done % 250 === 0 || done === total)) {
        const elapsed = ((Date.now() - start) / 1000).toFixed(0);
        onProgress(done, total, elapsed);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, total) }, () => runner()));
}

// per-host limiter
const hostActive = new Map();
const hostQueue = new Map();
async function withHostLimit(host, limit, fn) {
  hostQueue.set(host, hostQueue.get(host) || []);
  if ((hostActive.get(host) || 0) >= limit) {
    await new Promise((resolve) => hostQueue.get(host).push(resolve));
  }
  hostActive.set(host, (hostActive.get(host) || 0) + 1);
  try {
    return await fn();
  } finally {
    hostActive.set(host, Math.max(0, (hostActive.get(host) || 1) - 1));
    const q = hostQueue.get(host);
    if (q && q.length) q.shift()();
  }
}

// ---------- live source URL check ----------
async function checkSource(item) {
  const url = String(item.url || "").trim();
  if (!url) return { k: item.id, status: 0, ok: false, nameMatch: false, error: "missing_url" };
  let host = "unknown";
  try { host = new URL(url).hostname; } catch (_) { return { k: item.id, status: 0, ok: false, nameMatch: false, error: "invalid_url" }; }

  return withHostLimit(host, HOST_CONCURRENCY, async () => {
    let lastErr = "";
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(url, {
          redirect: "follow",
          headers: {
            "User-Agent": UA,
            Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-IN,en;q=0.9",
          },
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        });
        const status = res.status;
        if (status === 429 || status >= 500) {
          lastErr = `http_${status}`;
          try { await res.text(); } catch (_) {}
          if (attempt === 0) { await sleep(1500); continue; }
          return { k: item.id, status, ok: false, nameMatch: false, error: lastErr };
        }
        let nameMatch = false;
        if (status >= 200 && status < 300) {
          const html = await res.text();
          const page = compact(html);
          const full = compact(item.name);
          if (full && full.length >= 4 && page.includes(full)) {
            nameMatch = true;
          } else {
            const tokens = nameTokens(item.name);
            if (tokens.length) nameMatch = tokens.every((t) => page.includes(t));
          }
        }
        const ok = status >= 200 && status < 400;
        return { k: item.id, status, ok, nameMatch, error: "" };
      } catch (e) {
        lastErr = e && (e.name === "TimeoutError" || e.name === "AbortError") ? "timeout" : (e.cause?.code || e.message || "network_error");
        if (attempt === 0) { await sleep(1000); continue; }
      }
    }
    return { k: item.id, status: 0, ok: false, nameMatch: false, error: String(lastErr).slice(0, 120) };
  });
}

// ---------- image URL check ----------
async function checkImage(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") return { k: url, cls: "broken", status: 0, error: "invalid_url" };
  } catch (_) {
    return { k: url, cls: "broken", status: 0, error: "invalid_url" };
  }
  const headers = { "User-Agent": UA, Accept: "image/avif,image/webp,image/*,*/*;q=0.8", Referer: new URL(url).origin + "/" };
  // Try HEAD first
  let headStatus = 0;
  try {
    const r = await fetch(url, { method: "HEAD", redirect: "follow", headers, signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS) });
    headStatus = r.status;
    if (r.status >= 200 && r.status < 300) return { k: url, cls: "ok", status: r.status, error: "" };
  } catch (_) {}
  // Fallback GET (range) for hosts blocking HEAD, or retry
  try {
    const r2 = await fetch(url, { method: "GET", redirect: "follow", headers: { ...headers, Range: "bytes=0-0" }, signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS) });
    const st = r2.status;
    try { await r2.body?.cancel(); } catch (_) {}
    if (st >= 200 && st < 300) return { k: url, cls: "ok", status: st, error: "" };
    if (st === 401 || st === 403 || st === 429 || st === 405) return { k: url, cls: "restricted", status: st, error: `http_${st}` };
    return { k: url, cls: "broken", status: st, error: `http_${st}` };
  } catch (e) {
    if (headStatus === 401 || headStatus === 403 || headStatus === 429) {
      return { k: url, cls: "restricted", status: headStatus, error: `http_${headStatus}` };
    }
    const err = e && (e.name === "TimeoutError" || e.name === "AbortError") ? "timeout" : (e.cause?.code || e.message || "network_error");
    return { k: url, cls: "error", status: headStatus || 0, error: String(err).slice(0, 120) };
  }
}

// ---------- Nominatim geocode ----------
let lastNominatim = 0;
async function geocode(key, query) {
  const wait = NOMINATIM_DELAY_MS - (Date.now() - lastNominatim);
  if (wait > 0) await sleep(wait);
  lastNominatim = Date.now();
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1&q=${encodeURIComponent(query)}`;
  try {
    const r = await fetch(url, {
      headers: { "User-Agent": "EventologyDataAudit/1.0 (info.eventalogyint@gmail.com)", "Accept-Language": "en" },
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) return { k: key, ok: false, status: r.status, error: `http_${r.status}` };
    const arr = await r.json();
    if (!Array.isArray(arr) || !arr.length) return { k: key, ok: false, status: 200, error: "not_found" };
    const top = arr[0];
    const addr = top.address || {};
    return {
      k: key,
      ok: true,
      status: 200,
      lat: Number(top.lat),
      lon: Number(top.lon),
      displayName: top.display_name || "",
      state: addr.state || "",
      country: addr.country || "",
      city: addr.city || addr.town || addr.village || addr.municipality || "",
      error: "",
    };
  } catch (e) {
    return { k: key, ok: false, status: 0, error: e?.name === "TimeoutError" ? "timeout" : String(e?.message || e).slice(0, 100) };
  }
}

function isValidPhone(raw) {
  if (!raw) return false;
  const s = String(raw).trim();
  const digits = s.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 13) return false;
  if (/^(\d)\1+$/.test(digits)) return false;
  return true;
}

async function main() {
  log("=== Eventology data audit started ===");

  // 1) Load all records
  const data = {};
  for (const c of COLLECTIONS) {
    const snap = await db.collection(c).get();
    data[c] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    log(`Loaded ${c}: ${data[c].length} records`);
  }

  // 2) Source URL checks (venues + vendors)
  const sourceResults = {};
  for (const c of ["venues", "vendors"]) {
    const file = path.join(CKPT, `sources_${c}.jsonl`);
    const done = loadJsonl(file);
    const nameField = c === "venues" ? "name" : "businessName";
    const items = data[c].filter((r) => !done.has(r.id)).map((r) => ({ id: r.id, url: r.sourceUrl, name: r[nameField] || r.name || "" }));
    log(`[sources:${c}] already checked ${done.size}, remaining ${items.length}`);
    if (items.length) {
      await runPool(
        items,
        SOURCE_CONCURRENCY,
        async (item) => {
          const res = await checkSource(item);
          res.url = item.url || "";
          appendJsonl(file, res);
          done.set(item.id, res);
        },
        (d, t, el) => log(`[sources:${c}] ${d}/${t} (${el}s)`)
      );
    }
    sourceResults[c] = done;
    log(`[sources:${c}] complete: ${done.size}`);
  }

  // 3) Image URL checks (all unique image URLs across venues, vendors, services)
  {
    const imgUris = new Set();
    for (const c of ["venues", "vendors", "services"]) {
      for (const r of data[c]) {
        const arr = c === "vendors" ? r.portfolioImages : r.images;
        if (Array.isArray(arr)) for (const u of arr) if (typeof u === "string" && u.trim()) imgUris.add(u.trim());
      }
    }
    const file = path.join(CKPT, "images.jsonl");
    const done = loadJsonl(file);
    const todo = [...imgUris].filter((u) => !done.has(u));
    log(`[images] unique ${imgUris.size}, checked ${done.size}, remaining ${todo.length}`);
    if (todo.length) {
      await runPool(
        todo,
        IMAGE_CONCURRENCY,
        async (url) => {
          const res = await checkImage(url);
          appendJsonl(file, res);
          done.set(url, res);
        },
        (d, t, el) => log(`[images] ${d}/${t} (${el}s)`)
      );
    }
    sourceResults.images = done;
    log(`[images] complete: ${done.size}`);
  }

  // 4) Geocode locations (unique city|state|country)
  {
    const file = path.join(CKPT, "geocode.jsonl");
    const done = loadJsonl(file);
    const keys = new Map();
    for (const r of data.locations) {
      const city = String(r.city || "").trim();
      const state = String(r.state || "").trim();
      const country = String(r.country || "India").trim() || "India";
      const key = `${normalize(city)}|${normalize(state)}|${normalize(country)}`;
      if (city && !keys.has(key)) keys.set(key, { key, city, state, country });
    }
    const todo = [...keys.values()].filter((k) => !done.has(k.key));
    log(`[geocode] unique locations ${keys.size}, checked ${done.size}, remaining ${todo.length} (~${Math.round((todo.length * NOMINATIM_DELAY_MS) / 1000)}s)`);
    let n = 0;
    const start = Date.now();
    for (const item of todo) {
      const query = [item.city, item.state, item.country].filter(Boolean).join(", ");
      const res = await geocode(item.key, query);
      res.query = query;
      appendJsonl(file, res);
      done.set(item.key, res);
      n++;
      if (n % 25 === 0 || n === todo.length) {
        log(`[geocode] ${n}/${todo.length} (${((Date.now() - start) / 1000).toFixed(0)}s)`);
      }
    }
    sourceResults.geocode = done;
    log(`[geocode] complete: ${done.size}`);
  }

  // 5) Local validation + assemble rows
  log("Building validation results + CSVs...");
  const imagesMap = sourceResults.images;
  const geocodeMap = sourceResults.geocode;
  const collectionSummaries = {};
  const headers = [
    "record_id", "name", "city", "state", "country", "source", "source_url",
    "overall_status", "quality_score", "issues", "missing_fields",
    "source_http_status", "source_name_match", "source_verified",
    "images_total", "images_ok", "images_restricted", "images_broken", "images_error", "primary_image_status",
    "duplicate", "geocode_status", "resolved_lat", "resolved_lon", "resolved_state", "resolved_country", "notes",
  ];

  const allSummaries = { generatedAt: new Date().toISOString(), collections: {} };

  for (const c of COLLECTIONS) {
    const rows = data[c];
    // duplicates by normalized name+city
    const dupIndex = new Map();
    for (const r of rows) {
      const name = r.name || r.businessName || "";
      const key = `${normalize(name)}|${normalize(r.city || "")}`;
      if (!dupIndex.has(key)) dupIndex.set(key, []);
      dupIndex.get(key).push(r.id);
    }
    const dupIds = new Set();
    for (const ids of dupIndex.values()) if (ids.length > 1) ids.forEach((id) => dupIds.add(id));

    const outRows = [];
    const issueCounts = {};
    const statusCounts = { valid: 0, partial: 0, invalid: 0, unverified: 0 };
    let scoreSum = 0;

    for (const r of rows) {
      const issues = [];
      const missing = [];
      const notes = [];
      const city = r.city || "";
      const name = c === "locations" ? city : (r.name || r.businessName || "");
      const sourceUrl = r.sourceUrl || "";
      let sourceStatus = "", sourceNameMatch = "", sourceVerified = "";
      let imagesTotal = 0, imgOk = 0, imgRestricted = 0, imgBroken = 0, imgError = 0, primaryImage = "";
      let geocodeStatus = "", resolvedLat = "", resolvedLon = "", resolvedState = "", resolvedCountry = "";

      // common fields
      if (c === "locations") {
        // locations have no name field; city is the display name
        if (!String(city).trim()) issues.push("missing_city");
      } else {
        if (!String(name).trim()) issues.push("missing_name");
        if ((c === "venues" || c === "vendors") && !String(city).trim()) issues.push("missing_city");
      }

      if (c === "venues" || c === "vendors") {
        if (!String(r.address || "").trim()) { issues.push("missing_address"); missing.push("address"); }
        if (!r.locationId) { issues.push("missing_locationId"); missing.push("locationId"); }
        if (c === "venues") {
          if (!r.venueTypeId) issues.push("missing_venueTypeId");
          if (!r.capacity) issues.push("missing_capacity");
          if (!r.contactPhone) { issues.push("missing_phone"); missing.push("contactPhone"); }
          else if (!isValidPhone(r.contactPhone)) issues.push("invalid_phone");
          if (r.pincode) { if (!/^\d{6}$/.test(String(r.pincode).trim())) issues.push("invalid_pincode"); }
          else { issues.push("missing_pincode"); missing.push("pincode"); }
          if (r.priceFrom == null && r.priceTo == null) { issues.push("missing_price"); missing.push("price"); }
        } else {
          if (!r.phone && !r.email) { issues.push("missing_contact"); missing.push("phone/email"); }
          else if (r.phone && !isValidPhone(r.phone)) issues.push("invalid_phone");
          if (!r.categoryIds || !r.categoryIds.length) issues.push("missing_category");
          if (!r.serviceIds || !r.serviceIds.length) issues.push("missing_serviceIds");
          if (!r.description) issues.push("missing_description");
        }
        if (!sourceUrl) { issues.push("missing_sourceUrl"); sourceStatus = "missing"; sourceNameMatch = ""; sourceVerified = "no"; }
        else {
          const sr = sourceResults[c].get(r.id);
          if (!sr) { sourceStatus = "unchecked"; }
          else {
            sourceStatus = sr.status || sr.error || "error";
            sourceNameMatch = sr.ok ? (sr.nameMatch ? "yes" : "no") : "";
            sourceVerified = sr.ok && sr.nameMatch ? "yes" : "no";
            if (sr.error === "missing_url") issues.push("source_missing");
            else if (sr.status === 404 || sr.status === 410) issues.push("source_not_found");
            else if (sr.ok && !sr.nameMatch) issues.push("source_name_mismatch");
            else if (!sr.ok && (sr.status === 403 || sr.status === 429 || sr.status === 503)) issues.push("source_blocked");
            else if (!sr.ok) issues.push("source_unreachable");
            if (sr.error === "timeout") notes.push("source timeout");
          }
        }

        // images
        const imgs = (c === "vendors" ? r.portfolioImages : r.images) || [];
        imagesTotal = Array.isArray(imgs) ? imgs.length : 0;
        if (!imagesTotal) { issues.push("missing_images"); missing.push("images"); }
        else {
          for (const u of imgs) {
            const ir = imagesMap.get(String(u).trim());
            if (!ir) continue;
            if (ir.cls === "ok") imgOk++;
            else if (ir.cls === "restricted") imgRestricted++;
            else if (ir.cls === "broken") imgBroken++;
            else imgError++;
          }
          const first = imagesMap.get(String(imgs[0]).trim());
          primaryImage = first ? first.cls : "";
          if (imgBroken > 0) issues.push("broken_image_links");
          if (imagesTotal > 0 && imgOk === 0 && imgBroken === 0 && imgRestricted === 0 && imgError === 0) {
            // no data
          }
          if (imagesTotal > 0 && imgOk === 0 && imgError > 0 && imgRestricted === 0 && imgBroken === 0) issues.push("image_unreachable");
          if (imagesTotal > 0 && imgOk === 0 && imgRestricted > 0 && imgBroken === 0) issues.push("image_restricted");
        }
      }

      if (c === "locations") {
        if (!String(r.state || "").trim()) { issues.push("missing_state"); missing.push("state"); }
        if (!r.latitude || !r.longitude) { issues.push("placeholder_coordinates"); missing.push("coordinates"); }
        if (!r.pincode) { issues.push("missing_pincode"); missing.push("pincode"); }
        if (!r.timezone) issues.push("missing_timezone");
        const state = String(r.state || "").trim();
        const country = String(r.country || "India").trim() || "India";
        const key = `${normalize(city)}|${normalize(state)}|${normalize(country)}`;
        const g = geocodeMap.get(key);
        if (!g) geocodeStatus = "unchecked";
        else if (g.ok) {
          resolvedLat = g.lat;
          resolvedLon = g.lon;
          resolvedState = g.state;
          resolvedCountry = g.country;
          geocodeStatus = "found";
          if (state && normalize(g.state) && !normalize(g.state).includes(normalize(state)) && !normalize(state).includes(normalize(g.state))) {
            geocodeStatus = "state_mismatch";
            issues.push("geocode_state_mismatch");
          }
        } else {
          geocodeStatus = g.error || "not_found";
          issues.push("geocode_not_found");
        }
      }

      if (c === "services") {
        if (!r.categoryId) issues.push("missing_categoryId");
        if (!r.description) issues.push("missing_description");
        if (!r.basePrice) issues.push("missing_basePrice");
        if (!r.images || !r.images.length) { issues.push("missing_images"); missing.push("images"); }
      }
      if (c === "packages") {
        if (!r.description) issues.push("missing_description");
        if (!r.price) issues.push("missing_price");
        if (!r.serviceIds || !r.serviceIds.length) issues.push("missing_serviceIds");
      }
      if (c === "categories" || c === "eventTypes") {
        if (!r.description) issues.push("missing_description");
        if (r.active === undefined) issues.push("missing_active");
      }

      const isDup = dupIds.has(r.id);
      if (isDup) issues.push("duplicate_record");

      // overall status + score
      let status = "valid";
      let score = 100;
      const critical = issues.filter((i) =>
        ["missing_name", "source_not_found", "source_name_mismatch", "geocode_not_found", "geocode_state_mismatch"].includes(i) ||
        (c === "locations" && i === "missing_city")
      );
      const unverifiedIssues = ["source_missing", "source_unreachable", "source_blocked", "missing_sourceUrl"];
      const isSourceUnverified = sourceStatus === "missing" || sourceStatus === "unchecked" ||
        (typeof sourceStatus === "number" && sourceStatus === 0) ||
        (typeof sourceStatus === "number" && (sourceStatus === 403 || sourceStatus === 429 || sourceStatus === 503)) ||
        unverifiedIssues.some((i) => issues.includes(i));

      if (critical.length) status = "invalid";
      else if ((c === "venues" || c === "vendors") && isSourceUnverified) status = "unverified";
      else if (issues.length) status = "partial";
      else status = "valid";

      // score adjustments
      for (const i of issues) {
        if (i === "missing_name" || i === "source_not_found" || i === "source_name_mismatch" || i === "geocode_not_found" || i === "geocode_state_mismatch") score -= 35;
        else if (i === "source_unreachable" || i === "source_blocked" || i === "source_missing" || i === "source_timeout") score -= 20;
        else if (i === "broken_image_links" || i === "missing_images" || i === "invalid_phone" || i === "invalid_pincode") score -= 10;
        else if (i === "missing_city") score -= 8;
        else if (i === "duplicate_record") score -= 8;
        else score -= 4;
      }
      score = Math.max(0, Math.min(100, score));
      scoreSum += score;

      for (const i of issues) issueCounts[i] = (issueCounts[i] || 0) + 1;
      statusCounts[status]++;

      outRows.push({
        record_id: r.id,
        name: name,
        city: city,
        state: r.state || "",
        country: r.country || "India",
        source: r.source || "",
        source_url: sourceUrl,
        overall_status: status,
        quality_score: score,
        issues: issues.join(";"),
        missing_fields: [...new Set(missing)].join(";"),
        source_http_status: sourceStatus,
        source_name_match: sourceNameMatch,
        source_verified: sourceVerified,
        images_total: imagesTotal,
        images_ok: imgOk,
        images_restricted: imgRestricted,
        images_broken: imgBroken,
        images_error: imgError,
        primary_image_status: primaryImage,
        duplicate: isDup ? "yes" : "no",
        geocode_status: geocodeStatus,
        resolved_lat: resolvedLat,
        resolved_lon: resolvedLon,
        resolved_state: resolvedState,
        resolved_country: resolvedCountry,
        notes: notes.join(";"),
      });
    }

    // sort worst first for easy triage? keep id order for lookup: keep as is.
    const csv = toCsv(headers, outRows);
    const csvName = `${c}_audit.csv`;
    fs.writeFileSync(path.join(BACKEND_OUT, csvName), csv, "utf8");
    fs.writeFileSync(path.join(ROOT_OUT, csvName), csv, "utf8");

    const summary = {
      collection: c,
      total: rows.length,
      statusCounts,
      averageScore: rows.length ? Math.round((scoreSum / rows.length) * 10) / 10 : 0,
      issueCounts,
      generatedAt: allSummaries.generatedAt,
    };
    collectionSummaries[c] = summary;
    allSummaries.collections[c] = summary;
    log(`[audit:${c}] total=${rows.length} valid=${statusCounts.valid} partial=${statusCounts.partial} invalid=${statusCounts.invalid} unverified=${statusCounts.unverified} avgScore=${summary.averageScore}`);
  }

  // 6) summary files
  const summaryRows = [];
  for (const c of COLLECTIONS) {
    const s = collectionSummaries[c];
    summaryRows.push({
      collection: c,
      total: s.total,
      valid: s.statusCounts.valid,
      partial: s.statusCounts.partial,
      invalid: s.statusCounts.invalid,
      unverified: s.statusCounts.unverified,
      average_score: s.averageScore,
      top_issues: Object.entries(s.issueCounts).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k}=${v}`).join("; "),
      csv_file: `${c}_audit.csv`,
    });
  }
  const summaryHeaders = ["collection", "total", "valid", "partial", "invalid", "unverified", "average_score", "top_issues", "csv_file"];
  const summaryCsv = toCsv(summaryHeaders, summaryRows);
  fs.writeFileSync(path.join(BACKEND_OUT, "audit_summary.csv"), summaryCsv, "utf8");
  fs.writeFileSync(path.join(ROOT_OUT, "audit_summary.csv"), summaryCsv, "utf8");
  const summaryJson = JSON.stringify(allSummaries, null, 2);
  fs.writeFileSync(path.join(BACKEND_OUT, "audit_summary.json"), summaryJson, "utf8");
  fs.writeFileSync(path.join(ROOT_OUT, "audit_summary.json"), summaryJson, "utf8");

  // 7) Store summaries in Firestore for backend access
  try {
    for (const c of COLLECTIONS) {
      await db.collection("data_audits").doc(c).set({
        ...collectionSummaries[c],
        updatedAt: new Date().toISOString(),
      });
    }
    await db.collection("data_audits").doc("overall").set({
      generatedAt: allSummaries.generatedAt,
      collections: Object.fromEntries(COLLECTIONS.map((c) => [c, {
        total: collectionSummaries[c].total,
        ...collectionSummaries[c].statusCounts,
        averageScore: collectionSummaries[c].averageScore,
      }])),
      updatedAt: new Date().toISOString(),
    });
    log("Stored audit summaries in Firestore collection data_audits");
  } catch (e) {
    log("WARN failed storing summaries in Firestore: " + (e.message || e));
  }

  log("=== Audit complete ===");
  log("Summary: " + JSON.stringify(collectionSummaries));
  process.exit(0);
}

main().catch((e) => {
  console.error("[FATAL]", e);
  try { fs.appendFileSync(logFile, `[FATAL] ${e.stack || e}\n`); } catch (_) {}
  process.exit(1);
});
