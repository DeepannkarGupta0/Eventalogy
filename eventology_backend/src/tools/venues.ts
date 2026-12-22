import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { db } from "../config/firebase";

// ─── Venue Search ─────────────────────────────────────────────────────────────

export const searchVenuesTool = tool(
  async ({ city, minCapacity, maxCapacity, venueType }) => {
    try {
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
          // Location lookup is best-effort; direct venue.city fallback still applies below.
        }
      }

      let query: FirebaseFirestore.Query = db
        .collection("venues")
        .where("status", "==", "active")
        .where("verified", "==", true);
      if (venueType) query = query.where("venueTypeId", "==", venueType);

      const snapshot = await query.limit(200).get();
      const cityMatches = (resolvedCity: string) => {
        if (!wantedCity) return true;
        const rc = resolvedCity.toLowerCase();
        if (!rc) return false;
        return rc === wantedCity || rc.includes(wantedCity) || wantedCity.includes(rc);
      };

      const venues = snapshot.docs
        .map(doc => {
          const d = doc.data();
          const resolvedCity = locationCity.get(String(d.locationId ?? "")) || String(d.city ?? "");
          return {
            venueId: doc.id,
            name: d.name,
            locationId: d.locationId,
            city: resolvedCity,
            capacity: d.capacity,
            venueType: d.venueTypeId,
            basePrice: d.priceFrom,
            amenities: d.amenities || [],
            description: d.description,
          };
        })
        .filter(v =>
          (minCapacity == null || v.capacity >= minCapacity) &&
          (maxCapacity == null || v.capacity <= maxCapacity) &&
          (!wantedCity || matchedLocationIds.has(String(v.locationId)) || cityMatches(v.city))
        )
        .slice(0, 20);

      return JSON.stringify(
        venues.length > 0
          ? venues
          : { message: `No venues found matching criteria${wantedCity ? ` in ${city}` : ""}.` }
      );
    } catch (err: any) {
      return JSON.stringify({ error: `Venue search failed: ${err.message}` });
    }
  },
  {
    name: "search_venues",
    description: "Search for venues in Eventalogy by city, capacity range, and venue type. Returns a list of matching venues with capacity and pricing.",
    schema: z.object({
      city: z.string().optional().describe("City name to filter by"),
      minCapacity: z.number().optional().describe("Minimum guest capacity required"),
      maxCapacity: z.number().optional().describe("Maximum guest capacity needed"),
      venueType: z.string().optional().describe("Type of venue e.g. banquet hall, outdoor, hotel"),
    }),
  }
);

// ─── Venue Detail ─────────────────────────────────────────────────────────────

export const getVenueDetailsTool = tool(
  async ({ venueId }) => {
    try {
      const doc = await db.collection("venues").doc(venueId).get();
      if (!doc.exists) return JSON.stringify({ error: `Venue ${venueId} not found.` });
      return JSON.stringify({ venueId: doc.id, ...doc.data() });
    } catch (err: any) {
      return JSON.stringify({ error: `Failed to get venue: ${err.message}` });
    }
  },
  {
    name: "get_venue_details",
    description: "Retrieve full details for a specific venue by its Firestore ID.",
    schema: z.object({ venueId: z.string().describe("The Firestore document ID of the venue") }),
  }
);

// ─── Venue Pricing ────────────────────────────────────────────────────────────

export const getVenuePricingTool = tool(
  async ({ venueId }) => {
    try {
      const doc = await db.collection("venues").doc(venueId).get();
      if (!doc.exists) return JSON.stringify({ error: `Venue ${venueId} not found.` });
      const d = doc.data()!;
      return JSON.stringify({
        venueId,
        name: d.name,
        basePrice: d.basePrice ?? d.priceFrom ?? null,
        priceFrom: d.priceFrom ?? null,
        priceTo: d.priceTo ?? null,
        pricingModel: d.pricingModel ?? "per_event",
        notes: d.pricingNotes ?? null,
      });
    } catch (err: any) {
      return JSON.stringify({ error: `Failed to get venue pricing: ${err.message}` });
    }
  },
  {
    name: "get_venue_pricing",
    description: "Get pricing information for a specific venue.",
    schema: z.object({ venueId: z.string().describe("The Firestore venue ID") }),
  }
);
