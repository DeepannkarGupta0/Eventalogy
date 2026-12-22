"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  MapPin,
  Star,
  ShieldCheck,
  MessageCircle,
  Zap,
  Volume2,
  CheckCircle2,
  Users,
  Building2,
  PhoneCall,
} from "lucide-react";
import PlanWithAiModal from "@/components/PlanWithAiModal";
import { VENUES_CATALOG, VENDORS_CATALOG, type VenueItem, type VendorItem } from "@/data/catalog";
import { getPublicApiBase, mapApiVenue, mapApiVendor } from "@/lib/catalogApi";

export default function BrowseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [callbackOpen, setCallbackOpen] = useState(false);
  const [apiListing, setApiListing] = useState<
    { type: "venue"; item: VenueItem } | { type: "vendor"; item: VendorItem } | null
  >(null);
  const [lookupDone, setLookupDone] = useState(false);

  const staticVenue = VENUES_CATALOG.find((v) => v.id === id);
  const staticVendor = VENDORS_CATALOG.find((v) => v.id === id);

  useEffect(() => {
    if (staticVenue || staticVendor) {
      setLookupDone(true);
      return;
    }
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(
          `${getPublicApiBase()}/api/public/catalog/${encodeURIComponent(id)}`
        );
        if (res.ok) {
          const data = await res.json();
          if (!cancelled && data?.success) {
            if (data.type === "venue" && data.venue) {
              setApiListing({ type: "venue", item: mapApiVenue(data.venue) });
            } else if (data.type === "vendor" && data.vendor) {
              setApiListing({ type: "vendor", item: mapApiVendor(data.vendor) });
            }
          }
        }
      } catch {
        // Handled as not found below
      } finally {
        if (!cancelled) setLookupDone(true);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [id, staticVenue, staticVendor]);

  const venue = staticVenue ?? (apiListing?.type === "venue" ? apiListing.item : undefined);
  const vendor = staticVendor ?? (apiListing?.type === "vendor" ? apiListing.item : undefined);

  if (!venue && !vendor) {
    if (!lookupDone) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center text-sm text-slate-600 font-outfit">
          Loading listing…
        </div>
      );
    }
    notFound();
  }

  const title = venue ? venue.name : vendor!.name;
  const city = venue ? venue.fullCity : vendor!.city;
  const image = venue ? venue.image : vendor!.image;
  const rating = venue ? venue.rating : vendor!.rating;
  const backHref = venue ? "/browse?tab=venues" : "/browse?tab=vendors";

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#18181B] font-outfit">
      <PlanWithAiModal
        isOpen={callbackOpen}
        onClose={() => setCallbackOpen(false)}
        selectedItemName={title}
        selectedItemType={venue ? "venue" : "vendor"}
        selectedCity={city}
      />

      <div className="mx-auto max-w-6xl py-8 px-4 sm:px-6 lg:px-8 space-y-8">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#18181B] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to {venue ? "Venues" : "Vendors"}</span>
        </Link>

        {/* Hero Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div className="relative h-72 sm:h-96 rounded-3xl overflow-hidden border border-[#E8E2D5] shadow-sm">
              <img src={image} alt={title} className="h-full w-full object-cover" />
              <div className="absolute top-4 left-4 flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-[#18181B] shadow-sm">
                  {venue ? <Building2 className="h-3.5 w-3.5 text-[#B8860B]" /> : <Users className="h-3.5 w-3.5 text-[#B8860B]" />}
                  <span>{venue ? venue.spaceType : vendor!.category}</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white shadow-sm">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{venue ? "Verified Venue" : vendor!.tier}</span>
                </span>
              </div>
              <span className="absolute top-4 right-4 inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-amber-700 shadow-sm">
                <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                {rating}
              </span>
            </div>

            <div className="rounded-3xl border border-[#E8E2D5] bg-white p-6 sm:p-8 space-y-5">
              <div>
                <h1 className="text-2xl sm:text-3xl font-black text-[#18181B]">{title}</h1>
                <p className="mt-1.5 flex items-center gap-1.5 text-sm text-slate-600 font-medium">
                  <MapPin className="h-4 w-4 text-[#B8860B]" />
                  <span>{city}</span>
                </p>
              </div>

              {venue ? (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-2xl bg-[#FAF8F5] p-3.5">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Capacity</p>
                      <p className="text-sm font-extrabold text-[#18181B] mt-0.5">{venue.capacityLabel}</p>
                    </div>
                    <div className="rounded-2xl bg-[#FAF8F5] p-3.5">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Spaces</p>
                      <p className="text-sm font-extrabold text-[#18181B] mt-0.5">{venue.spacesCount} Event Areas</p>
                    </div>
                    <div className="rounded-2xl bg-[#FAF8F5] p-3.5">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Power Feed</p>
                      <p className="text-sm font-extrabold text-[#18181B] mt-0.5 flex items-center gap-1">
                        <Zap className="h-3.5 w-3.5 text-amber-600" />
                        <span>{venue.power}</span>
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#FAF8F5] p-3.5">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Sound Curfew</p>
                      <p className="text-sm font-extrabold text-[#18181B] mt-0.5 flex items-center gap-1">
                        <Volume2 className="h-3.5 w-3.5 text-slate-500" />
                        <span>{venue.curfew}</span>
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h2 className="text-sm font-bold text-[#18181B] uppercase tracking-wider">
                      Space Highlights &amp; Capabilities
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      {venue.tags.map((tag) => (
                        <span key={tag} className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-[#FAF8F5] p-4">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Crew &amp; Operations</p>
                      <p className="text-sm font-extrabold text-[#18181B] mt-0.5">{vendor!.crewCount}</p>
                    </div>
                    <div className="rounded-2xl bg-[#FAF8F5] p-4">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Verification</p>
                      <p className="text-sm font-extrabold text-emerald-700 mt-0.5">{vendor!.tier}</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h2 className="text-sm font-bold text-[#18181B] uppercase tracking-wider">
                      Equipment &amp; Service Manifest
                    </h2>
                    <p className="rounded-2xl bg-[#FAF8F5] p-4 text-sm text-slate-700 leading-relaxed">
                      {vendor!.manifest}
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Sticky Inquiry / Booking Card */}
          <div className="lg:col-span-5">
            <div className="sticky top-24 rounded-3xl border border-[#E8E2D5] bg-white p-6 sm:p-8 shadow-lg space-y-5">
              <div className="space-y-1 border-b border-slate-100 pb-4">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Indicative Pricing
                </p>
                <p className="text-2xl font-black text-[#B8860B]">
                  {venue ? venue.tariff : vendor!.pricing}
                </p>
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 pt-1">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Protected by Eventology Milestone Escrow</span>
                </p>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setCallbackOpen(true)}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#18181B] py-3.5 text-sm font-bold text-white hover:bg-slate-800 transition-colors"
                >
                  <PhoneCall className="h-4 w-4" />
                  <span>Plan with This {venue ? "Venue" : "Vendor"}</span>
                </button>

                <a
                  href={`https://wa.me/918000093812?text=${encodeURIComponent(`Hi Eventology! I'd like to check availability and pricing for ${title} (${city}).`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 py-3.5 text-sm font-bold text-emerald-700 hover:bg-emerald-100 transition-colors"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Chat on WhatsApp (8000093812)</span>
                </a>
              </div>

              <p className="text-[11px] text-slate-500 text-center">
                Zero spam &bull; Direct availability check &amp; itemized quote
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
