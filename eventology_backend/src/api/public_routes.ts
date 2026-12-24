import * as express from "express";
import { SystemMessage, HumanMessage } from "@langchain/core/messages";
import { db } from "../config/firebase";
import { getLLMProvider } from "../llm/provider";

export const publicRouter = express.Router();

const ALLOWED_IMAGE_HOSTS = new Set([
  "cdn.venuelook.com",
  "images.unsplash.com",
  "firebasestorage.googleapis.com",
  "storage.googleapis.com",
  "lh3.googleusercontent.com",
  "res.cloudinary.com",
]);

function isAllowedImageHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (ALLOWED_IMAGE_HOSTS.has(host)) return true;
  return host.endsWith(".cloudinary.com") || host.endsWith(".googleusercontent.com");
}

/**
 * GET /api/public/image?url=...
 * CORS-safe image proxy for listing photos served from hosts that do not send
 * browser CORS headers (Flutter Web loads network images with XHR/fetch).
 * Strict host allowlist prevents SSRF.
 */
publicRouter.get("/image", async (req: express.Request, res: express.Response) => {
  try {
    const raw = String(req.query.url || "").trim();
    if (!raw) {
      res.status(400).json({ error: "url is required" });
      return;
    }
    let target: URL;
    try {
      target = new URL(raw);
    } catch {
      res.status(400).json({ error: "Invalid image URL" });
      return;
    }
    if (target.protocol !== "https:" && target.protocol !== "http:") {
      res.status(400).json({ error: "Unsupported image URL" });
      return;
    }
    if (!isAllowedImageHost(target.hostname)) {
      res.status(400).json({ error: "Image host not allowed" });
      return;
    }
    const upstream = await fetch(target.toString(), {
      redirect: "follow",
      signal: AbortSignal.timeout(15000),
      headers: { Accept: "image/*", "User-Agent": "EventalogyImageProxy/1.0" },
    });
    if (!upstream.ok) {
      res.status(502).json({ error: "Image host returned an error" });
      return;
    }
    const contentType = (upstream.headers.get("content-type") || "").toLowerCase();
    if (!contentType.startsWith("image/")) {
      res.status(415).json({ error: "URL is not an image" });
      return;
    }
    const declaredLength = Number(upstream.headers.get("content-length") || 0);
    if (declaredLength > 8 * 1024 * 1024) {
      res.status(413).json({ error: "Image is too large" });
      return;
    }
    const buffer = Buffer.from(await upstream.arrayBuffer());
    if (buffer.byteLength > 8 * 1024 * 1024) {
      res.status(413).json({ error: "Image is too large" });
      return;
    }
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.send(buffer);
  } catch (err: any) {
    res.status(502).json({ error: "Image unavailable" });
  }
});

// Simple in-memory IP rate limiter for public demo/pre-plan endpoints
const demoRateMap = new Map<string, { count: number; resetAt: number }>();

function checkDemoRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = demoRateMap.get(ip);
  if (!entry || entry.resetAt < now) {
    demoRateMap.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 25) return false;
  entry.count++;
  return true;
}

// Cache lookup maps (locations, venueTypes, categories, total counts) for 2 minutes
let metaCache: {
  expiresAt: number;
  locationMap: Map<string, string>;
  venueTypeMap: Map<string, string>;
  categoryMap: Map<string, string>;
  counts: { venues: number; vendors: number; packages: number; locations: number };
} | null = null;

async function getCatalogMeta() {
  if (metaCache && metaCache.expiresAt > Date.now()) {
    return metaCache;
  }
  const [locationsSnap, venueTypesSnap, categoriesSnap, venuesCount, vendorsCount, packagesCount] =
    await Promise.all([
      db.collection("locations").where("active", "==", true).limit(800).get(),
      db.collection("venueTypes").limit(50).get(),
      db.collection("categories").limit(50).get(),
      db.collection("venues").where("status", "==", "active").count().get(),
      db.collection("vendors").where("status", "==", "active").count().get(),
      db.collection("packages").count().get(),
    ]);

  const locationMap = new Map<string, string>();
  locationsSnap.forEach((doc) => {
    const d = doc.data();
    const label = [d.city || d.name, d.state].filter(Boolean).join(", ");
    if (label) locationMap.set(doc.id, label);
  });

  const venueTypeMap = new Map<string, string>();
  venueTypesSnap.forEach((doc) => {
    const d = doc.data();
    if (d.name) venueTypeMap.set(doc.id, String(d.name));
  });

  const categoryMap = new Map<string, string>();
  categoriesSnap.forEach((doc) => {
    const d = doc.data();
    if (d.name) categoryMap.set(doc.id, String(d.name));
  });

  metaCache = {
    expiresAt: Date.now() + 2 * 60 * 1000,
    locationMap,
    venueTypeMap,
    categoryMap,
    counts: {
      venues: venuesCount.data().count,
      vendors: vendorsCount.data().count,
      packages: packagesCount.data().count,
      locations: locationsSnap.size,
    },
  };
  return metaCache;
}

async function fetchOrderedCollection(colName: string, limitCount: number) {
  const isCatalogListing = colName === "venues" || colName === "vendors";
  const base = isCatalogListing
    ? db.collection(colName).where("status", "==", "active")
    : db.collection(colName);
  try {
    return await base.orderBy("createdAt", "desc").limit(limitCount).get();
  } catch {
    return await base.limit(limitCount).get();
  }
}

/** Maps a Firestore venue doc to the PII-free public catalog shape. */
function mapPublicVenueDoc(doc: any, meta: any): any | null {
  const d = doc.data() || {};
  const status = String(d.status ?? "active").toLowerCase();
  if (status === "suspended" || status === "inactive") return null;
  const city = meta.locationMap.get(String(d.locationId ?? "")) || String(d.city ?? "India");
  const spaceType = meta.venueTypeMap.get(String(d.venueTypeId ?? "")) || String(d.venueType || "Event Venue");
  return {
    id: doc.id,
    name: String(d.name ?? "Event Venue"),
    description: String(d.description ?? "").slice(0, 240),
    city,
    spaceType,
    capacityPax: typeof d.capacity === "number" ? d.capacity : Number(d.capacity) || null,
    priceFrom: typeof d.priceFrom === "number" ? d.priceFrom : null,
    priceTo: typeof d.priceTo === "number" ? d.priceTo : null,
    amenities: Array.isArray(d.amenities) ? d.amenities.slice(0, 6).map(String) : [],
    image: Array.isArray(d.images) && d.images[0] ? String(d.images[0]) : null,
    verified: Boolean(d.verified),
    status,
  };
}

/** Maps a Firestore vendor doc to the PII-free public catalog shape. */
function mapPublicVendorDoc(doc: any, meta: any): any | null {
  const d = doc.data() || {};
  const status = String(d.status ?? "active").toLowerCase();
  if (status === "suspended" || status === "inactive") return null;
  const catIds: string[] = Array.isArray(d.categoryIds) ? d.categoryIds.map(String) : [];
  const category =
    catIds.map((id) => meta.categoryMap.get(id)).find(Boolean) ||
    String(d.category || "Event Production");
  const city = meta.locationMap.get(String(d.locationId ?? "")) || String(d.city ?? "Pan-India");
  return {
    id: doc.id,
    name: String(d.businessName ?? d.name ?? "Verified Partner"),
    category,
    categoryIds: catIds.slice(0, 10),
    city,
    pricingModel: String(d.pricingModel ?? "package"),
    priceRange: d.priceRange ? String(d.priceRange) : null,
    rating: typeof d.rating === "number" ? d.rating.toFixed(2) : null,
    verified: Boolean(d.verified),
    status,
    image: Array.isArray(d.images) && d.images[0] ? String(d.images[0]) : null,
  };
}

/**
 * GET /api/public/catalog
 * Read-only, PII-free public showcase of venues, vendors, and packages
 * sorted newest-first so newly registered listings appear immediately.
 */
publicRouter.get("/catalog", async (req: express.Request, res: express.Response) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(48, Math.max(6, Number(req.query.limit) || 24));
    const q = String(req.query.q || "").trim().toLowerCase();
    const tab = String(req.query.tab || "all");
    const categoryId = String(req.query.categoryId || "").trim();

    const meta = await getCatalogMeta();
    const fetchLimit = q ? 300 : page * limit;

    const [venuesSnap, vendorsSnap, packagesSnap] = await Promise.all([
      tab === "vendors" ? Promise.resolve(null) : fetchOrderedCollection("venues", fetchLimit),
      tab === "venues" ? Promise.resolve(null) : fetchOrderedCollection("vendors", fetchLimit),
      tab === "all" ? db.collection("packages").limit(12).get() : Promise.resolve(null),
    ]);

    let venues: any[] = [];
    if (venuesSnap) {
      venues = venuesSnap.docs
        .map((doc) => mapPublicVenueDoc(doc, meta))
        .filter(Boolean);

      if (q) {
        venues = venues.filter(
          (v) =>
            v.name.toLowerCase().includes(q) ||
            v.city.toLowerCase().includes(q) ||
            v.spaceType.toLowerCase().includes(q)
        );
      }
      const start = (page - 1) * limit;
      venues = venues.slice(start, start + limit);
    }

    let vendors: any[] = [];
    if (vendorsSnap) {
      vendors = vendorsSnap.docs
        .map((doc) => mapPublicVendorDoc(doc, meta))
        .filter(Boolean);

      if (categoryId) {
        vendors = vendors.filter(
          (v) => Array.isArray(v.categoryIds) && v.categoryIds.includes(categoryId)
        );
      }

      if (q) {
        vendors = vendors.filter(
          (v) =>
            v.name.toLowerCase().includes(q) ||
            v.city.toLowerCase().includes(q) ||
            v.category.toLowerCase().includes(q)
        );
      }
      const start = (page - 1) * limit;
      vendors = vendors.slice(start, start + limit);
    }

    const packages = packagesSnap
      ? packagesSnap.docs
          .map((doc) => {
            const d = doc.data();
            if (d.active === false) return null;
            return {
              id: doc.id,
              name: String(d.name ?? "Event Package"),
              description: String(d.description ?? "").slice(0, 220),
              price: typeof d.price === "number" ? d.price : Number(d.price) || null,
              discount: typeof d.discount === "number" ? d.discount : 0,
              servicesCount: Array.isArray(d.serviceIds) ? d.serviceIds.length : 0,
            };
          })
          .filter(Boolean)
      : [];

    res.setHeader("Cache-Control", "public, max-age=60, s-maxage=60");
    res.json({
      success: true,
      page,
      limit,
      counts: meta.counts,
      venues,
      vendors,
      packages,
    });
  } catch (err: any) {
    console.error("[PublicCatalog] Error fetching public catalog:", err?.message);
    res.status(500).json({ success: false, error: "Catalog temporarily unavailable" });
  }
});

/**
 * GET /api/public/catalog/:id
 * Public, PII-free detail lookup for a single venue or vendor listing.
 */
publicRouter.get("/catalog/:id", async (req: express.Request, res: express.Response) => {
  try {
    const id = String(req.params.id || "").trim();
    if (!id) {
      res.status(400).json({ success: false, error: "Listing id is required." });
      return;
    }
    const meta = await getCatalogMeta();
    const [venueSnap, vendorSnap] = await Promise.all([
      db.collection("venues").doc(id).get(),
      db.collection("vendors").doc(id).get(),
    ]);
    // mapPublicVenueDoc / mapPublicVendorDoc hide suspended + inactive listings automatically.
    if (venueSnap.exists) {
      const venue = mapPublicVenueDoc(venueSnap, meta);
      if (!venue) {
        res.status(404).json({ success: false, error: "Listing not found." });
        return;
      }
      res.setHeader("Cache-Control", "public, max-age=60, s-maxage=60");
      res.json({ success: true, type: "venue", venue });
      return;
    }
    if (vendorSnap.exists) {
      const vendor = mapPublicVendorDoc(vendorSnap, meta);
      if (!vendor) {
        res.status(404).json({ success: false, error: "Listing not found." });
        return;
      }
      res.setHeader("Cache-Control", "public, max-age=60, s-maxage=60");
      res.json({ success: true, type: "vendor", vendor });
      return;
    }
    res.status(404).json({ success: false, error: "Listing not found." });
  } catch (err: any) {
    console.error("[PublicCatalog] Error fetching listing detail:", err?.message);
    res.status(500).json({ success: false, error: "Listing temporarily unavailable" });
  }
});

/**
 * POST /api/public/demo-chat
 * Lightweight, rate-limited live concierge endpoint for the website preview.
 */
publicRouter.post("/demo-chat", async (req: express.Request, res: express.Response) => {
  const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown").split(",")[0].trim();
  if (!checkDemoRateLimit(ip)) {
    res.status(429).json({ success: false, error: "Demo rate limit reached. Please sign in to the Web App to continue." });
    return;
  }

  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
  if (!message || message.length > 600) {
    res.status(400).json({ success: false, error: "Please enter a brief event description (max 600 characters)." });
    return;
  }

  try {
    const meta = await getCatalogMeta();
    const llm = getLLMProvider({ role: "chat", temperature: 0.35 });

    const systemPrompt = `You are the Eventalogy Event Concierge on the Eventalogy website.
We have ${meta.counts.venues.toLocaleString("en-IN")} verified venues and ${meta.counts.vendors.toLocaleString("en-IN")} verified production vendors across ${meta.counts.locations} Indian cities.
Respond concisely in 2-3 sentences with a helpful, human, luxury-hospitality tone, summarizing the recommended venue tier, core production needs, and 25/50/25 milestone escrow protection. Then ask 1 clarifying follow-up question (like target date or city/vibe).`;

    const aiMsg = await llm.invoke([
      new SystemMessage(systemPrompt),
      new HumanMessage(message),
    ]);

    const replyText =
      typeof aiMsg.content === "string"
        ? aiMsg.content
        : Array.isArray(aiMsg.content)
        ? aiMsg.content.map((c: any) => c?.text || "").join(" ").trim()
        : "I've noted your event requirements and prepared an initial shortlist from our verified venues and production partners. Could you share your target date and preferred city?";

    res.json({
      success: true,
      reply: replyText,
      counts: meta.counts,
    });
  } catch (err: any) {
    console.error("[PublicDemoChat] Error:", err?.message);
    res.status(500).json({
      success: false,
      error: "Concierge is temporarily busy. Please try again or open the Web App.",
    });
  }
});

/**
 * POST /api/public/pre-plan
 * OpenAPI / ChatGPT / Gemini / Claude / Grok action endpoint.
 * Accepts structured event parameters and returns a pre-plan, shortlisted
 * venues/vendors, indicative budget split, and a deep-link into Eventalogy Web App.
 */
publicRouter.post("/pre-plan", async (req: express.Request, res: express.Response) => {
  const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown").split(",")[0].trim();
  if (!checkDemoRateLimit(ip)) {
    res.status(429).json({ success: false, error: "Rate limit reached." });
    return;
  }

  const eventType = String(req.body?.eventType || "Celebration").trim();
  const city = String(req.body?.city || "India").trim();
  const guestCount = Math.max(10, Number(req.body?.guestCount) || 150);
  const budgetInr = Number(req.body?.budgetInr) || 350000;
  const selectedVenueOrVendor = req.body?.selectedItem ? String(req.body.selectedItem).trim() : null;

  try {
    const meta = await getCatalogMeta();
    const cityLower = city.toLowerCase();
    const venuesSnap = await fetchOrderedCollection("venues", 120);
    const matchingVenues = venuesSnap.docs
      .map((doc) => {
        const d = doc.data();
        const status = String(d.status ?? "active").toLowerCase();
        if (status === "suspended" || status === "inactive") return null;
        const vCity = meta.locationMap.get(String(d.locationId ?? "")) || String(d.city ?? "India");
        return {
          id: doc.id,
          name: String(d.name ?? "Verified Venue"),
          city: vCity,
          capacity: typeof d.capacity === "number" ? d.capacity : Number(d.capacity) || 300,
          priceFrom: typeof d.priceFrom === "number" ? d.priceFrom : null,
        };
      })
      .filter((v): v is NonNullable<typeof v> => Boolean(v))
      .filter((v) => !city || cityLower === "india" || v.city.toLowerCase().includes(cityLower))
      .slice(0, 5);

    const briefParam = encodeURIComponent(
      `Plan a ${guestCount}-guest ${eventType} in ${city} with budget INR ${budgetInr.toLocaleString("en-IN")}${
        selectedVenueOrVendor ? ` featuring ${selectedVenueOrVendor}` : ""
      }`
    );

    res.json({
      success: true,
      platform: "Eventalogy",
      summary: {
        eventType,
        city,
        guestCount,
        budgetInr,
        selectedItem: selectedVenueOrVendor,
      },
      recommendedTier:
        budgetInr < 100000 ? "Essential (From ₹49,000)" : budgetInr < 200000 ? "Celebration (From ₹1,49,000)" : "Corporate / Custom",
      indicativeSplitInr: {
        venueAndHospitality: Math.round(budgetInr * 0.45),
        productionAvAndDecor: Math.round(budgetInr * 0.35),
        powerLogisticsAndContingency: Math.round(budgetInr * 0.2),
      },
      escrowSchedule: "25% Booking Lock / 50% Load-In & Soundcheck / 25% Clean Strike",
      shortlistedVenues: matchingVenues,
      totalInventory: meta.counts,
      continueInEventalogyUrl: `https://eventology-website.vercel.app/app?brief=${briefParam}`,
    });
  } catch (err: any) {
    console.error("[PublicPrePlan] Error:", err?.message);
    res.status(500).json({ success: false, error: "Could not generate pre-plan" });
  }
});

/**
 * GET /api/public/openapi.json
 * OpenAPI 3.1 schema for ChatGPT Custom GPTs, Gemini Extensions, and AI Agents.
 */
publicRouter.get("/openapi.json", (_req: express.Request, res: express.Response) => {
  res.json({
    openapi: "3.1.0",
    info: {
      title: "Eventalogy Public Event Planning & Venue Discovery API",
      version: "1.0.0",
      description:
        "Search 5,600+ verified Indian event venues and 3,248+ production vendors, and generate pre-plans with milestone escrow protection.",
    },
    servers: [{ url: "https://eventology-backend-kffn.onrender.com" }],
    paths: {
      "/api/public/catalog": {
        get: {
          operationId: "searchEventalogyCatalog",
          summary: "Search verified venues, vendors, and packages across India",
          parameters: [
            { name: "tab", in: "query", schema: { type: "string", enum: ["venues", "vendors", "all"] } },
            { name: "q", in: "query", schema: { type: "string" }, description: "City, venue name, or service keyword" },
            { name: "page", in: "query", schema: { type: "integer", default: 1 } },
            { name: "limit", in: "query", schema: { type: "integer", default: 12 } },
          ],
          responses: {
            "200": { description: "List of matching venues, vendors, and total counts" },
          },
        },
      },
      "/api/public/pre-plan": {
        post: {
          operationId: "createEventPrePlan",
          summary: "Generate an Indian event pre-plan, budget split, venue shortlist, and Eventalogy booking link",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    eventType: { type: "string", example: "Corporate Summit" },
                    city: { type: "string", example: "Bengaluru" },
                    guestCount: { type: "integer", example: 200 },
                    budgetInr: { type: "number", example: 350000 },
                    selectedItem: { type: "string" },
                  },
                  required: ["eventType", "city", "guestCount"],
                },
              },
            },
          },
          responses: {
            "200": { description: "Structured pre-plan and Eventalogy Studio handoff URL" },
          },
        },
      },
    },
  });
});
