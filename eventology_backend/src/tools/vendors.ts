import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { db } from "../config/firebase";

// ─── Vendor Search by Service Category ───────────────────────────────────────

export const searchVendorsByServiceTool = tool(
  async ({ serviceCategory, city }) => {
    try {
      // Resolve matching categories (without .limit(1) so duplicate names don't hide canonical cat_*)
      const catSnap = await db.collection("categories")
        .where("active", "==", true)
        .get();

      const lower = serviceCategory.toLowerCase();
      const matchingCatIds = catSnap.docs
        .filter((d) => {
          const name = String(d.data().name || "").toLowerCase();
          return name === lower || name.includes(lower) || d.id.toLowerCase().includes(lower);
        })
        .map((d) => d.id)
        .slice(0, 10);

      const wantedCity = typeof city === "string" ? city.trim().toLowerCase() : "";
      const locationCity = new Map<string, string>();
      const matchedLocationIds = new Set<string>();
      if (wantedCity) {
        try {
          const locSnap = await db.collection("locations").where("active", "==", true).get();
          for (const locDoc of locSnap.docs) {
            const ld = locDoc.data() || {};
            const c = String(ld.city ?? "").trim();
            if (c) {
              locationCity.set(locDoc.id, c);
              const lc = c.toLowerCase();
              if (lc === wantedCity || lc.includes(wantedCity) || wantedCity.includes(lc)) {
                matchedLocationIds.add(locDoc.id);
              }
            }
          }
        } catch (_) {
          // Location lookup is best-effort; direct vendor.city fallback still applies below.
        }
      }

      let query: FirebaseFirestore.Query = db.collection("vendors").where("status", "==", "active");
      if (matchingCatIds.length === 1) {
        query = query.where("categoryIds", "array-contains", matchingCatIds[0]);
      } else if (matchingCatIds.length > 1) {
        query = query.where("categoryIds", "array-contains-any", matchingCatIds);
      }

      const snapshot = await query.limit(100).get();
      const cityMatches = (resolvedCity: string) => {
        if (!wantedCity) return true;
        const rc = resolvedCity.toLowerCase();
        if (!rc) return false;
        return rc === wantedCity || rc.includes(wantedCity) || wantedCity.includes(rc);
      };

      const vendors = snapshot.docs
        .map(doc => {
          const d = doc.data();
          const resolvedCity = locationCity.get(String(d.locationId ?? "")) || String(d.city ?? "");
          return {
            vendorId: doc.id,
            name: d.businessName,
            serviceCategory,
            categoryIds: d.categoryIds,
            locationId: d.locationId,
            city: resolvedCity,
            rating: d.rating,
            pricingModel: d.pricingModel,
            description: d.description,
            portfolioImages: d.portfolioImages ?? [],
          };
        })
        .filter(v =>
          !wantedCity || matchedLocationIds.has(String(v.locationId)) || cityMatches(v.city)
        )
        .slice(0, 25);

      return JSON.stringify(vendors.length > 0 ? vendors : { message: `No vendors found for ${serviceCategory} in ${city ?? "any city"}.` });
    } catch (err: any) {
      return JSON.stringify({ error: `Vendor search failed: ${err.message}` });
    }
  },
  {
    name: "search_vendors_by_service",
    description: "Search vendors in Eventalogy by service category (e.g., Catering, Photography, Decoration) and optionally filter by city.",
    schema: z.object({
      serviceCategory: z.string().describe("The service category name e.g. Catering, Photography, DJ, Decoration"),
      city: z.string().optional().describe("City to filter vendors by"),
    }),
  }
);

// ─── Vendor Detail ────────────────────────────────────────────────────────────

export const getVendorDetailsTool = tool(
  async ({ vendorId }) => {
    try {
      const doc = await db.collection("vendors").doc(vendorId).get();
      if (!doc.exists) return JSON.stringify({ error: `Vendor ${vendorId} not found.` });
      return JSON.stringify({ vendorId: doc.id, ...doc.data() });
    } catch (err: any) {
      return JSON.stringify({ error: `Failed to get vendor: ${err.message}` });
    }
  },
  {
    name: "get_vendor_details",
    description: "Retrieve full details for a specific vendor by their Firestore ID.",
    schema: z.object({ vendorId: z.string().describe("The Firestore document ID of the vendor") }),
  }
);

// ─── Vendor Pricing ───────────────────────────────────────────────────────────

export const getVendorPricingTool = tool(
  async ({ vendorId }) => {
    try {
      const doc = await db.collection("vendors").doc(vendorId).get();
      if (!doc.exists) return JSON.stringify({ error: `Vendor ${vendorId} not found.` });
      const d = doc.data()!;
      return JSON.stringify({
        vendorId,
        name: d.businessName || d.name,
        priceRange: d.priceRange ?? null,
        basePrice: d.basePrice ?? (typeof d.baseDayRatePaise === "number" ? d.baseDayRatePaise / 100 : null),
        pricingModel: d.pricingModel ?? "quote",
        notes: d.pricingNotes ?? null,
      });
    } catch (err: any) {
      return JSON.stringify({ error: `Failed to get vendor pricing: ${err.message}` });
    }
  },
  {
    name: "get_vendor_pricing",
    description: "Get pricing information for a specific vendor.",
    schema: z.object({ vendorId: z.string().describe("The Firestore vendor ID") }),
  }
);
