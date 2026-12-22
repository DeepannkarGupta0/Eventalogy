"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  MapPin,
  MessageCircle,
  PhoneCall,
  ShieldCheck,
  Star,
  Users,
} from "lucide-react";
import PlanWithAiModal from "@/components/PlanWithAiModal";
import type { VenueItem, VendorItem } from "@/data/catalog";
import { getPublicApiBase, mapApiVenue, mapApiVendor } from "@/lib/catalogApi";

export default function BrowseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [planOpen, setPlanOpen] = useState(false);
  const [listing, setListing] = useState<
    { type: "venue"; item: VenueItem } | { type: "vendor"; item: VendorItem } | null
  >(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setStatus("loading");
      try {
        const res = await fetch(
          `${getPublicApiBase()}/api/public/catalog/${encodeURIComponent(id)}`
        );
        if (cancelled) return;
        if (res.status === 404) {
          setListing(null);
          setStatus("ready");
          return;
        }
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) throw new Error("failed");
        if (data.type === "venue" && data.venue) {
          setListing({ type: "venue", item: mapApiVenue(data.venue) });
        } else if (data.type === "vendor" && data.vendor) {
          setListing({ type: "vendor", item: mapApiVendor(data.vendor) });
        } else {
          setListing(null);
        }
        setStatus("ready");
      } catch {
        if (!cancelled) setStatus("error");
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  if (status === "loading") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <p className="text-sm text-textSecondary">Loading listing...</p>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
        <h1 className="font-playfair text-2xl font-bold text-textPrimary">
          Couldn&apos;t load this listing
        </h1>
        <p className="mt-2 text-sm text-textSecondary">
          Check your connection and try again.
        </p>
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          className="mt-5 rounded-xl bg-textPrimary px-5 py-2.5 text-sm font-semibold text-white"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!listing) {
    notFound();
  }

  const isVenue = listing.type === "venue";
  const venue = isVenue ? (listing.item as VenueItem) : null;
  const vendor = !isVenue ? (listing.item as VendorItem) : null;

  const title = venue ? venue.name : vendor!.name;
  const city = venue ? venue.fullCity : vendor!.city;
  const image = venue ? venue.image : vendor!.image;
  const rating = venue ? venue.rating : vendor!.rating;
  const priceLabel = venue ? venue.tariff : vendor!.pricing;
  const verified = venue ? venue.verified : vendor!.tier.toLowerCase().startsWith("verified");
  const tags = venue ? venue.tags : [];
  const backHref = isVenue ? "/browse?tab=venues" : "/browse?tab=vendors";

  return (
    <div className="bg-background text-textPrimary">
      <PlanWithAiModal
        isOpen={planOpen}
        onClose={() => setPlanOpen(false)}
        selectedItemName={title}
        selectedItemType={isVenue ? "venue" : "vendor"}
        selectedCity={venue ? venue.city : vendor!.city}
      />

      <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-textSecondary transition-colors hover:text-textPrimary"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to {isVenue ? "venues" : "vendors"}</span>
        </Link>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="relative h-72 overflow-hidden rounded-2xl border border-borderLight bg-surfaceElevated sm:h-96">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image} alt={title} className="h-full w-full object-cover" />
              <div className="absolute left-4 top-4 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface/95 px-3 py-1 text-xs font-semibold text-textPrimary shadow-sm">
                  {isVenue ? (
                    <Building2 className="h-3.5 w-3.5 text-brand-goldDark" />
                  ) : (
                    <Users className="h-3.5 w-3.5 text-brand-goldDark" />
                  )}
                  <span>{venue ? venue.spaceType : vendor!.category}</span>
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold shadow-sm ${
                    verified
                      ? "bg-emerald-700 text-white"
                      : "bg-surface text-textPrimary"
                  }`}
                >
                  {verified && <CheckCircle2 className="h-3.5 w-3.5" />}
                  <span>
                    {verified
                      ? isVenue
                        ? "Verified venue"
                        : "Verified partner"
                      : isVenue
                        ? "Listed venue"
                        : "Listed partner"}
                  </span>
                </span>
              </div>
              {rating && (
                <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-surface/95 px-3 py-1 text-xs font-semibold text-amber-700 shadow-sm">
                  <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                  {rating}
                </span>
              )}
            </div>

            <div className="space-y-5 rounded-2xl border border-borderLight bg-surface p-6 sm:p-8">
              <div>
                <h1 className="font-playfair text-3xl font-bold text-textPrimary">{title}</h1>
                <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-textSecondary">
                  <MapPin className="h-4 w-4 text-brand-goldDark" />
                  <span>{city}</span>
                </p>
              </div>

              {venue ? (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-background p-4">
                      <p className="text-xs font-semibold text-textSecondary">Capacity</p>
                      <p className="mt-1 text-base font-bold text-textPrimary">
                        {venue.capacityLabel}
                      </p>
                    </div>
                    {venue.tariff && (
                      <div className="rounded-xl bg-background p-4">
                        <p className="text-xs font-semibold text-textSecondary">Indicative price</p>
                        <p className="mt-1 text-base font-bold text-textPrimary">
                          {venue.tariff}
                        </p>
                      </div>
                    )}
                  </div>

                  {tags.length > 0 && (
                    <div className="space-y-2">
                      <h2 className="text-sm font-semibold text-textPrimary">
                        Amenities &amp; highlights
                      </h2>
                      <div className="flex flex-wrap gap-2">
                        {tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-lg border border-borderLight bg-background px-3 py-1.5 text-xs font-medium text-textSecondary"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-background p-4">
                      <p className="text-xs font-semibold text-textSecondary">Category</p>
                      <p className="mt-1 text-base font-bold text-textPrimary">
                        {vendor!.category}
                      </p>
                    </div>
                    <div className="rounded-xl bg-background p-4">
                      <p className="text-xs font-semibold text-textSecondary">Verification</p>
                      <p className="mt-1 text-base font-bold text-textPrimary">{vendor!.tier}</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-textPrimary">Services</h2>
                    <p className="rounded-xl bg-background p-4 text-sm leading-relaxed text-textSecondary">
                      {vendor!.manifest}
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="space-y-5 rounded-2xl border border-borderLight bg-surface p-6 shadow-sm sm:p-8 lg:sticky lg:top-24">
              <div className="space-y-1.5 border-b border-borderLight pb-5">
                <p className="text-xs font-semibold text-textSecondary">Indicative pricing</p>
                <p className="text-2xl font-bold text-textPrimary">{priceLabel}</p>
                <p className="flex items-center gap-1.5 pt-1 text-xs text-textSecondary">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                  <span>Payment milestones are recorded on your booking.</span>
                </p>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setPlanOpen(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-textPrimary px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-goldDark"
                >
                  <PhoneCall className="h-4 w-4" />
                  <span>Plan with this {isVenue ? "venue" : "vendor"}</span>
                </button>

                <a
                  href={`https://wa.me/918000093812?text=${encodeURIComponent(`Hi Eventology! I'd like to check availability and pricing for ${title} (${city}).`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-borderLight bg-background px-5 py-3 text-sm font-semibold text-textPrimary transition-colors hover:border-brand-gold"
                >
                  <MessageCircle className="h-4 w-4 text-emerald-700" />
                  <span>Ask on WhatsApp</span>
                </a>
              </div>

              <p className="text-center text-xs leading-relaxed text-textSecondary">
                Availability and the final price are confirmed by the {isVenue ? "venue" : "partner"}{" "}
                in a written quote.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
