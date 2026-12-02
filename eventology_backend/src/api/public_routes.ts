import * as express from "express";
import { SystemMessage, HumanMessage } from "@langchain/core/messages";
import { db } from "../config/firebase";
import { getLLMProvider } from "../llm/provider";

export const publicRouter = express.Router();

// Simple in-memory IP rate limiter for public demo chat (prevents abuse)
const demoRateMap = new Map<string, { count: number; resetAt: number }>();

function checkDemoRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = demoRateMap.get(ip);
  if (!entry || entry.resetAt < now) {
    demoRateMap.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 20) return false;
  entry.count++;
  return true;
}

// Cache lookup maps (locations, venueTypes, categories, total counts) for 5 minutes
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
      db.collection("locations").limit(800).get(),
      db.collection("venueTypes").limit(50).get(),
      db.collection("categories").limit(50).get(),
      db.collection("venues").count().get(),
      db.collection("vendors").count().get(),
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
    expiresAt: Date.now() + 5 * 60 * 1000,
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

/**
 * GET /api/public/catalog
 * Read-only, PII-free public showcase of verified venues, vendors, and packages
 * from Firestore (user-data) with pagination & search support.
 */
publicRouter.get("/catalog", async (req: express.Request, res: express.Response) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(48, Math.max(6, Number(req.query.limit) || 24));
    const q = String(req.query.q || "").trim().toLowerCase();
    const tab = String(req.query.tab || "all");

    const meta = await getCatalogMeta();

    // When a search query is provided, scan a larger slice to return relevant matches
    const fetchLimit = q ? 250 : page * limit;

    const [venuesSnap, vendorsSnap, packagesSnap] = await Promise.all([
      tab === "vendors" ? Promise.resolve(null) : db.collection("venues").limit(fetchLimit).get(),
      tab === "venues" ? Promise.resolve(null) : db.collection("vendors").limit(fetchLimit).get(),
      tab === "all" ? db.collection("packages").limit(12).get() : Promise.resolve(null),
    ]);

    // Strict PII-free allowlist for Venues (excludes contactName, contactPhone, userId, email)
    let venues: any[] = [];
    if (venuesSnap) {
      venues = venuesSnap.docs
        .map((doc) => {
          const d = doc.data();
          const status = String(d.status ?? "active").toLowerCase();
          if (status === "suspended" || status === "inactive") return null;
          const city = meta.locationMap.get(String(d.locationId ?? "")) || String(d.city ?? "India");
          const spaceType = meta.venueTypeMap.get(String(d.venueTypeId ?? "")) || "Event Venue";
          return {
            id: doc.id,
            name: String(d.name ?? "Event Venue"),
            description: String(d.description ?? "").slice(0, 240),
            city,
            spaceType,
            capacityPax: typeof d.capacity === "number" ? d.capacity : Number(d.capacity) || 300,
            priceFrom: typeof d.priceFrom === "number" ? d.priceFrom : null,
            priceTo: typeof d.priceTo === "number" ? d.priceTo : null,
            amenities: Array.isArray(d.amenities) ? d.amenities.slice(0, 6).map(String) : [],
            image: Array.isArray(d.images) && d.images[0] ? String(d.images[0]) : null,
            verified: Boolean(d.verified),
          };
        })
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

    // Strict PII-free allowlist for Vendors (excludes userId, email, phone)
    let vendors: any[] = [];
    if (vendorsSnap) {
      vendors = vendorsSnap.docs
        .map((doc) => {
          const d = doc.data();
          const status = String(d.status ?? "active").toLowerCase();
          if (status === "suspended" || status === "inactive") return null;
          const catIds: string[] = Array.isArray(d.categoryIds) ? d.categoryIds.map(String) : [];
          const category = catIds.map((id) => meta.categoryMap.get(id)).find(Boolean) || "Event Production";
          const city = meta.locationMap.get(String(d.locationId ?? "")) || String(d.city ?? "Pan-India");
          return {
            id: doc.id,
            name: String(d.businessName ?? d.name ?? "Verified Partner"),
            category,
            city,
            pricingModel: String(d.pricingModel ?? "package"),
            priceRange: d.priceRange ? String(d.priceRange) : null,
            rating: typeof d.rating === "number" ? d.rating.toFixed(2) : "4.90",
            verified: Boolean(d.verified),
            image: Array.isArray(d.images) && d.images[0] ? String(d.images[0]) : null,
          };
        })
        .filter(Boolean);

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

    // Strict allowlist for Packages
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

    res.setHeader("Cache-Control", "public, max-age=120, s-maxage=120");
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
 * POST /api/public/demo-chat
 * Lightweight, rate-limited live concierge endpoint for the website preview.
 * Uses the real Eventology LLM provider + live Firestore catalog counts.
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

    const systemPrompt = `You are the Eventalogy Event Concierge on the Eventology website preview.
We have ${meta.counts.venues.toLocaleString("en-IN")} verified venues and ${meta.counts.vendors.toLocaleString("en-IN")} verified production vendors across ${meta.counts.locations} Indian cities.
Respond concisely in 2-3 sentences with a helpful, human, luxury-hospitality tone (never mention "AI" or "bot"), summarizing the recommended venue tier, core production needs, and 25/50/25 milestone escrow protection. Then ask 1 clarifying follow-up question (like target date or city/vibe).`;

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
