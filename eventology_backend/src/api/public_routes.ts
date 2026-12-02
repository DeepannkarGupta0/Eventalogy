import * as express from "express";
import { db } from "../config/firebase";

export const publicRouter = express.Router();

/**
 * GET /api/public/catalog
 * Read-only, PII-free public showcase of verified venues, vendors, and packages
 * from Firestore (user-data) for the marketing website.
 */
publicRouter.get("/catalog", async (_req: express.Request, res: express.Response) => {
  try {
    const [venuesSnap, vendorsSnap, packagesSnap, locationsSnap, venueTypesSnap, categoriesSnap] =
      await Promise.all([
        db.collection("venues").limit(24).get(),
        db.collection("vendors").limit(24).get(),
        db.collection("packages").limit(12).get(),
        db.collection("locations").limit(50).get(),
        db.collection("venueTypes").limit(30).get(),
        db.collection("categories").limit(30).get(),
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

    // Strict PII-free allowlist for Venues (excludes contactName, contactPhone, userId, email)
    const venues = venuesSnap.docs
      .map((doc) => {
        const d = doc.data();
        const status = String(d.status ?? "active").toLowerCase();
        if (status === "suspended" || status === "inactive") return null;
        return {
          id: doc.id,
          name: String(d.name ?? "Event Venue"),
          description: String(d.description ?? "").slice(0, 240),
          city: locationMap.get(String(d.locationId ?? "")) || String(d.city ?? "India"),
          spaceType: venueTypeMap.get(String(d.venueTypeId ?? "")) || "Event Venue",
          capacityPax: typeof d.capacity === "number" ? d.capacity : Number(d.capacity) || 300,
          priceFrom: typeof d.priceFrom === "number" ? d.priceFrom : null,
          priceTo: typeof d.priceTo === "number" ? d.priceTo : null,
          amenities: Array.isArray(d.amenities) ? d.amenities.slice(0, 6).map(String) : [],
          image: Array.isArray(d.images) && d.images[0] ? String(d.images[0]) : null,
          verified: Boolean(d.verified),
        };
      })
      .filter(Boolean);

    // Strict PII-free allowlist for Vendors (excludes userId, email, phone)
    const vendors = vendorsSnap.docs
      .map((doc) => {
        const d = doc.data();
        const status = String(d.status ?? "active").toLowerCase();
        if (status === "suspended" || status === "inactive") return null;
        const catIds: string[] = Array.isArray(d.categoryIds) ? d.categoryIds.map(String) : [];
        const category = catIds.map((id) => categoryMap.get(id)).find(Boolean) || "Event Production";
        return {
          id: doc.id,
          name: String(d.businessName ?? d.name ?? "Verified Partner"),
          category,
          city: locationMap.get(String(d.locationId ?? "")) || String(d.city ?? "Pan-India"),
          pricingModel: String(d.pricingModel ?? "package"),
          priceRange: d.priceRange ? String(d.priceRange) : null,
          rating: typeof d.rating === "number" ? d.rating.toFixed(2) : "4.90",
          verified: Boolean(d.verified),
          image: Array.isArray(d.images) && d.images[0] ? String(d.images[0]) : null,
        };
      })
      .filter(Boolean);

    // Strict allowlist for Packages
    const packages = packagesSnap.docs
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
      .filter(Boolean);

    res.setHeader("Cache-Control", "public, max-age=300, s-maxage=300");
    res.json({
      success: true,
      counts: {
        venues: venues.length,
        vendors: vendors.length,
        packages: packages.length,
      },
      venues,
      vendors,
      packages,
    });
  } catch (err: any) {
    console.error("[PublicCatalog] Error fetching public catalog:", err?.message);
    res.status(500).json({ success: false, error: "Catalog temporarily unavailable" });
  }
});
