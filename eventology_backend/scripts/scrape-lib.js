/**
 * Shared helpers for Eventology launch-region scrapers.
 */
"use strict";

const path = require("path");
const fs = require("fs");
const dns = require("dns");
try { dns.setDefaultResultOrder("ipv4first"); } catch (_) {}

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36";
const SCRAPE_DIR = path.join(__dirname, "..", "scrape_output");
fs.mkdirSync(SCRAPE_DIR, { recursive: true });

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
const CITY_ALIASES = {
  gurgaon: "gurugram",
  "new delhi": "delhi",
  bangalore: "bengaluru",
  bombay: "mumbai",
  calcutta: "kolkata",
  madras: "chennai",
  "chhatrapati sambhajinagar": "chhatrapati sambhajinagar",
  aurangabad: "chhatrapati sambhajinagar",
};

const GENERIC_PHONES = new Set([
  "8048192000", "8069000000", "9967581110", "9999999999", "8470804805",
  "7409920219", "6239748911", "8226359245", "8869376446", "9876543210",
  "9000000000", "1800123456", "1234567890",
]);

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

function norm(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function compact(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
function slugify(input) {
  return String(input || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60);
}

function titleCase(s) {
  return String(s || "").trim().replace(/\w\S*/g, (t) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase());
}

function unescapeXml(s) {
  return String(s || "")
    .replace(/&amp;/g, "&")
    .replace(/&#38;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

async function fetchHtml(url, { timeoutMs = 20000, retries = 2 } = {}) {
  let lastErr = "";
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        redirect: "follow",
        headers: {
          "User-Agent": UA,
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-IN,en;q=0.9",
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.status === 429 || res.status === 403 || res.status >= 500) {
        lastErr = `http_${res.status}`;
        try { await res.text(); } catch (_) {}
        if (attempt < retries) { await sleep(2000 * (attempt + 1)); continue; }
        return { ok: false, status: res.status, error: lastErr, html: "" };
      }
      const html = await res.text();
      return { ok: res.status >= 200 && res.status < 300, status: res.status, error: res.ok ? "" : `http_${res.status}`, html };
    } catch (e) {
      lastErr = e?.name === "TimeoutError" || e?.name === "AbortError" ? "timeout" : (e?.cause?.code || e?.message || "network");
      if (attempt < retries) { await sleep(1200 * (attempt + 1)); continue; }
    }
  }
  return { ok: false, status: 0, error: String(lastErr).slice(0, 100), html: "" };
}

function parseLdBlocks(html) {
  const out = [];
  const re = /<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    try {
      const j = JSON.parse(m[1].trim());
      const arr = Array.isArray(j) ? j : (j["@graph"] ? j["@graph"] : [j]);
      for (const x of arr) if (x && typeof x === "object") out.push(x);
    } catch (_) {}
  }
  return out;
}

function extractMeta(html, prop) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)["']`, "i");
  const m = html.match(re);
  if (m) return m[1];
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`, "i");
  const m2 = html.match(re2);
  return m2 ? m2[1] : "";
}

function stripHtml(s) {
  return String(s || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
}

function normalizePhone(raw) {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 13 && digits.startsWith("091")) digits = digits.slice(3);
  if (!/^[6-9]\d{9}$/.test(digits)) return "";
  if (GENERIC_PHONES.has(digits)) return "";
  if (/^(\d)\1+$/.test(digits)) return "";
  return digits;
}

function extractPhones(html, entity) {
  const found = [];
  const add = (p) => { const n = normalizePhone(p); if (n && !found.includes(n)) found.push(n); };
  // platform / generic numbers from Organization or contactPoint JSON-LD on the page
  const platformNumbers = new Set();
  // entity phone has priority
  if (entity?.telephone) add(entity.telephone);
  // whatsapp links are strong signals
  for (const m of html.matchAll(/(?:wa\.me\/|api\.whatsapp\.com\/send\?phone=)(?:\+?91)?(\d{10})/gi)) add(m[1]);
  for (const m of html.matchAll(/tel:([+0-9()\- ]{8,20})/gi)) add(m[1]);
  for (const m of html.matchAll(/(?:\+91[\s-]?)?[6-9]\d{9}\b/g)) add(m[0]);
  return found.filter((p) => !platformNumbers.has(p)).slice(0, 5);
}

function extractEmails(html, entity) {
  const out = [];
  const add = (e) => {
    const s = String(e || "").trim().toLowerCase();
    if (!s || !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(s)) return;
    if (/weddingbazaar|venuelook|bookeventz|setmyevent|spalba|example\.com|you@company|sentry|\.png$|\.jpg$|\.webp$|noreply|no-reply/.test(s)) return;
    if (!out.includes(s)) out.push(s);
  };
  if (entity?.email) add(entity.email);
  for (const m of html.matchAll(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g)) add(m[0]);
  return out.slice(0, 2);
}

function extractImages(entity, html, cdnRegex) {
  const out = [];
  const add = (u) => {
    if (!u || typeof u !== "string") return;
    if (u.startsWith("//")) u = "https:" + u;
    if (!u.startsWith("http")) return;
    if (/logo|icon|favicon|avatar|placeholder|sprite|whatsapp|banner-ad/i.test(u)) return;
    if (cdnRegex && !cdnRegex.test(u)) return;
    if (!out.includes(u)) out.push(u);
  };
  const img = entity?.image;
  if (Array.isArray(img)) img.forEach((x) => add(typeof x === "string" ? x : x?.url));
  else if (typeof img === "string") add(img);
  const og = extractMeta(html, "og:image");
  if (og) add(og);
  if (cdnRegex) {
    for (const m of html.matchAll(/https:\/\/[^"'\s<>]+/gi)) {
      const u = m[0];
      if (u.length > 400) continue;
      if (cdnRegex.test(u)) add(u);
      if (out.length >= 8) break;
    }
  }
  return out.slice(0, 6);
}

function nameMatchesPage(name, html) {
  const page = compact(html);
  const full = compact(name);
  if (!full) return false;
  if (full.length >= 4 && page.includes(full)) return true;
  const tokens = norm(name).split(" ").filter((t) => t.length >= 3 && !["the", "and", "for", "with"].includes(t));
  if (!tokens.length) return false;
  return tokens.every((t) => page.includes(t));
}

function parsePriceNumber(v) {
  if (v === undefined || v === null) return undefined;
  const m = String(v).replace(/,/g, "").match(/(\d{2,7})/);
  const n = m ? Number(m[1]) : NaN;
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function mapVenueType(text) {
  const t = String(text || "").toLowerCase();
  if (t.includes("palace") || t.includes("mahal") || t.includes("fort") || t.includes("heritage")) return "vt_heritage_palace";
  if (t.includes("resort")) return "vt_resort";
  if (t.includes("convention")) return "vt_convention_center";
  if (t.includes("lawn") || t.includes("garden") || t.includes("farm")) return "vt_lawn";
  if (t.includes("villa") || t.includes("homestay") || t.includes("stay")) return "vt_villa_stay";
  if (t.includes("business hotel")) return "vt_business_hotel";
  if (t.includes("5 star") || t.includes("5-star") || t.includes("taj ") || t.includes("hyatt") || t.includes("marriott") || t.includes("sofitel") || t.includes("leela") || t.includes("oberoi") || t.includes("itc ")) return "vt_5star_hotel";
  return "vt_banquet_hall";
}

function mapCategory(text) {
  const c = String(text || "").toLowerCase();
  if (c.includes("planner") || c.includes("management")) return "cat_planners";
  if (c.includes("cater")) return "cat_catering";
  if (c.includes("photo") || c.includes("video") || c.includes("cinemat")) return "cat_photography";
  if (c.includes("decor") || c.includes("mandap") || c.includes("floral")) return "cat_decor";
  if (c.includes("dj") || c.includes("sound") || c.includes("av") || c.includes("light")) return "cat_av_sound";
  if (c.includes("band") || c.includes("singer") || c.includes("music") || c.includes("artist") || c.includes("entertain")) return "cat_entertainment";
  if (c.includes("makeup") || c.includes("beauty") || c.includes("bridal") || c.includes("hair")) return "cat_makeup_beauty";
  if (c.includes("mehendi") || c.includes("mehandi") || c.includes("mehndi")) return "cat_mehendi";
  if (c.includes("choreo") || c.includes("dance")) return "cat_choreography";
  if (c.includes("anchor") || c.includes("emcee") || c.includes("host")) return "cat_anchors";
  if (c.includes("tent") || c.includes("rental")) return "cat_tent_rentals";
  if (c.includes("car") || c.includes("transport") || c.includes("travel")) return "cat_transport";
  if (c.includes("invit") || c.includes("gift")) return "cat_invitations";
  if (c.includes("cake") || c.includes("dessert") || c.includes("bakery")) return "cat_cakes_desserts";
  if (c.includes("tech") || c.includes("content") || c.includes("brand")) return "cat_event_tech";
  if (c.includes("staff") || c.includes("security") || c.includes("valet")) return "cat_staffing";
  return "cat_planners";
}

// ---------- location resolver ----------
function buildLocationIndex(activeLocations) {
  const byCity = new Map();
  for (const loc of activeLocations) {
    const key = norm(loc.city);
    if (!key) continue;
    byCity.set(key, loc);
    const alias = CITY_ALIASES[key];
    if (alias && !byCity.has(alias)) byCity.set(alias, loc);
  }
  return byCity;
}

/**
 * Resolve a scraped page's city/state to a launch location.
 * Returns { locationId, city, state, region, created } or null if outside launch regions.
 */
function resolveLaunchLocation(byCity, { urlCitySlug, city, state }) {
  const cleanCity = titleCase(String(city || "").replace(/\s+/g, " ").trim());
  const cleanState = titleCase(String(state || "").trim());
  const candidates = [];
  if (urlCitySlug) candidates.push(norm(String(urlCitySlug).replace(/[-_]+/g, " ")));
  if (cleanCity) candidates.push(norm(cleanCity));

  for (const c of candidates) {
    if (!c) continue;
    const loc = byCity.get(c) || byCity.get(CITY_ALIASES[c]);
    if (loc) return { locationId: loc.locationId, city: loc.city, state: loc.state || cleanState, region: loc.launchRegion, created: false };
  }

  // unknown city: accept only if state (or city) proves it's in a launch region
  const stateNorm = norm(cleanState);
  const cityNorm = norm(cleanCity);
  let region = STATE_TO_REGION[stateNorm] || null;
  if (!region && NCR_CITIES.has(cityNorm)) region = "DEL-NCR";
  if (!region && ["haryana", "uttar pradesh"].includes(stateNorm) && NCR_CITIES.has(cityNorm)) region = "DEL-NCR";
  if (!region) return null;
  if (region === "DEL-NCR" && ["delhi", "new delhi"].includes(cityNorm)) {
    const delhi = byCity.get("delhi");
    if (delhi) return { locationId: delhi.locationId, city: delhi.city, state: delhi.state, region, created: false };
  }
  if (!cleanCity) return null;
  return {
    locationId: `loc_${slugify(cleanCity)}`,
    city: cleanCity,
    state: cleanState || region,
    region,
    created: true,
  };
}

// ---------- checkpoint io ----------
function loadJsonl(file) {
  const map = new Map();
  if (!fs.existsSync(file)) return map;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (!line.trim()) continue;
    try { const obj = JSON.parse(line); map.set(obj.url || obj.k, obj); } catch (_) {}
  }
  return map;
}
function appendJsonl(file, obj) { fs.appendFileSync(file, JSON.stringify(obj) + "\n"); }

async function runPool(items, concurrency, worker, onProgress) {
  let idx = 0, done = 0;
  const total = items.length, start = Date.now();
  async function runner() {
    while (true) {
      const i = idx++;
      if (i >= total) return;
      try { await worker(items[i], i); } catch (e) { /* ignore per-item errors */ }
      done++;
      if (onProgress && (done % 200 === 0 || done === total)) onProgress(done, total, ((Date.now() - start) / 1000).toFixed(0));
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, total) }, () => runner()));
}

module.exports = {
  UA, SCRAPE_DIR, STATE_TO_REGION, NCR_CITIES, CITY_ALIASES, GENERIC_PHONES,
  sleep, norm, compact, slugify, titleCase, unescapeXml, fetchHtml, parseLdBlocks,
  extractMeta, stripHtml, normalizePhone, extractPhones, extractEmails, extractImages,
  nameMatchesPage, parsePriceNumber, mapVenueType, mapCategory, buildLocationIndex,
  resolveLaunchLocation, loadJsonl, appendJsonl, runPool,
};
