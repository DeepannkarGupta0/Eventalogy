"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  MapPin,
  MessageCircle,
  Search,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import type { VenueItem, VendorItem } from "@/data/catalog";
import { getPublicApiBase, mapApiVenue, mapApiVendor } from "@/lib/catalogApi";

const STEPS = [
  {
    icon: ClipboardList,
    title: "Tell us about your event",
    body: "Share the date, city, guest count and budget. Add the services you already know you need.",
  },
  {
    icon: Search,
    title: "Compare venues and quotes",
    body: "See matching venues and production partners side by side, with an itemised budget you can review.",
  },
  {
    icon: CalendarCheck,
    title: "Confirm and run the show",
    body: "Approve your plan, track payment milestones and keep the schedule in one place on the day.",
  },
];

export default function HomePage() {
  const router = useRouter();
  const [searchTab, setSearchTab] = useState<"venues" | "vendors">("venues");
  const [heroQuery, setHeroQuery] = useState("");

  const [venues, setVenues] = useState<VenueItem[]>([]);
  const [vendors, setVendors] = useState<VendorItem[]>([]);
  const [counts, setCounts] = useState({ venues: 0, vendors: 0 });
  const [listingsLoading, setListingsLoading] = useState(true);
  const [listingsError, setListingsError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(`${getPublicApiBase()}/api/public/catalog?tab=all&limit=6`);
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) throw new Error("catalog unavailable");
        if (cancelled) return;
        setVenues(Array.isArray(data.venues) ? data.venues.map(mapApiVenue).slice(0, 3) : []);
        setVendors(Array.isArray(data.vendors) ? data.vendors.map(mapApiVendor).slice(0, 3) : []);
        setCounts({
          venues: Number(data.counts?.venues || 0),
          vendors: Number(data.counts?.vendors || 0),
        });
      } catch {
        if (!cancelled) setListingsError(true);
      } finally {
        if (!cancelled) setListingsLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleHeroSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const q = heroQuery.trim();
    router.push(`/browse?tab=${searchTab}${q ? `&q=${encodeURIComponent(q)}` : ""}`);
  };

  return (
    <div className="bg-background text-textPrimary">
      {/* Hero */}
      <section className="border-b border-borderLight bg-surfaceWarm">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          <div className="space-y-7 lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-goldDark">
              Venues, vendors and event planning in one place
            </p>
            <h1 className="font-playfair text-4xl font-bold leading-[1.08] tracking-tight text-textPrimary sm:text-5xl lg:text-6xl">
              The chaos of planning an event,{" "}
              <span className="text-brand-goldDark">handled.</span>
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-textSecondary sm:text-lg">
              Find venues and production partners, build an itemised budget, and keep every decision in
              one workspace — from the first idea to the final cue.
            </p>

            <div className="max-w-2xl rounded-2xl border border-borderLight bg-surface p-2.5 shadow-sm">
              <div className="flex items-center gap-1 border-b border-borderLight px-1 pb-2">
                <button
                  type="button"
                  onClick={() => setSearchTab("venues")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                    searchTab === "venues"
                      ? "bg-textPrimary text-white"
                      : "text-textSecondary hover:bg-surfaceElevated"
                  }`}
                >
                  <Building2 className="h-4 w-4" />
                  <span>Venues</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSearchTab("vendors")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                    searchTab === "vendors"
                      ? "bg-textPrimary text-white"
                      : "text-textSecondary hover:bg-surfaceElevated"
                  }`}
                >
                  <Users className="h-4 w-4" />
                  <span>Vendors</span>
                </button>
              </div>
              <form onSubmit={handleHeroSearch} className="flex flex-col gap-2 pt-2 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-textMuted" />
                  <input
                    type="text"
                    value={heroQuery}
                    onChange={(event) => setHeroQuery(event.target.value)}
                    aria-label={searchTab === "venues" ? "Search venues" : "Search vendors"}
                    placeholder={
                      searchTab === "venues"
                        ? "Search by city or venue name"
                        : "Search by service or city"
                    }
                    className="w-full rounded-xl border border-borderLight bg-background py-2.5 pl-9 pr-3 text-sm text-textPrimary placeholder:text-textMuted focus:border-brand-gold focus:bg-surface focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-goldDark px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-textPrimary"
                >
                  <span>Browse {searchTab === "venues" ? "venues" : "vendors"}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/app"
                className="inline-flex items-center gap-2 rounded-xl bg-textPrimary px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-goldDark"
              >
                <span>Open the planning studio</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/browse"
                className="inline-flex items-center gap-2 rounded-xl border border-borderLight bg-surface px-5 py-3 text-sm font-semibold text-textPrimary transition-colors hover:border-brand-gold"
              >
                <span>Browse venues &amp; vendors</span>
              </Link>
            </div>
          </div>

          {/* Honest summary panel instead of animated chat demo */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-borderLight bg-surface p-6 shadow-sm sm:p-8">
              <p className="text-sm font-semibold text-brand-goldDark">What you get</p>
              <h2 className="mt-2 font-playfair text-2xl font-bold text-textPrimary">
                One plan you can actually review
              </h2>
              <ul className="mt-5 space-y-4">
                {[
                  {
                    icon: Building2,
                    title: "Real venue and vendor details",
                    body: "Capacity, pricing and services come from the listing — no placeholder numbers.",
                  },
                  {
                    icon: Wallet,
                    title: "An itemised budget",
                    body: "See estimated costs by category before you commit to anything.",
                  },
                  {
                    icon: ShieldCheck,
                    title: "Safety checks on layouts",
                    body: "Floorplans flag issues like narrow exits before the event is confirmed.",
                  },
                ].map((item) => (
                  <li key={item.title} className="flex gap-3">
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-goldLight text-brand-goldDark">
                      <item.icon className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-textPrimary">{item.title}</p>
                      <p className="mt-0.5 text-sm leading-relaxed text-textSecondary">{item.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-goldDark">
            How it works
          </p>
          <h2 className="font-playfair text-3xl font-bold tracking-tight text-textPrimary sm:text-4xl">
            From first brief to event day
          </h2>
        </div>
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <div
              key={step.title}
              className="rounded-2xl border border-borderLight bg-surface p-6"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surfaceElevated text-brand-goldDark">
                  <step.icon className="h-5 w-5" />
                </span>
                <span className="text-xs font-semibold text-textMuted">Step {index + 1}</span>
              </div>
              <h3 className="mt-5 text-lg font-bold text-textPrimary">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-textSecondary">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Live featured listings */}
      <section className="border-y border-borderLight bg-surface py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-goldDark">
                Listed on Eventalogy
              </p>
              <h2 className="font-playfair text-3xl font-bold tracking-tight text-textPrimary sm:text-4xl">
                Venues and partners you can plan with
              </h2>
              <p className="text-sm text-textSecondary">
                {counts.venues > 0 || counts.vendors > 0
                  ? `${counts.venues.toLocaleString("en-IN")} venues and ${counts.vendors.toLocaleString("en-IN")} production vendors listed.`
                  : "Live listings from the Eventalogy catalog."}
              </p>
            </div>
            <Link
              href="/browse"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-goldDark hover:text-textPrimary"
            >
              <span>View the full catalog</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {listingsLoading ? (
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="animate-pulse rounded-2xl border border-borderLight bg-background p-5"
                >
                  <div className="h-36 rounded-xl bg-surfaceElevated" />
                  <div className="mt-4 h-5 w-2/3 rounded bg-surfaceElevated" />
                  <div className="mt-2 h-4 w-1/2 rounded bg-surfaceElevated" />
                </div>
              ))}
            </div>
          ) : listingsError ? (
            <div className="mt-8 rounded-2xl border border-dashed border-borderLight bg-background p-8 text-center">
              <p className="text-base font-semibold text-textPrimary">
                Couldn&apos;t load listings right now
              </p>
              <p className="mt-1 text-sm text-textSecondary">
                Check your connection, or open the catalog to try again.
              </p>
              <Link
                href="/browse"
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-textPrimary px-5 py-2.5 text-sm font-semibold text-white"
              >
                <span>Open catalog</span>
              </Link>
            </div>
          ) : venues.length === 0 && vendors.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-dashed border-borderLight bg-background p-8 text-center">
              <p className="text-base font-semibold text-textPrimary">No listings published yet</p>
              <p className="mt-1 text-sm text-textSecondary">
                Start a plan in the studio and we&apos;ll match venues and partners as they join.
              </p>
              <Link
                href="/app"
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-textPrimary px-5 py-2.5 text-sm font-semibold text-white"
              >
                <span>Open the planning studio</span>
              </Link>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {venues.slice(0, 2).map((venue) => (
                <Link
                  key={venue.id}
                  href={`/browse/${venue.id}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-borderLight bg-background transition-colors hover:border-brand-gold"
                >
                  <div className="h-40 w-full overflow-hidden bg-surfaceElevated">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={venue.image}
                      alt={venue.name}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <span className="text-xs font-semibold uppercase tracking-wide text-brand-goldDark">
                      {venue.spaceType}
                    </span>
                    <h3 className="mt-1 text-lg font-bold text-textPrimary">{venue.name}</h3>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-textSecondary">
                      <MapPin className="h-3.5 w-3.5" />
                      {venue.fullCity}
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-borderLight pt-3 text-sm">
                      <span className="font-semibold text-textPrimary">{venue.capacityLabel}</span>
                      <span className="font-semibold text-brand-goldDark">{venue.tariff}</span>
                    </div>
                  </div>
                </Link>
              ))}
              {vendors.slice(0, 1).map((vendor) => (
                <Link
                  key={vendor.id}
                  href={`/browse/${vendor.id}`}
                  className="group flex flex-col rounded-2xl border border-borderLight bg-background p-5 transition-colors hover:border-brand-gold"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-surfaceElevated text-brand-goldDark">
                    <Users className="h-5 w-5" />
                  </span>
                  <span className="mt-4 text-xs font-semibold uppercase tracking-wide text-brand-goldDark">
                    {vendor.category}
                  </span>
                  <h3 className="mt-1 text-lg font-bold text-textPrimary">{vendor.name}</h3>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-textSecondary">
                    <MapPin className="h-3.5 w-3.5" />
                    {vendor.city}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-textSecondary">{vendor.manifest}</p>
                  <div className="mt-4 flex items-center justify-between border-t border-borderLight pt-3 text-sm">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      {vendor.tier}
                    </span>
                    <span className="font-semibold text-brand-goldDark">{vendor.pricing}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* What you can plan */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              title: "Weddings and celebrations",
              body: "Venues, catering, decor, photography and production for weddings, sangeets and receptions.",
              href: "/browse?tab=venues",
              cta: "Browse venues",
            },
            {
              title: "Corporate events",
              body: "Convention halls, stage and AV crews, and a clear budget for summits, launches and award nights.",
              href: "/browse?tab=vendors",
              cta: "Browse vendors",
            },
            {
              title: "Concerts and shows",
              body: "Rigging, power, staging and run-of-show planning with safety checks along the way.",
              href: "/app",
              cta: "Start a plan",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="flex flex-col justify-between rounded-2xl border border-borderLight bg-surface p-6"
            >
              <div>
                <h3 className="text-xl font-bold text-textPrimary">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-textSecondary">{item.body}</p>
              </div>
              <Link
                href={item.href}
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-goldDark hover:text-textPrimary"
              >
                <span>{item.cta}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Closing CTA */}
      <section className="border-t border-borderLight bg-surfaceWarm">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-14 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-playfair text-3xl font-bold tracking-tight text-textPrimary sm:text-4xl">
              Ready to plan your event?
            </h2>
            <p className="text-base text-textSecondary">
              Start with a short brief in the planning studio, or talk to us on WhatsApp if you prefer.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/app"
              className="inline-flex items-center gap-2 rounded-xl bg-textPrimary px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-goldDark"
            >
              <span>Open the planning studio</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="https://wa.me/918000093812?text=Hi%20Eventalogy!%20I%27d%20like%20help%20planning%20an%20event."
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-borderLight bg-surface px-6 py-3 text-sm font-semibold text-textPrimary transition-colors hover:border-brand-gold"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Chat on WhatsApp</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
