import type { VenueItem, VendorItem } from "@/data/catalog";

const FALLBACK_VENUE_IMAGES = [
  "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=800&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=800&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1511578314322-379afb476865?q=80&w=800&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1540575467063-178a50c2df87?q=80&w=800&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=800&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1505373877841-8d25f7d46678?q=80&w=800&auto=format&fit=crop",
];

const FALLBACK_VENDOR_IMAGES = [
  "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?q=80&w=800&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?q=80&w=800&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1555244162-803834f70033?q=80&w=800&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1581092160607-ee22621dd758?q=80&w=800&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1519225421980-715cb0215aed?q=80&w=800&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?q=80&w=800&auto=format&fit=crop",
];

export function mapApiVenue(v: any, idx = 0): VenueItem {
  const cap = Number(v.capacityPax || v.capacity || 300);
  const priceFrom = typeof v.priceFrom === "number" ? v.priceFrom : null;
  return {
    id: String(v.id || `db-v-${idx}`),
    name: String(v.name || "Verified Venue"),
    city: String(v.city || "India").split(",")[0].trim(),
    fullCity: String(v.city || "India"),
    spaceType: (["Heritage Palace", "Convention Hall", "Resort", "Outdoor Lawn"].includes(v.spaceType)
      ? v.spaceType
      : "Convention Hall") as VenueItem["spaceType"],
    capacityPax: cap,
    capacityLabel: `${cap.toLocaleString("en-IN")} Guests`,
    tariff: priceFrom ? `From ₹${priceFrom.toLocaleString("en-IN")}` : "Request Quote",
    verified: Boolean(v.verified ?? true),
    spacesCount: 3,
    power: "Verified 3-Phase Feed",
    curfew: "Standard Municipal",
    rating: "4.90",
    image: v.image || FALLBACK_VENUE_IMAGES[idx % FALLBACK_VENUE_IMAGES.length],
    tags:
      Array.isArray(v.amenities) && v.amenities.length > 0
        ? v.amenities.slice(0, 3)
        : [String(v.spaceType || "Event Space")],
  };
}

export function mapApiVendor(v: any, idx = 0): VendorItem {
  const cat = String(v.category || "Event Production");
  const lower = cat.toLowerCase();
  let key: VendorItem["categoryKey"] = "Decor";
  if (lower.includes("audio") || lower.includes("sound") || lower.includes("dj")) key = "Audio";
  else if (lower.includes("light") || lower.includes("truss")) key = "Lighting";
  else if (lower.includes("cater") || lower.includes("food")) key = "Catering";
  else if (lower.includes("power") || lower.includes("dg")) key = "Power";
  else if (lower.includes("photo") || lower.includes("video") || lower.includes("film")) key = "Photography";

  return {
    id: String(v.id || `db-vnd-${idx}`),
    name: String(v.name || "Verified Partner"),
    city: String(v.city || "Pan-India"),
    category: cat,
    categoryKey: key,
    tier: v.verified ? "KYC VERIFIED" : "LISTED PARTNER",
    rating: String(v.rating || "4.9"),
    pricing: v.priceRange ? String(v.priceRange) : "Custom Quote",
    manifest: `${cat} • ${v.pricingModel && String(v.pricingModel).toLowerCase() !== "quote" ? v.pricingModel : "Custom Quote"} • Verified Partner`,
    crewCount: "Verified Production Team",
    image: v.image || FALLBACK_VENDOR_IMAGES[idx % FALLBACK_VENDOR_IMAGES.length],
  };
}

export function getPublicApiBase(): string {
  return process.env.NEXT_PUBLIC_API_URL || "https://eventology-backend-kffn.onrender.com";
}
