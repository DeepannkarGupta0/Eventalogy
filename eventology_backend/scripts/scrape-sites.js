/**
 * Launch-region catalog scraper.
 * Usage: node scripts/scrape-sites.js <venuelook|weddingbazaar|setmyevent|spalba>
 *
 * Fetches sitemap URLs that are not yet in Firestore, parses each live page,
 * verifies HTTP 200 + name match, keeps only records inside launch regions
 * (CG, MP, OD, MH, UK, DEL-NCR, TG, GJ), and appends results to
 * scrape_output/<source>.jsonl (checkpointed/resumable).
 */
"use strict";

const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const L = require("./scrape-lib");

const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
if (!credPath || !fs.existsSync(credPath)) {
  console.error("[FATAL] Missing credentials:", credPath);
  process.exit(1);
}
initializeApp({ credential: cert(JSON.parse(fs.readFileSync(credPath, "utf8"))) });
const db = getFirestore("user-data");

const SOURCE = process.argv[2];
const SOURCE_CONFIG = {
  venuelook: { concurrency: 8, out: "venuelook.jsonl" },
  weddingbazaar: { concurrency: 2, out: "weddingbazaar.jsonl" },
  setmyevent: { concurrency: 8, out: "setmyevent.jsonl" },
  spalba: { concurrency: 8, out: "spalba.jsonl" },
};
if (!SOURCE_CONFIG[SOURCE]) {
  console.error("Usage: node scripts/scrape-sites.js <venuelook|weddingbazaar|setmyevent|spalba>");
  process.exit(1);
}
const cfg = SOURCE_CONFIG[SOURCE];
const OUT_FILE = path.join(L.SCRAPE_DIR, cfg.out);
const PROGRESS_FILE = path.join(L.SCRAPE_DIR, `${SOURCE}.progress.log`);

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  console.log(line);
  try { fs.appendFileSync(PROGRESS_FILE, line + "\n"); } catch (_) {}
}

function slugToKey(slug) {
  return L.norm(String(slug || "").replace(/[-_]+/g, " "));
}

function makeCitySlugFilter(byCity) {
  const set = new Set();
  for (const k of byCity.keys()) set.add(k.replace(/\s+/g, "-"));
  // common variants for launch cities
  ["new-delhi", "delhi-ncr", "gurgaon", "gurugram", "noida", "greater-noida", "ghaziabad", "faridabad", "sonipat", "bahadurgarh", "meerut", "navi-mumbai", "chhatrapati-sambhajinagar", "aurangabad", "ahmednagar", "naukuchiatal"].forEach((s) => set.add(s));
  return set;
}

async function getSitemapUrls(url) {
  const res = await L.fetchHtml(url, { timeoutMs: 60000, retries: 2 });
  if (!res.html) return [];
  return [...res.html.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => L.unescapeXml(m[1].trim()));
}

// ---------- source configs ----------
const WB_MAPS = [
  { url: "https://www.weddingbazaar.com/sitemap/venuesitemap1.xml", isVenue: true, categoryId: null },
  { url: "https://www.weddingbazaar.com/sitemap/venuesitemap2.xml", isVenue: true, categoryId: null },
  { url: "https://www.weddingbazaar.com/sitemap/photographersitemap.xml", categoryId: "cat_photography" },
  { url: "https://www.weddingbazaar.com/sitemap/makeupartistsitemap.xml", categoryId: "cat_makeup_beauty" },
  { url: "https://www.weddingbazaar.com/sitemap/weddingplannersitemap.xml", categoryId: "cat_planners" },
  { url: "https://www.weddingbazaar.com/sitemap/weddingdecoratorsitemap.xml", categoryId: "cat_decor" },
  { url: "https://www.weddingbazaar.com/sitemap/mehndiartistsitemap.xml", categoryId: "cat_mehendi" },
  { url: "https://www.weddingbazaar.com/sitemap/caterersitemap.xml", categoryId: "cat_catering" },
  { url: "https://www.weddingbazaar.com/sitemap/weddinginvitesitemap.xml", categoryId: "cat_invitations" },
  { url: "https://www.weddingbazaar.com/sitemap/choreographersitemap.xml", categoryId: "cat_choreography" },
  { url: "https://www.weddingbazaar.com/sitemap/djsitemap.xml", categoryId: "cat_av_sound" },
  { url: "https://www.weddingbazaar.com/sitemap/entertainersitemap.xml", categoryId: "cat_entertainment" },
  { url: "https://www.weddingbazaar.com/sitemap/carsitemap.xml", categoryId: "cat_transport" },
];

async function collectUrls(byCity, existingUrls, existingIds) {
  const citySlugs = makeCitySlugFilter(byCity);
  const urls = [];
  const add = (u, meta = {}) => {
    const clean = u.replace(/\/$/, "");
    if (existingUrls.has(clean) || existingUrls.has(u)) return;
    urls.push({ url: u, ...meta });
  };

  if (SOURCE === "venuelook") {
    const maps = ["venues-sitemap.xml", "venues-sitemap2.xml", "venues-sitemap3.xml", "venues-sitemap4.xml"];
    for (const m of maps) {
      const list = await getSitemapUrls(`https://www.venuelook.com/sitemap/${m}`);
      log(`[${SOURCE}] ${m}: ${list.length} urls`);
      for (const u of list) {
        try {
          const seg = new URL(u).pathname.split("/").filter(Boolean);
          const cityKey = slugToKey(seg[0]);
          if (!citySlugs.has(seg[0].toLowerCase()) && !byCity.has(cityKey)) continue;
          add(u, { isVenue: true, urlCitySlug: seg[0] });
        } catch (_) {}
      }
    }
  }

  if (SOURCE === "weddingbazaar") {
    for (const sm of WB_MAPS) {
      const list = await getSitemapUrls(sm.url);
      let kept = 0;
      for (const u of list) {
        try {
          const seg = new URL(u).pathname.split("/").filter(Boolean);
          if (seg.length < 3) continue;
          const citySlug = seg[1].toLowerCase();
          if (!citySlugs.has(citySlug) && !byCity.has(slugToKey(citySlug))) continue;
          add(u, { isVenue: sm.isVenue, categoryId: sm.categoryId, urlCitySlug: citySlug, catSlug: seg[0] });
          kept++;
        } catch (_) {}
      }
      log(`[${SOURCE}] ${sm.url.split("/").pop()}: total ${list.length}, launch-city ${kept}`);
    }
  }

  if (SOURCE === "setmyevent") {
    const list = await getSitemapUrls("https://setmyevent.com/sitemap.xml?part=vendors");
    log(`[${SOURCE}] sitemap: ${list.length} urls`);
    for (const u of list) add(u);
  }

  if (SOURCE === "spalba") {
    const prop = await getSitemapUrls("https://spalba.com/sitemap/property_sitemap.xml");
    log(`[${SOURCE}] property_sitemap: ${prop.length} urls`);
    for (const u of prop) add(u, { isVenue: true });
    const vend = await getSitemapUrls("https://spalba.com/sitemap/vendor_sitemap.xml");
    const vendUrls = vend.filter((u) => /\/vendors\/[^/]+$/.test(u) && !/\/vendors$/.test(u));
    log(`[${SOURCE}] vendor_sitemap: ${vendUrls.length} vendor urls`);
    for (const u of vendUrls) add(u, { isVenue: false });
  }

  // drop URLs already present as doc ids (best-effort) or duplicates
  const seen = new Set();
  const out = [];
  for (const item of urls) {
    const clean = item.url.replace(/\/$/, "");
    if (seen.has(clean)) continue;
    seen.add(clean);
    out.push(item);
  }
  return out;
}

// ---------- per-source page parsers ----------
function findEntity(lds, types) {
  for (const x of lds) {
    const t = x["@type"];
    if (Array.isArray(t)) {
      if (t.some((v) => types.includes(v))) return x;
    } else if (types.includes(t)) return x;
  }
  return null;
}

function parseVenueLook(html, item, byCity) {
  const lds = L.parseLdBlocks(html);
  const biz = findEntity(lds, ["EventVenue", "Hotel", "Place", "Resort", "LocalBusiness", "Restaurant", "LodgingBusiness"]);
  if (!biz || !biz.name) return { skip: "no_entity" };
  const name = String(biz.name).trim();
  if (!L.nameMatchesPage(name, html)) return { skip: "name_mismatch" };
  const addr = biz.address || {};
  const loc = L.resolveLaunchLocation(byCity, {
    urlCitySlug: item.urlCitySlug,
    city: addr.addressLocality || "",
    state: addr.addressRegion || "",
  });
  if (!loc) return { skip: "outside_launch_region" };
  const phones = L.extractPhones(html, biz);
  const emails = L.extractEmails(html, biz);
  const imgs = L.extractImages(biz, html, /venuelook\.com/i);
  const fullAddr = [addr.streetAddress, addr.addressLocality, addr.addressRegion, addr.postalCode].filter(Boolean).join(", ");
  const cap = Number(biz.maximumAttendeeCapacity) || undefined;
  const priceFrom = L.parsePriceNumber(biz.priceRange);
  const rating = biz.aggregateRating?.ratingValue ? Number(biz.aggregateRating.ratingValue) : undefined;
  return {
    record: {
      type: "venue",
      name,
      description: L.stripHtml(biz.description || `${name} — event venue in ${loc.city}.`).slice(0, 1000),
      city: loc.city,
      state: loc.state,
      region: loc.region,
      locationId: loc.locationId,
      newLocation: loc.created ? { locationId: loc.locationId, city: loc.city, state: loc.state, region: loc.region } : null,
      address: fullAddr,
      pincode: addr.postalCode ? String(addr.postalCode) : "",
      capacity: Number.isFinite(cap) && cap > 0 ? cap : undefined,
      priceFrom,
      priceRange: biz.priceRange ? String(biz.priceRange) : "",
      rating: Number.isFinite(rating) && rating > 0 ? rating : undefined,
      amenities: Array.isArray(biz.amenityFeature) ? biz.amenityFeature.map((a) => a?.name).filter(Boolean).slice(0, 15) : [],
      images: imgs,
      phone: phones[0] || "",
      email: emails[0] || "",
      venueTypeId: L.mapVenueType(`${name} ${biz.description || ""}`),
      sourceUrl: item.url,
      source: "venuelook",
    },
  };
}

function parseWeddingBazaar(html, item, byCity) {
  const lds = L.parseLdBlocks(html);
  const biz = findEntity(lds, ["EventVenue", "ProfessionalService", "LocalBusiness", "Organization", "Hotel", "Place", "Resort"]);
  if (!biz || !biz.name) return { skip: "no_entity" };
  const name = String(biz.name).trim();
  if (!L.nameMatchesPage(name, html)) return { skip: "name_mismatch" };
  const addr = (biz.address && typeof biz.address === "object") ? biz.address : {};
  const loc = L.resolveLaunchLocation(byCity, {
    urlCitySlug: item.urlCitySlug,
    city: addr.addressLocality || L.titleCase(String(item.urlCitySlug || "").replace(/-/g, " ")),
    state: addr.addressRegion || "",
  });
  if (!loc) return { skip: "outside_launch_region" };
  const phones = L.extractPhones(html, biz);
  const emails = L.extractEmails(html, biz);
  const imgs = L.extractImages(biz, html, /img\.weddingbazaar\.com/i);
  const rating = biz.aggregateRating?.ratingValue ? Number(biz.aggregateRating.ratingValue) : undefined;

  if (item.isVenue) {
    const fullAddr = [addr.streetAddress, addr.addressLocality, addr.addressRegion].filter(Boolean).join(", ");
    const cap = Number(biz.maximumAttendeeCapacity) || undefined;
    const offers = biz.offers || {};
    const priceFrom = L.parsePriceNumber(offers.price || offers.lowPrice || biz.priceRange);
    return {
      record: {
        type: "venue",
        name,
        description: L.stripHtml(biz.description || `${name} — wedding venue in ${loc.city}.`).slice(0, 1000),
        city: loc.city,
        state: loc.state,
        region: loc.region,
        locationId: loc.locationId,
        newLocation: loc.created ? { locationId: loc.locationId, city: loc.city, state: loc.state, region: loc.region } : null,
        address: fullAddr,
        pincode: addr.postalCode ? String(addr.postalCode) : "",
        capacity: Number.isFinite(cap) && cap > 0 ? cap : undefined,
        priceFrom,
        priceRange: biz.priceRange ? String(biz.priceRange) : "",
        rating: Number.isFinite(rating) && rating > 0 ? rating : undefined,
        amenities: Array.isArray(biz.amenityFeature) ? biz.amenityFeature.map((a) => a?.name).filter(Boolean).slice(0, 15) : [],
        images: imgs,
        phone: phones[0] || "",
        email: emails[0] || "",
        venueTypeId: L.mapVenueType(`${name} ${biz.description || ""}`),
        sourceUrl: item.url,
        source: "weddingbazaar",
      },
    };
  }
  return {
    record: {
      type: "vendor",
      businessName: name,
      description: L.stripHtml(biz.description || `${name} — event vendor in ${loc.city}.`).slice(0, 1000),
      city: loc.city,
      state: loc.state,
      region: loc.region,
      locationId: loc.locationId,
      newLocation: loc.created ? { locationId: loc.locationId, city: loc.city, state: loc.state, region: loc.region } : null,
      address: [addr.streetAddress, addr.addressLocality, addr.addressRegion].filter(Boolean).join(", "),
      pincode: addr.postalCode ? String(addr.postalCode) : "",
      rating: Number.isFinite(rating) && rating > 0 ? rating : undefined,
      images: imgs,
      phone: phones[0] || "",
      email: emails[0] || "",
      categoryId: item.categoryId || L.mapCategory(item.catSlug || ""),
      sourceUrl: item.url,
      source: "weddingbazaar",
    },
  };
}

function parseSetMyEvent(html, item, byCity) {
  const lds = L.parseLdBlocks(html);
  const biz = findEntity(lds, ["LocalBusiness", "Organization", "ProfessionalService"]);
  if (!biz || !biz.name) return { skip: "no_entity" };
  const name = String(biz.name).trim();
  if (!L.nameMatchesPage(name, html)) return { skip: "name_mismatch" };
  const addr = biz.address || {};
  const loc = L.resolveLaunchLocation(byCity, { city: addr.addressLocality || "", state: addr.addressRegion || "" });
  if (!loc) return { skip: "outside_launch_region" };
  const crumbs = findEntity(lds, ["BreadcrumbList"]);
  const crumbCategory = crumbs?.itemListElement?.[1]?.name || "";
  const isVenue = /venue|banquet|marriage|resort|lawn|mandapam|palace|hotel|farm|party/i.test(crumbCategory) &&
    !/planner|cater|photo|decor|dj|makeup|mehendi|tent|band|singer|rental|car/i.test(crumbCategory);
  const phones = L.extractPhones(html, biz);
  const emails = L.extractEmails(html, biz);
  const imgs = L.extractImages(biz, html, /setmyevent\.com\/assets\/uploads/i);
  const fullAddr = [addr.streetAddress, addr.addressLocality, addr.addressRegion, addr.postalCode].filter(Boolean).join(", ");

  if (isVenue) {
    return {
      record: {
        type: "venue",
        name,
        description: L.stripHtml(biz.description || `${name} — event venue in ${loc.city}.`).slice(0, 1000),
        city: loc.city,
        state: loc.state,
        region: loc.region,
        locationId: loc.locationId,
        newLocation: loc.created ? { locationId: loc.locationId, city: loc.city, state: loc.state, region: loc.region } : null,
        address: fullAddr,
        pincode: addr.postalCode ? String(addr.postalCode) : "",
        images: imgs,
        phone: phones[0] || "",
        email: emails[0] || "",
        venueTypeId: L.mapVenueType(`${crumbCategory} ${name}`),
        sourceUrl: item.url,
        source: "setmyevent",
      },
    };
  }
  return {
    record: {
      type: "vendor",
      businessName: name,
      description: L.stripHtml(biz.description || `${name} — event vendor in ${loc.city}.`).slice(0, 1000),
      city: loc.city,
      state: loc.state,
      region: loc.region,
      locationId: loc.locationId,
      newLocation: loc.created ? { locationId: loc.locationId, city: loc.city, state: loc.state, region: loc.region } : null,
      address: fullAddr,
      pincode: addr.postalCode ? String(addr.postalCode) : "",
      images: imgs,
      phone: phones[0] || "",
      email: emails[0] || "",
      categoryId: L.mapCategory(crumbCategory || biz.description || name),
      sourceUrl: item.url,
      source: "setmyevent",
    },
  };
}

function parseSpalba(html, item, byCity) {
  const lds = L.parseLdBlocks(html);
  if (item.isVenue) {
    const biz = findEntity(lds, ["Hotel", "EventVenue", "Resort", "LodgingBusiness", "Place", "LocalBusiness"]);
    if (!biz || !biz.name) return { skip: "no_entity" };
    const name = String(biz.name).trim();
    if (!L.nameMatchesPage(name, html)) return { skip: "name_mismatch" };
    const addr = biz.address || {};
    const loc = L.resolveLaunchLocation(byCity, { city: addr.addressLocality || "", state: addr.addressRegion || "" });
    if (!loc) return { skip: "outside_launch_region" };
    const phones = L.extractPhones(html, biz);
    const emails = L.extractEmails(html, biz);
    const imgs = L.extractImages(biz, html, /cdn\.spalba\.com/i);
    const cap = Number(biz.maximumAttendeeCapacity) || undefined;
    const rating = biz.aggregateRating?.ratingValue ? Number(biz.aggregateRating.ratingValue) : undefined;
    return {
      record: {
        type: "venue",
        name,
        description: L.stripHtml(biz.description || `${name} — event venue in ${loc.city}.`).slice(0, 1000),
        city: loc.city,
        state: loc.state,
        region: loc.region,
        locationId: loc.locationId,
        newLocation: loc.created ? { locationId: loc.locationId, city: loc.city, state: loc.state, region: loc.region } : null,
        address: [addr.streetAddress, addr.addressLocality, addr.addressRegion, addr.postalCode].filter(Boolean).join(", "),
        pincode: addr.postalCode ? String(addr.postalCode) : "",
        capacity: Number.isFinite(cap) && cap > 0 ? cap : undefined,
        rating: Number.isFinite(rating) && rating > 0 ? rating : undefined,
        amenities: Array.isArray(biz.amenityFeature) ? biz.amenityFeature.map((a) => a?.name).filter(Boolean).slice(0, 15) : [],
        images: imgs,
        phone: phones[0] || "",
        email: emails[0] || "",
        venueTypeId: L.mapVenueType(`${biz["@type"]} ${name}`),
        sourceUrl: item.url,
        source: "spalba",
      },
    };
  }
  // spalba vendor
  const org = findEntity(lds, ["LocalBusiness", "Organization", "ProfessionalService"]);
  const page = findEntity(lds, ["ProfilePage"]);
  const name = org?.name || page?.headline;
  if (!name) return { skip: "no_entity" };
  if (!L.nameMatchesPage(name, html)) return { skip: "name_mismatch" };
  const addr = org?.address || {};
  const loc = L.resolveLaunchLocation(byCity, { city: addr.addressLocality || "", state: addr.addressRegion || "" });
  if (!loc) return { skip: "outside_launch_region" };
  const phones = L.extractPhones(html, org);
  const emails = L.extractEmails(html, org);
  const imgs = L.extractImages(org, html, /cdn\.spalba\.com/i);
  return {
    record: {
      type: "vendor",
      businessName: String(name).trim(),
      description: L.stripHtml(org?.description || page?.description || `${name} — event vendor in ${loc.city}.`).slice(0, 1000),
      city: loc.city,
      state: loc.state,
      region: loc.region,
      locationId: loc.locationId,
      newLocation: loc.created ? { locationId: loc.locationId, city: loc.city, state: loc.state, region: loc.region } : null,
      address: [addr.streetAddress, addr.addressLocality, addr.addressRegion, addr.postalCode].filter(Boolean).join(", "),
      pincode: addr.postalCode ? String(addr.postalCode) : "",
      images: imgs,
      phone: phones[0] || "",
      email: emails[0] || "",
      categoryId: L.mapCategory(`${org?.description || page?.headline || ""} ${name}`),
      sourceUrl: item.url,
      source: "spalba",
    },
  };
}

const PARSERS = {
  venuelook: parseVenueLook,
  weddingbazaar: parseWeddingBazaar,
  setmyevent: parseSetMyEvent,
  spalba: parseSpalba,
};

async function main() {
  log(`=== Scrape ${SOURCE} starting ===`);
  const [locsSnap, venSnap, vndSnap] = await Promise.all([
    db.collection("locations").where("active", "==", true).get(),
    db.collection("venues").get(),
    db.collection("vendors").get(),
  ]);
  const activeLocations = locsSnap.docs.map((d) => ({ locationId: d.data().locationId || d.id, ...d.data() }));
  const byCity = L.buildLocationIndex(activeLocations);
  const existingUrls = new Set();
  venSnap.docs.forEach((d) => { if (d.data().sourceUrl) existingUrls.add(String(d.data().sourceUrl).trim()); });
  vndSnap.docs.forEach((d) => { if (d.data().sourceUrl) existingUrls.add(String(d.data().sourceUrl).trim()); });
  log(`Loaded active locations=${activeLocations.length}, existing sourceUrls=${existingUrls.size}`);

  const processed = L.loadJsonl(OUT_FILE);
  log(`Already processed URLs: ${processed.size}`);

  const items = await collectUrls(byCity, existingUrls, new Set());
  const todo = items.filter((it) => !processed.has(it.url.replace(/\/$/, "")) && !processed.has(it.url));
  log(`Sitemap candidate URLs: ${items.length}, remaining to fetch: ${todo.length}`);
  if (!todo.length) { log("Nothing to do."); process.exit(0); }

  const parse = PARSERS[SOURCE];
  let accepted = 0, venues = 0, vendors = 0, withPhone = 0;
  const reasons = {};

  await L.runPool(
    todo,
    cfg.concurrency,
    async (item) => {
      const res = await L.fetchHtml(item.url, { timeoutMs: 20000, retries: 2 });
      const key = item.url.replace(/\/$/, "");
      if (!res.ok || !res.html) {
        // WeddingBazaar WAF: when rate-limited (403), do NOT mark the URL processed; back off and retry later
        const retryLater = SOURCE === "weddingbazaar" && (res.status === 403 || res.status === 429);
        if (!retryLater) {
          appendJsonlSafe({ url: key, accepted: false, reason: res.error || "http_error", status: res.status });
        }
        reasons["http_error"] = (reasons["http_error"] || 0) + 1;
        if (retryLater) await L.sleep(12000);
        return;
      }
      let parsed;
      try { parsed = parse(res.html, item, byCity); } catch (e) { parsed = { skip: "parse_error" }; }
      if (!parsed || parsed.skip) {
        appendJsonlSafe({ url: key, accepted: false, reason: parsed?.skip || "parse_error", status: res.status });
        const r = parsed?.skip || "parse_error";
        reasons[r] = (reasons[r] || 0) + 1;
        return;
      }
      const rec = { ...parsed.record, url: key, verified: true, scrapedAt: new Date().toISOString(), accepted: true };
      appendJsonlSafe(rec);
      accepted++;
      if (rec.type === "venue") venues++; else vendors++;
      if (rec.phone) withPhone++;
    },
    (done, total, secs) => {
      log(`[${SOURCE}] ${done}/${total} (${secs}s) accepted=${accepted} venues=${venues} vendors=${vendors} phones=${withPhone} skips=${JSON.stringify(reasons)}`);
    }
  );

  log(`=== ${SOURCE} done: accepted=${accepted} (venues=${venues}, vendors=${vendors}, phone=${withPhone}) skips=${JSON.stringify(reasons)} ===`);
  process.exit(0);
}

function appendJsonlSafe(obj) {
  try { fs.appendFileSync(OUT_FILE, JSON.stringify(obj) + "\n"); } catch (e) { log("append error: " + e.message); }
}

main().catch((e) => { log("[FATAL] " + (e.stack || e)); process.exit(1); });
