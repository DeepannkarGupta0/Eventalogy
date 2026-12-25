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
  Zap,
  Volume2,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import PlanWithAiModal from "@/components/PlanWithAiModal";
import ShortlistButton from "@/components/ShortlistButton";
import { mapApiVenue, mapApiVendor, getPublicApiBase } from "@/lib/catalogApi";
import type { VenueItem, VendorItem } from "@/data/catalog";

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
  const [sortBy, setSortBy] = useState<"recommended" | "capacity" | "name" | "rating">("recommended");
  const [planModal, setPlanModal] = useState<{ open: boolean; name: string; type: "venue" | "vendor"; city: string }>({
    open: false,
    name: "",
    type: "venue",
    city: "",
  });

  const [venues, setVenues] = useState<VenueItem[]>([]);
  const [vendors, setVendors] = useState<VendorItem[]>([]);
  const [totalCounts, setTotalCounts] = useState({ venues: 0, vendors: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const apiBase = getPublicApiBase();
    const qParam = searchQuery.trim() ? `&q=${encodeURIComponent(searchQuery.trim())}` : "";

    const load = async () => {
      if (page === 1) {
        setLoading(true);
        setLoadError(null);
      } else {
        setLoadingMore(true);
      }

      try {
        const res = await fetch(`${apiBase}/api/public/catalog?tab=${activeTab}&page=${page}&limit=12${qParam}`);
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) {
          throw new Error("Catalog request failed");
        }
        if (!cancelled) {
          if (data.counts) {
            setTotalCounts({
              venues: Number(data.counts.venues || 0),
              vendors: Number(data.counts.vendors || 0),
            });
          }
          if (activeTab === "venues") {
            const mapped = Array.isArray(data.venues) ? data.venues.map(mapApiVenue) : [];
            setVenues((prev) => (page === 1 ? mapped : [...prev, ...mapped]));
          }
          if (activeTab === "vendors") {
            const mapped = Array.isArray(data.vendors) ? data.vendors.map(mapApiVendor) : [];
            setVendors((prev) => (page === 1 ? mapped : [...prev, ...mapped]));
          }
        }
      } catch {
        if (!cancelled && page === 1) {
          setVenues([]);
          setVendors([]);
          setLoadError("We couldn't load the catalog right now. Check your connection and try again.");
        }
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
  }, [activeTab, page, searchQuery, reloadKey]);

  const handleTabChange = (tab: "venues" | "vendors") => {
    setActiveTab(tab);
    setPage(1);
    setSortBy("recommended");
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

  const sortedVenues = [...filteredVenues].sort((a, b) => {
    if (sortBy === "capacity") return b.capacityPax - a.capacityPax;
    if (sortBy === "name") return a.name.localeCompare(b.name);
    return 0;
  });

  const sortedVendors = [...filteredVendors].sort((a, b) => {
    if (sortBy === "name") return a.name.localeCompare(b.name);
    if (sortBy === "rating") return (Number(b.rating) || 0) - (Number(a.rating) || 0);
    return 0;
  });

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#18181B] font-outfit">
      <PlanWithAiModal
        isOpen={planModal.open}
        onClose={() => setPlanModal((p) => ({ ...p, open: false }))}
        selectedItemName={planModal.name}
        selectedItemType={planModal.type}
        selectedCity={planModal.city}
      />

      {/* Header + 2-Pillar Switcher */}
      <section className="relative overflow-hidden border-b border-ink/10 bg-background px-4 pb-10 pt-12 sm:px-6 lg:px-8">
        <div className="pointer-events-none absolute inset-0 tech-grid-light" />
        <div className="pointer-events-none absolute -left-24 top-0 h-64 w-64 rounded-full bg-[#D4AF37]/25 blur-[100px]" />
        <div className="pointer-events-none absolute right-0 top-8 h-72 w-72 rounded-full bg-[#C59B27]/20 blur-[110px]" />
        <div className="relative mx-auto max-w-7xl space-y-7">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-dark">
                Curated Event Marketplace
              </p>
              <h1 className="font-display text-4xl font-extrabold tracking-[-0.04em] text-textPrimary sm:text-5xl">
                Browse Verified {activeTab === "venues" ? "Venues" : "Vendors"}
              </h1>
              <p className="max-w-2xl text-sm text-textSecondary sm:text-base">
                {totalCounts.venues > 0 || totalCounts.vendors > 0
                  ? `${totalCounts.venues.toLocaleString("en-IN")} venues and ${totalCounts.vendors.toLocaleString("en-IN")} production vendors listed on Eventalogy.`
                  : "Browse listed venues and production vendors, or ask the planning assistant for a shortlist."}
              </p>
            </div>

            {/* 2-Category Switcher: Venues | Vendors */}
            <div className="inline-flex self-start rounded-full border border-ink/10 bg-white p-1.5 shadow-soft">
              <button
                type="button"
                onClick={() => handleTabChange("venues")}
                className={`flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition-all ${
                  activeTab === "venues"
                    ? "bg-ink text-white shadow-sm"
                    : "text-textSecondary hover:text-textPrimary"
                }`}
              >
                <Building2 className="h-4 w-4" />
                <span>
                  Venues{totalCounts.venues > 0 ? ` (${totalCounts.venues.toLocaleString("en-IN")})` : ""}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleTabChange("vendors")}
                className={`flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition-all ${
                  activeTab === "vendors"
                    ? "bg-ink text-white shadow-sm"
                    : "text-textSecondary hover:text-textPrimary"
                }`}
              >
                <Users className="h-4 w-4" />
                <span>
                  Vendors{totalCounts.vendors > 0 ? ` (${totalCounts.vendors.toLocaleString("en-IN")})` : ""}
                </span>
              </button>
            </div>
          </div>

          {/* Search & Category-Specific Filters */}
          <div className="flex flex-col items-stretch justify-between gap-3 rounded-[1.4rem] border border-ink/10 bg-white p-3 shadow-soft lg:flex-row lg:items-center">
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
                className="w-full rounded-xl border border-transparent bg-background py-2.5 pl-10 pr-4 text-sm text-textPrimary placeholder:text-textMuted focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>

            {activeTab === "venues" ? (
              <div className="flex flex-wrap items-center gap-2">
                {VENUE_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setSelectedSpaceType(type)}
                    className={`rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                      selectedSpaceType === type
                        ? "gradient-cta text-white shadow-sm"
                        : "border border-borderLight bg-white text-textSecondary hover:border-ink/25"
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
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as "recommended" | "capacity" | "name" | "rating")}
                  className="rounded-full border border-borderLight bg-white px-4 py-2 text-xs font-bold text-textPrimary focus:border-accent focus:outline-none"
                  aria-label="Sort venues"
                >
                  <option value="recommended">Sort: Recommended</option>
                  <option value="capacity">Capacity: high to low</option>
                  <option value="name">Name: A to Z</option>
                </select>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {VENDOR_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedVendorCategory(cat)}
                    className={`rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                      selectedVendorCategory === cat
                        ? "gradient-cta text-white shadow-sm"
                        : "border border-borderLight bg-white text-textSecondary hover:border-ink/25"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as "recommended" | "capacity" | "name" | "rating")}
                  className="rounded-full border border-borderLight bg-white px-4 py-2 text-xs font-bold text-textPrimary focus:border-accent focus:outline-none"
                  aria-label="Sort vendors"
                >
                  <option value="recommended">Sort: Recommended</option>
                  <option value="rating">Rating: high to low</option>
                  <option value="name">Name: A to Z</option>
                </select>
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
        ) : loadError ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
            <p className="text-base font-bold text-[#18181B]">Couldn&apos;t load the catalog</p>
            <p className="text-sm text-slate-600">{loadError}</p>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="rounded-xl bg-[#18181B] px-4 py-2 text-xs font-bold text-white"
            >
              Try again
            </button>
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
                {sortedVenues.map((venue, idx) => (
                  <div
                    key={venue.id}
                    className="card-lift group flex flex-col justify-between overflow-hidden rounded-[1.4rem] border border-ink/10 bg-white shadow-sm"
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
                        {venue.rating && (
                          <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-amber-700 shadow-sm">
                            <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                            {venue.rating}
                          </span>
                        )}
                      </Link>

                      <div className="p-5 space-y-3">
                        <div>
                          <Link href={`/browse/${venue.id}`} className="hover:text-[#B8860B] transition-colors">
                            <h2 title={venue.name} className="font-display text-lg font-bold tracking-tight text-textPrimary leading-snug line-clamp-1">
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
                          {venue.power && (
                            <div className="flex items-center gap-1 text-slate-600 pt-1">
                              <Zap className="h-3 w-3 text-amber-600" />
                              <span className="truncate">{venue.power}</span>
                            </div>
                          )}
                          {venue.curfew && (
                            <div className="flex items-center gap-1 text-slate-600 pt-1">
                              <Volume2 className="h-3 w-3 text-slate-500" />
                              <span className="truncate">{venue.curfew}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-3 border-t border-slate-100 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPlanModal({ open: true, name: venue.name, type: "venue", city: venue.city })}
                        className="gradient-cta flex-1 rounded-full py-2.5 text-xs font-bold text-white transition"
                      >
                        Plan with This Venue
                      </button>
                      <ShortlistButton
                        type="venue"
                        itemId={venue.id}
                        name={venue.name}
                        city={venue.city}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#E8E2D5] bg-[#FAF8F5] px-3.5 py-2.5 text-xs font-bold text-[#18181B] hover:border-[#B8860B] transition-colors"
                      />
                    </div>
                  </div>
                ))}
              </div>

              {venues.length >= page * 12 && (
                <div className="mt-10 text-center">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => setPage((p) => p + 1)}
                    className="rounded-xl border border-[#E8E2D5] bg-white px-6 py-3 text-xs font-bold text-[#18181B] hover:border-[#B8860B] transition-colors disabled:opacity-50"
                  >
                    {loadingMore
                      ? "Loading more venues..."
                      : `Load more venues (showing ${venues.length}${totalCounts.venues > 0 ? ` of ${totalCounts.venues.toLocaleString("en-IN")}` : ""})`}
                  </button>
                </div>
              )}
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
              {sortedVendors.map((vendor, idx) => (
                <div
                  key={vendor.id}
                  className="card-lift group flex flex-col justify-between overflow-hidden rounded-[1.4rem] border border-ink/10 bg-white shadow-sm"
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
                      {vendor.rating && (
                        <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-amber-700 shadow-sm">
                          <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                          {vendor.rating}
                        </span>
                      )}
                    </Link>

                    <div className="p-5 space-y-3">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#B8860B]">
                          {vendor.category}
                        </p>
                        <Link href={`/browse/${vendor.id}`} className="hover:text-[#B8860B] transition-colors">
                          <h2 className="font-display text-lg font-bold tracking-tight text-textPrimary leading-snug mt-0.5">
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
                    <ShortlistButton
                      type="vendor"
                      itemId={vendor.id}
                      name={vendor.name}
                      city={vendor.city}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#E8E2D5] bg-[#FAF8F5] px-3.5 py-2.5 text-xs font-bold text-[#18181B] hover:border-[#B8860B] transition-colors"
                    />
                  </div>
                </div>
              ))}
            </div>

            {vendors.length >= page * 12 && (
              <div className="mt-10 text-center">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-xl border border-[#E8E2D5] bg-white px-6 py-3 text-xs font-bold text-[#18181B] hover:border-[#B8860B] transition-colors disabled:opacity-50"
                >
                  {loadingMore
                    ? "Loading more vendors..."
                    : `Load more vendors (showing ${vendors.length}${totalCounts.vendors > 0 ? ` of ${totalCounts.vendors.toLocaleString("en-IN")}` : ""})`}
                </button>
              </div>
            )}
          </>
        )}

        {/* Bottom Concierge CTA */}
        <div className="relative mt-14 flex flex-col items-center justify-between gap-6 overflow-hidden rounded-[2rem] border border-ink/10 bg-gradient-to-br from-[#FFFDF9] via-background to-[#FBF3DE] p-8 shadow-soft md:flex-row">
          <div className="space-y-2">
            <h3 className="font-display text-xl font-extrabold tracking-tight text-textPrimary sm:text-2xl">
              Want our Event Concierge to match Venues &amp; Vendors for your budget?
            </h3>
            <p className="text-sm text-textSecondary">
              Start your brief on the home page or open the full studio web app.
            </p>
          </div>
          <Link
            href="/app"
            className="gradient-cta inline-flex shrink-0 items-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-white shadow-glow transition"
          >
            <span>Open the planning studio</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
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
