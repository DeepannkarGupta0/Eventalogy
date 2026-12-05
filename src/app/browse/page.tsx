"use client";

import { Suspense, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Building2,
  Users,
  Search,
  MapPin,
  ShieldCheck,
  Star,
  MessageCircle,
  Zap,
  Volume2,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PlanWithAiModal from "@/components/PlanWithAiModal";
import { VENUES_CATALOG, VENDORS_CATALOG, type VenueItem, type VendorItem } from "@/data/catalog";

const VENUE_TYPES = ["All", "Heritage Palace", "Convention Hall", "Resort", "Outdoor Lawn"] as const;
const VENDOR_CATEGORIES = ["All", "Audio", "Lighting", "Catering", "Power", "Decor", "Photography"] as const;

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

function mapApiVenue(v: any, idx: number): VenueItem {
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
    tags: Array.isArray(v.amenities) && v.amenities.length > 0 ? v.amenities.slice(0, 3) : [String(v.spaceType || "Event Space")],
  };
}

function mapApiVendor(v: any, idx: number): VendorItem {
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

function BrowseContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "vendors" ? "vendors" : "venues";
  const initialQ = searchParams.get("q") ?? "";

  const [activeTab, setActiveTab] = useState<"venues" | "vendors">(initialTab);

  useEffect(() => {
    const paramTab = searchParams.get("tab") === "vendors" ? "vendors" : "venues";
    setActiveTab(paramTab);
  }, [searchParams]);
  const [searchQuery, setSearchQuery] = useState(initialQ);
  const [selectedSpaceType, setSelectedSpaceType] = useState<string>("All");
  const [minCapacity, setMinCapacity] = useState<number>(0);
  const [selectedVendorCategory, setSelectedVendorCategory] = useState<string>("All");
  const [planModal, setPlanModal] = useState<{ open: boolean; name: string; type: "venue" | "vendor"; city: string }>({
    open: false,
    name: "",
    type: "venue",
    city: "",
  });

  const [venues, setVenues] = useState<VenueItem[]>(VENUES_CATALOG);
  const [vendors, setVendors] = useState<VendorItem[]>(VENDORS_CATALOG);
  const [totalCounts, setTotalCounts] = useState({ venues: 5600, vendors: 3248 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const apiBase = process.env.NEXT_PUBLIC_API_URL || "https://eventology-backend-kffn.onrender.com";
    const qParam = searchQuery.trim() ? `&q=${encodeURIComponent(searchQuery.trim())}` : "";

    const load = async () => {
      if (page === 1) setLoading(true);
      else setLoadingMore(true);

      try {
        const res = await fetch(`${apiBase}/api/public/catalog?tab=${activeTab}&page=${page}&limit=12${qParam}`);
        if (res.ok) {
          const data = await res.json();
          if (!cancelled && data?.success) {
            if (data.counts) {
              setTotalCounts({
                venues: Number(data.counts.venues || 5600),
                vendors: Number(data.counts.vendors || 3248),
              });
            }
            if (activeTab === "venues" && Array.isArray(data.venues) && data.venues.length > 0) {
              const mapped = data.venues.map(mapApiVenue);
              setVenues((prev) => (page === 1 ? mapped : [...prev, ...mapped]));
            }
            if (activeTab === "vendors" && Array.isArray(data.vendors) && data.vendors.length > 0) {
              const mapped = data.vendors.map(mapApiVendor);
              setVendors((prev) => (page === 1 ? mapped : [...prev, ...mapped]));
            }
          }
        }
      } catch {
      } finally {
        if (!cancelled) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    };

    const timer = setTimeout(load, searchQuery ? 250 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeTab, page, searchQuery]);

  const handleTabChange = (tab: "venues" | "vendors") => {
    setActiveTab(tab);
    setPage(1);
  };

  const filteredVenues = venues.filter((v) => {
    const matchesQ =
      !searchQuery.trim() ||
      v.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.fullCity.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesType = selectedSpaceType === "All" || v.spaceType === selectedSpaceType;
    const matchesCap = v.capacityPax >= minCapacity;
    return matchesQ && matchesType && matchesCap;
  });

  const filteredVendors = vendors.filter((v) => {
    const matchesQ =
      !searchQuery.trim() ||
      v.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.manifest.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCat = selectedVendorCategory === "All" || v.categoryKey === selectedVendorCategory;
    return matchesQ && matchesCat;
  });

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#18181B] font-outfit">
      <Navbar />
      <PlanWithAiModal
        isOpen={planModal.open}
        onClose={() => setPlanModal((p) => ({ ...p, open: false }))}
        selectedItemName={planModal.name}
        selectedItemType={planModal.type}
        selectedCity={planModal.city}
      />

      {/* Header + 2-Pillar Switcher */}
      <section className="border-b border-[#E8E2D5] bg-white pt-10 pb-8 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="text-[11px] font-bold text-[#B8860B] uppercase tracking-widest">
                Curated Event Marketplace
              </p>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-[#18181B]">
                Browse Verified {activeTab === "venues" ? "Venues" : "Vendors"}
              </h1>
              <p className="text-sm text-slate-600 max-w-2xl">
                {totalCounts.venues.toLocaleString("en-IN")} venues &amp; {totalCounts.vendors.toLocaleString("en-IN")} production vendors organized cleanly into two dedicated pillars.
              </p>
            </div>

            {/* 2-Category Switcher: Venues | Vendors */}
            <div className="inline-flex rounded-2xl border border-[#E8E2D5] bg-[#FAF8F5] p-1.5 self-start">
              <button
                type="button"
                onClick={() => handleTabChange("venues")}
                className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition-all ${
                  activeTab === "venues"
                    ? "bg-[#18181B] text-white shadow-sm"
                    : "text-slate-600 hover:text-[#18181B]"
                }`}
              >
                <Building2 className="h-4 w-4" />
                <span>Venues ({totalCounts.venues.toLocaleString("en-IN")})</span>
              </button>
              <button
                type="button"
                onClick={() => handleTabChange("vendors")}
                className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition-all ${
                  activeTab === "vendors"
                    ? "bg-[#18181B] text-white shadow-sm"
                    : "text-slate-600 hover:text-[#18181B]"
                }`}
              >
                <Users className="h-4 w-4" />
                <span>Vendors ({totalCounts.vendors.toLocaleString("en-IN")})</span>
              </button>
            </div>
          </div>

          {/* Search & Category-Specific Filters */}
          <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between rounded-2xl border border-slate-200 bg-[#FCFCFD] p-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={
                  activeTab === "venues"
                    ? "Search city, venue, or type..."
                    : "Search service, city, or gear..."
                }
                className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm text-[#18181B] placeholder:text-slate-400 focus:border-[#B8860B] focus:outline-none"
              />
            </div>

            {activeTab === "venues" ? (
              <div className="flex flex-wrap items-center gap-2">
                {VENUE_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setSelectedSpaceType(type)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                      selectedSpaceType === type
                        ? "bg-[#B8860B] text-white"
                        : "bg-white border border-slate-200 text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {type}
                  </button>
                ))}
                <select
                  value={minCapacity}
                  onChange={(e) => setMinCapacity(Number(e.target.value))}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none"
                  aria-label="Minimum guest capacity"
                >
                  <option value={0}>Any Capacity</option>
                  <option value={500}>500+ Guests</option>
                  <option value={1000}>1,000+ Guests</option>
                  <option value={2000}>2,000+ Guests</option>
                </select>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {VENDOR_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedVendorCategory(cat)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                      selectedVendorCategory === cat
                        ? "bg-[#B8860B] text-white"
                        : "bg-white border border-slate-200 text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Listings Grid */}
      <section className="mx-auto max-w-7xl py-10 px-4 sm:px-6 lg:px-8">
        {loading && page === 1 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="rounded-3xl border border-[#E8E2D5] bg-white overflow-hidden animate-pulse">
                <div className="h-52 bg-slate-200/70" />
                <div className="p-5 space-y-3">
                  <div className="h-5 w-3/4 rounded bg-slate-200/70" />
                  <div className="h-3.5 w-1/2 rounded bg-slate-200/60" />
                  <div className="h-20 rounded-2xl bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : activeTab === "venues" ? (
          filteredVenues.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
              <p className="text-base font-bold text-[#18181B]">No venues match those filters</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedSpaceType("All");
                  setMinCapacity(0);
                  setPage(1);
                }}
                className="rounded-xl bg-[#18181B] px-4 py-2 text-xs font-bold text-white"
              >
                Reset Venue Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredVenues.map((venue, idx) => (
                  <div
                    key={venue.id}
                    className="group rounded-3xl border border-[#E8E2D5] bg-white overflow-hidden shadow-sm hover:shadow-xl hover:border-[#D4AF37] transition-all flex flex-col justify-between"
                  >
                    <div>
                      <Link href={`/browse/${venue.id}`} className="block relative h-52 overflow-hidden bg-slate-100">
                        <img
                          src={venue.image}
                          alt={venue.name}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = FALLBACK_VENUE_IMAGES[idx % FALLBACK_VENUE_IMAGES.length];
                          }}
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <span className="absolute top-3 left-3 rounded-full bg-white/95 backdrop-blur-sm px-2.5 py-1 text-[11px] font-bold text-[#18181B] shadow-sm">
                          {venue.spaceType}
                        </span>
                        <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-amber-700 shadow-sm">
                          <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                          {venue.rating}
                        </span>
                      </Link>

                      <div className="p-5 space-y-3">
                        <div>
                          <Link href={`/browse/${venue.id}`} className="hover:text-[#B8860B] transition-colors">
                            <h2 title={venue.name} className="text-lg font-extrabold text-[#18181B] leading-snug line-clamp-1">
                              {venue.name}
                            </h2>
                          </Link>
                          <p className="mt-1 flex items-center gap-1 text-xs text-slate-500 font-medium line-clamp-1">
                            <MapPin className="h-3.5 w-3.5 text-[#B8860B] shrink-0" />
                            <span className="truncate">{venue.fullCity}</span>
                          </p>
                        </div>

                        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#FAF8F5] p-3 text-xs">
                          <div>
                            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">Capacity</span>
                            <span className="font-bold text-[#18181B]">{venue.capacityLabel}</span>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">Tariff</span>
                            <span className="font-bold text-[#B8860B]">{venue.tariff}</span>
                          </div>
                          <div className="flex items-center gap-1 text-slate-600 pt-1">
                            <Zap className="h-3 w-3 text-amber-600" />
                            <span className="truncate">{venue.power}</span>
                          </div>
                          <div className="flex items-center gap-1 text-slate-600 pt-1">
                            <Volume2 className="h-3 w-3 text-slate-500" />
                            <span className="truncate">{venue.curfew}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-3 border-t border-slate-100 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPlanModal({ open: true, name: venue.name, type: "venue", city: venue.city })}
                        className="flex-1 rounded-xl bg-[#18181B] py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
                      >
                        Plan with This Venue
                      </button>
                      <a
                        href={`https://wa.me/918000093812?text=${encodeURIComponent(`Hi Eventalogy! I'm interested in booking ${venue.name} (${venue.city}).`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition-colors"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>WhatsApp</span>
                      </a>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-10 text-center">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-xl border border-[#E8E2D5] bg-white px-6 py-3 text-xs font-bold text-[#18181B] hover:border-[#B8860B] transition-colors disabled:opacity-50"
                >
                  {loadingMore ? "Loading more venues..." : `Load More Venues (Showing ${filteredVenues.length} of ${totalCounts.venues.toLocaleString("en-IN")})`}
                </button>
              </div>
            </>
          )
        ) : filteredVendors.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
            <p className="text-base font-bold text-[#18181B]">No vendors match those filters</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSelectedVendorCategory("All");
                setPage(1);
              }}
              className="rounded-xl bg-[#18181B] px-4 py-2 text-xs font-bold text-white"
            >
              Reset Vendor Filters
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredVendors.map((vendor, idx) => (
                <div
                  key={vendor.id}
                  className="group rounded-3xl border border-[#E8E2D5] bg-white overflow-hidden shadow-sm hover:shadow-xl hover:border-[#D4AF37] transition-all flex flex-col justify-between"
                >
                  <div>
                    <Link href={`/browse/${vendor.id}`} className="block relative h-48 overflow-hidden bg-slate-100">
                      <img
                        src={vendor.image}
                        alt={vendor.name}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = FALLBACK_VENDOR_IMAGES[idx % FALLBACK_VENDOR_IMAGES.length];
                        }}
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white shadow-sm">
                        <CheckCircle2 className="h-3 w-3" />
                        {vendor.tier}
                      </span>
                      <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-amber-700 shadow-sm">
                        <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                        {vendor.rating}
                      </span>
                    </Link>

                    <div className="p-5 space-y-3">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#B8860B]">
                          {vendor.category}
                        </p>
                        <Link href={`/browse/${vendor.id}`} className="hover:text-[#B8860B] transition-colors">
                          <h2 className="text-lg font-extrabold text-[#18181B] leading-snug mt-0.5">
                            {vendor.name}
                          </h2>
                        </Link>
                        <p className="mt-1 flex items-center gap-1 text-xs text-slate-500 font-medium">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {vendor.city}
                        </p>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed rounded-2xl bg-[#FAF8F5] p-3">
                        {vendor.manifest}
                      </p>

                      <div className="flex items-center justify-between text-xs pt-1">
                        <span className="font-bold text-[#18181B]">{vendor.pricing}</span>
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Escrow Eligible
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-3 border-t border-slate-100 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPlanModal({ open: true, name: vendor.name, type: "vendor", city: vendor.city })}
                      className="flex-1 rounded-xl bg-[#18181B] py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
                    >
                      Plan with This Vendor
                    </button>
                    <a
                      href={`https://wa.me/918000093812?text=${encodeURIComponent(`Hi Eventalogy! I'd like a quote from ${vendor.name} (${vendor.category}).`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition-colors"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-10 text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-xl border border-[#E8E2D5] bg-white px-6 py-3 text-xs font-bold text-[#18181B] hover:border-[#B8860B] transition-colors disabled:opacity-50"
              >
                {loadingMore ? "Loading more vendors..." : `Load More Vendors (Showing ${filteredVendors.length} of ${totalCounts.vendors.toLocaleString("en-IN")})`}
              </button>
            </div>
          </>
        )}

        {/* Bottom Concierge CTA */}
        <div className="mt-14 rounded-3xl border border-[#E8E2D5] bg-white p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
          <div className="space-y-1.5">
            <h3 className="text-xl font-extrabold text-[#18181B]">
              Want our Event Concierge to match Venues &amp; Vendors for your budget?
            </h3>
            <p className="text-sm text-slate-600">
              Start your brief on the home page or open the full studio web app.
            </p>
          </div>
          <Link
            href="/#demo-planner"
            className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-6 py-3 text-sm font-bold text-white hover:bg-slate-800 transition-colors shrink-0"
          >
            <span>Start Event Brief</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <Footer />
    </div>
  );
}

export default function BrowsePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF8F5]" />}>
      <BrowseContent />
    </Suspense>
  );
}
