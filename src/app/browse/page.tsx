"use client";

import { Suspense, useState } from "react";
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
  Sparkles,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import CallbackModal from "@/components/CallbackModal";
import { VENUES_CATALOG, VENDORS_CATALOG } from "@/data/catalog";

const VENUE_TYPES = ["All", "Heritage Palace", "Convention Hall", "Resort", "Outdoor Lawn"] as const;
const VENDOR_CATEGORIES = ["All", "Audio", "Lighting", "Catering", "Power", "Decor", "Photography"] as const;

function BrowseContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "vendors" ? "vendors" : "venues";
  const initialQ = searchParams.get("q") ?? "";

  const [activeTab, setActiveTab] = useState<"venues" | "vendors">(initialTab);
  const [searchQuery, setSearchQuery] = useState(initialQ);
  const [selectedSpaceType, setSelectedSpaceType] = useState<string>("All");
  const [minCapacity, setMinCapacity] = useState<number>(0);
  const [selectedVendorCategory, setSelectedVendorCategory] = useState<string>("All");
  const [callbackOpen, setCallbackOpen] = useState(false);

  const filteredVenues = VENUES_CATALOG.filter((v) => {
    const matchesQ =
      !searchQuery.trim() ||
      v.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.fullCity.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesType = selectedSpaceType === "All" || v.spaceType === selectedSpaceType;
    const matchesCap = v.capacityPax >= minCapacity;
    return matchesQ && matchesType && matchesCap;
  });

  const filteredVendors = VENDORS_CATALOG.filter((v) => {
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
      <CallbackModal isOpen={callbackOpen} onClose={() => setCallbackOpen(false)} />

      {/* Header + 2-Pillar Switcher */}
      <section className="border-b border-[#E8E2D5] bg-white pt-10 pb-8 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF8E7] border border-[#FDE68A] px-3 py-1 text-[11px] font-bold text-[#B8860B] uppercase tracking-wider">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Curated Event Marketplace</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-[#18181B]">
                Browse Verified {activeTab === "venues" ? "Venues" : "Vendors"}
              </h1>
              <p className="text-sm text-slate-600 max-w-2xl">
                Cleanly organized into two dedicated pillars — Venues and Vendors — with verified capacities, technical specs, and transparent pricing.
              </p>
            </div>

            {/* 2-Category Switcher: Venues | Vendors */}
            <div className="inline-flex rounded-2xl border border-[#E8E2D5] bg-[#FAF8F5] p-1.5 self-start">
              <button
                type="button"
                onClick={() => setActiveTab("venues")}
                className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition-all ${
                  activeTab === "venues"
                    ? "bg-[#18181B] text-white shadow-sm"
                    : "text-slate-600 hover:text-[#18181B]"
                }`}
              >
                <Building2 className="h-4 w-4" />
                <span>Venues ({VENUES_CATALOG.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("vendors")}
                className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition-all ${
                  activeTab === "vendors"
                    ? "bg-[#18181B] text-white shadow-sm"
                    : "text-slate-600 hover:text-[#18181B]"
                }`}
              >
                <Users className="h-4 w-4" />
                <span>Vendors ({VENDORS_CATALOG.length})</span>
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
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  activeTab === "venues"
                    ? "Search by city, venue name, or space tag (e.g. Jaipur, Ballroom, Bengaluru)..."
                    : "Search by service, city, or gear (e.g. Audio, Catering, Lighting, Mumbai)..."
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
        {activeTab === "venues" ? (
          filteredVenues.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
              <p className="text-base font-bold text-[#18181B]">No venues match those filters</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedSpaceType("All");
                  setMinCapacity(0);
                }}
                className="rounded-xl bg-[#18181B] px-4 py-2 text-xs font-bold text-white"
              >
                Reset Venue Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredVenues.map((venue) => (
                <div
                  key={venue.id}
                  className="group rounded-3xl border border-[#E8E2D5] bg-white overflow-hidden shadow-sm hover:shadow-xl hover:border-[#D4AF37] transition-all flex flex-col justify-between"
                >
                  <div>
                    <Link href={`/browse/${venue.id}`} className="block relative h-52 overflow-hidden">
                      <img
                        src={venue.image}
                        alt={venue.name}
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute top-3 left-3 flex items-center gap-1.5">
                        <span className="rounded-full bg-white/95 backdrop-blur-sm px-2.5 py-1 text-[11px] font-bold text-[#18181B] shadow-sm">
                          {venue.spaceType}
                        </span>
                        <span className="rounded-full bg-[#18181B]/85 backdrop-blur-sm px-2.5 py-1 text-[11px] font-bold text-white">
                          {venue.spacesCount} Spaces
                        </span>
                      </div>
                      <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-amber-700 shadow-sm">
                        <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                        {venue.rating}
                      </span>
                    </Link>

                    <div className="p-5 space-y-3">
                      <div>
                        <Link href={`/browse/${venue.id}`} className="hover:text-[#B8860B] transition-colors">
                          <h2 className="text-lg font-extrabold text-[#18181B] leading-snug">
                            {venue.name}
                          </h2>
                        </Link>
                        <p className="mt-1 flex items-center gap-1 text-xs text-slate-500 font-medium">
                          <MapPin className="h-3.5 w-3.5 text-[#B8860B]" />
                          {venue.fullCity}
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
                          <span>{venue.power}</span>
                        </div>
                        <div className="flex items-center gap-1 text-slate-600 pt-1">
                          <Volume2 className="h-3 w-3 text-slate-500" />
                          <span className="truncate">{venue.curfew}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {venue.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-3 border-t border-slate-100 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCallbackOpen(true)}
                      className="flex-1 rounded-xl bg-[#18181B] py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
                    >
                      Get Free Quote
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
          )
        ) : filteredVendors.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
            <p className="text-base font-bold text-[#18181B]">No vendors match those filters</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSelectedVendorCategory("All");
              }}
              className="rounded-xl bg-[#18181B] px-4 py-2 text-xs font-bold text-white"
            >
              Reset Vendor Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredVendors.map((vendor) => (
              <div
                key={vendor.id}
                className="group rounded-3xl border border-[#E8E2D5] bg-white overflow-hidden shadow-sm hover:shadow-xl hover:border-[#D4AF37] transition-all flex flex-col justify-between"
              >
                <div>
                  <Link href={`/browse/${vendor.id}`} className="block relative h-48 overflow-hidden">
                    <img
                      src={vendor.image}
                      alt={vendor.name}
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
                        {vendor.city} &bull; {vendor.crewCount}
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
                    onClick={() => setCallbackOpen(true)}
                    className="flex-1 rounded-xl bg-[#18181B] py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
                  >
                    Get Free Quote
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
        )}

        {/* Bottom AI Planner CTA */}
        <div className="mt-14 rounded-3xl border border-[#E8E2D5] bg-white p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
          <div className="space-y-1.5">
            <h3 className="text-xl font-extrabold text-[#18181B]">
              Want our AI Planner to match Venues &amp; Vendors for your budget?
            </h3>
            <p className="text-sm text-slate-600">
              Try the instant demo chat on the home page — get a tailored shortlist in seconds.
            </p>
          </div>
          <Link
            href="/#demo-planner"
            className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-6 py-3 text-sm font-bold text-white hover:bg-slate-800 transition-colors shrink-0"
          >
            <span>Start Instant AI Plan</span>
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
