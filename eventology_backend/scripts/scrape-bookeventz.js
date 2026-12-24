/**
 * BookEventz launch-region scraper.
 * - Venue sitemaps are listing pages with ItemList JSON-LD (20 venues each) -> venue records
 * - Vendor sitemaps are vendor detail pages -> vendor records
 * Keeps only launch-region cities, verifies live page (HTTP 200) + name present.
 * Output: scrape_output/bookeventz.jsonl (resumable)
 */
"use strict";

const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const L = require("./scrape-lib");

const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
initializeApp({ credential: cert(JSON.parse(fs.readFileSync(credPath, "utf8"))) });
const db = getFirestore("user-data");

const OUT_FILE = path.join(L.SCRAPE_DIR, "bookeventz.jsonl");
const PROGRESS_FILE = path.join(L.SCRAPE_DIR, "bookeventz.progress.log");
const CONCURRENCY = 6;

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  console.log(line);
  try { fs.appendFileSync(PROGRESS_FILE, line + "\n"); } catch (_) {}
}

async function fetchPartial(url, maxBytes = 260000) {
  let lastErr = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        redirect: "follow",
        headers: {
          "User-Agent": L.UA,
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-IN,en;q=0.9",
        },
        signal: AbortSignal.timeout(25000),
      });
      if (res.status === 403 || res.status === 429 || res.status >= 500) {
        lastErr = `http_${res.status}`;
        try { await res.body?.cancel(); } catch (_) {}
        if (attempt < 2) { await L.sleep(2000 * (attempt + 1)); continue; }
        return { ok: false, status: res.status, error: lastErr, html: "" };
      }
      const reader = res.body.getReader();
      const chunks = [];
      let size = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        size += value.length;
        if (size >= maxBytes) { try { await reader.cancel(); } catch (_) {} break; }
      }
      const html = Buffer.concat(chunks).toString("utf8");
      return { ok: res.status >= 200 && res.status < 300, status: res.status, error: res.ok ? "" : `http_${res.status}`, html };
    } catch (e) {
      lastErr = e?.name === "TimeoutError" || e?.name === "AbortError" ? "timeout" : (e?.cause?.code || e?.message || "network");
      if (attempt < 2) { await L.sleep(1200 * (attempt + 1)); continue; }
    }
  }
  return { ok: false, status: 0, error: String(lastErr).slice(0, 80), html: "" };
}

async function getSitemapUrls(url) {
  const res = await L.fetchHtml(url, { timeoutMs: 60000, retries: 2 });
  if (!res.html) return [];
  return [...res.html.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => L.unescapeXml(m[1].trim()));
}

function makeCitySlugFilter(byCity) {
  const set = new Set();
  for (const k of byCity.keys()) set.add(k.replace(/\s+/g, "-"));
  ["new-delhi", "delhi-ncr", "gurgaon", "gurugram", "noida", "greater-noida", "ghaziabad", "faridabad", "sonipat", "bahadurgarh", "meerut", "navi-mumbai", "chhatrapati-sambhajinagar", "aurangabad", "ahmednagar", "naukuchiatal"].forEach((s) => set.add(s));
  return set;
}

async function collectUrls(byCity, existingUrls) {
  const citySlugs = makeCitySlugFilter(byCity);
  const venueMaps = [
    "sitemap-mumbai.xml", "sitemap-ahmedabad.xml", "sitemap-hyderabad.xml", "sitemap-delhi.xml",
    "sitemap-tier2citiesindia-0.xml", "sitemap-tier2citiesindia-1.xml",
  ];
  const vendorMaps = [
    "sitemap-mumbai-vendors.xml", "sitemap-ahmedabad-vendors.xml", "sitemap-hyderabad-vendors.xml",
    "sitemap-delhi-vendors.xml", "sitemap-tier2citiesindia-vendors-0.xml",
  ];
  const out = [];
  const seen = new Set();
  const push = (u, meta) => {
    const clean = u.replace(/\/$/, "");
    if (seen.has(clean) || existingUrls.has(clean) || existingUrls.has(u)) return;
    seen.add(clean);
    out.push({ url: u, ...meta });
  };
  for (const m of venueMaps) {
    const urls = await getSitemapUrls(`https://www.bookeventz.com/${m}`);
    let kept = 0;
    for (const u of urls) {
      try {
        const seg = new URL(u).pathname.split("/").filter(Boolean);
        const citySlug = seg[1];
        if (!citySlug || !citySlugs.has(citySlug.toLowerCase())) continue;
        const cat = seg[0] || "banquets";
        push(u, { kind: "venue-map", urlCitySlug: citySlug, catSlug: cat });
        kept++;
      } catch (_) {}
    }
    log(`[bookeventz] ${m}: total ${urls.length}, launch ${kept}`);
  }
  for (const m of vendorMaps) {
    const urls = await getSitemapUrls(`https://www.bookeventz.com/${m}`);
    let kept = 0;
    for (const u of urls) {
      try {
        const seg = new URL(u).pathname.split("/").filter(Boolean);
        if (seg.length < 3) continue;
        const citySlug = seg[1];
        if (!citySlug || !citySlugs.has(citySlug.toLowerCase())) continue;
        push(u, { kind: "vendor-map", urlCitySlug: citySlug, catSlug: seg[0] || "" });
        kept++;
      } catch (_) {}
    }
    log(`[bookeventz] ${m}: total ${urls.length}, launch ${kept}`);
  }
  return out;
}

function parseTitleName(html) {
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "";
  const clean = L.stripHtml(title).replace(/^Best\s+/i, "");
  // patterns: "Name - Best ...", "Name | Bookeventz"
  let name = clean.split(/\s+[-|–]\s+/)[0].trim();
  if (/bookeventz|book eventz/i.test(name)) name = clean.split("|")[0].trim();
  return name;
}

function recordFromDetail(html, item, byCity) {
  const seg = new URL(item.url).pathname.split("/").filter(Boolean);
  const isVenue = item.kind === "venue-map";
  // for venue map pages, detail URLs look like /banquets/city/area/venue-slug OR listing pages /banquets/city/area/event-type
  const name = parseTitleName(html);
  if (!name || name.length > 90) return { skip: "no_name" };
  if (!L.nameMatchesPage(name, html)) return { skip: "name_mismatch" };
  const loc = L.resolveLaunchLocation(byCity, { urlCitySlug: seg[1], city: "", state: "" });
  if (!loc) return { skip: "outside_launch_region" };
  const desc = L.stripHtml(L.extractMeta(html, "description") || "").slice(0, 500);
  const imgs = [...new Set([...html.matchAll(/https:\/\/media\.bookeventz\.com\/[^"'\s<>]+/g)].map((m) => m[0]))].slice(0, 4);
  if (isVenue) {
    return {
      record: {
        type: "venue",
        name,
        description: desc || `${name} — event venue in ${loc.city}.`,
        city: loc.city,
        state: loc.state,
        region: loc.region,
        locationId: loc.locationId,
        newLocation: loc.created ? { locationId: loc.locationId, city: loc.city, state: loc.state, region: loc.region } : null,
        address: "",
        images: imgs,
        phone: "",
        email: "",
        venueTypeId: L.mapVenueType(`${seg[0]} ${name}`),
        sourceUrl: item.url,
        source: "bookeventz",
      },
    };
  }
  return {
    record: {
      type: "vendor",
      businessName: name,
      description: desc || `${name} — event vendor in ${loc.city}.`,
      city: loc.city,
      state: loc.state,
      region: loc.region,
      locationId: loc.locationId,
      newLocation: loc.created ? { locationId: loc.locationId, city: loc.city, state: loc.state, region: loc.region } : null,
      address: "",
      images: imgs,
      phone: "",
      email: "",
      categoryId: L.mapCategory(`${seg[0] || ""} ${name}`),
      sourceUrl: item.url,
      source: "bookeventz",
    },
  };
}

async function main() {
  log("=== Scrape bookeventz starting ===");
  const [locsSnap, venSnap, vndSnap] = await Promise.all([
    db.collection("locations").where("active", "==", true).get(),
    db.collection("venues").get(),
    db.collection("vendors").get(),
  ]);
  const activeLocations = locsSnap.docs.map((d) => ({ locationId: d.data().locationId || d.id, ...d.data() }));
  const byCity = L.buildLocationIndex(activeLocations);
  const existingUrls = new Set();
  venSnap.docs.forEach((d) => { if (d.data().sourceUrl) existingUrls.add(String(d.data().sourceUrl).trim().replace(/\/$/, "")); });
  vndSnap.docs.forEach((d) => { if (d.data().sourceUrl) existingUrls.add(String(d.data().sourceUrl).trim().replace(/\/$/, "")); });
  log(`Loaded activeLocations=${activeLocations.length} existingUrls=${existingUrls.size}`);

  const processed = L.loadJsonl(OUT_FILE);
  log(`Already processed URLs: ${processed.size}`);
  const items = await collectUrls(byCity, existingUrls);
  const todo = items.filter((it) => !processed.has(it.url.replace(/\/$/, "")) && !processed.has(it.url));
  log(`Candidate URLs: ${items.length}, remaining: ${todo.length}`);
  if (!todo.length) { log("Nothing to do."); process.exit(0); }

  let accepted = 0, venues = 0, vendors = 0;
  const reasons = {};
  const seenItemUrls = new Set();

  await L.runPool(
    todo,
    CONCURRENCY,
    async (item) => {
      const key = item.url.replace(/\/$/, "");
      const res = await fetchPartial(item.url, 260000);
      if (!res.ok || !res.html) {
        append({ url: key, accepted: false, reason: res.error || "http_error", status: res.status });
        reasons["http_error"] = (reasons["http_error"] || 0) + 1;
        return;
      }
      // check ItemList JSON-LD (listing page)
      const lds = L.parseLdBlocks(res.html);
      const itemList = lds.find((x) => x["@type"] === "ItemList" && Array.isArray(x.itemListElement));
      if (itemList && itemList.itemListElement.length) {
        let produced = 0;
        for (const el of itemList.itemListElement) {
          const name = el?.name;
          const itemUrl = el?.url;
          if (!name || !itemUrl || typeof name !== "string" || typeof itemUrl !== "string") continue;
          const cleanUrl = itemUrl.replace(/\/$/, "");
          if (seenItemUrls.has(cleanUrl)) continue;
          const seg = new URL(itemUrl).pathname.split("/").filter(Boolean);
          const loc = L.resolveLaunchLocation(byCity, { urlCitySlug: seg[1], city: "", state: "" });
          if (!loc) continue;
          seenItemUrls.add(cleanUrl);
          const isVenue = item.kind === "venue-map" || !/artist|planner|photograph|dj|decor|cater|makeup|mehendi|band|singer|anchor|choreo/i.test(seg[0] || "");
          const imgs = typeof el.image === "string" ? [el.image] : [];
          const base = {
            city: loc.city, state: loc.state, region: loc.region, locationId: loc.locationId,
            newLocation: loc.created ? { locationId: loc.locationId, city: loc.city, state: loc.state, region: loc.region } : null,
            address: "", images: imgs, phone: "", email: "", sourceUrl: cleanUrl, source: "bookeventz",
            verified: true, verification: "live_listing_page_itemlist", scrapedAt: new Date().toISOString(), accepted: true, url: cleanUrl,
          };
          if (isVenue) {
            append({ ...base, type: "venue", name, description: `${name} — event venue in ${loc.city}.`, venueTypeId: L.mapVenueType(`${seg[0]} ${name}`) });
            venues++;
          } else {
            append({ ...base, type: "vendor", businessName: name, description: `${name} — event vendor in ${loc.city}.`, categoryId: L.mapCategory(`${seg[0]} ${name}`) });
            vendors++;
          }
          accepted++;
          produced++;
        }
        // mark listing page itself processed
        append({ url: key, accepted: false, reason: "listing_harvested", harvested: produced, status: res.status });
        return;
      }
      // otherwise treat as detail page
      let parsed;
      try { parsed = recordFromDetail(res.html, item, byCity); } catch (e) { parsed = { skip: "parse_error" }; }
      if (!parsed || parsed.skip) {
        append({ url: key, accepted: false, reason: parsed?.skip || "parse_error", status: res.status });
        const r = parsed?.skip || "parse_error";
        reasons[r] = (reasons[r] || 0) + 1;
        return;
      }
      append({ ...parsed.record, url: key, verified: true, scrapedAt: new Date().toISOString(), accepted: true });
      accepted++;
      if (parsed.record.type === "venue") venues++; else vendors++;
    },
    (done, total, secs) => log(`[bookeventz] ${done}/${total} (${secs}s) accepted=${accepted} venues=${venues} vendors=${vendors} reasons=${JSON.stringify(reasons)}`)
  );

  log(`=== bookeventz done: accepted=${accepted} (venues=${venues}, vendors=${vendors}) reasons=${JSON.stringify(reasons)} ===`);
  process.exit(0);
}

function append(obj) {
  try { fs.appendFileSync(OUT_FILE, JSON.stringify(obj) + "\n"); } catch (e) { log("append err " + e.message); }
}

main().catch((e) => { log("[FATAL] " + (e.stack || e)); process.exit(1); });
