"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Bot,
  Briefcase,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  GraduationCap,
  Landmark,
  Layers,
  LockKeyhole,
  MapPin,
  MessageCircle,
  Mic2,
  PartyPopper,
  ReceiptText,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import type { VenueItem, VendorItem } from "@/data/catalog";
import { getPublicApiBase, mapApiVenue, mapApiVendor } from "@/lib/catalogApi";
import QuickBriefBuilder from "@/components/QuickBriefBuilder";

const PILLARS = [
  {
    icon: Bot,
    title: "Event Planner & 5-Step Flow",
    body: "A guided planner turns date, city, guests and budget into a tailored itinerary, budget split and vendor matches.",
  },
  {
    icon: BadgeCheck,
    title: "Verified Marketplace",
    body: "KYC/GST-vetted venues and partners across 20+ categories with transparent pricing and rate protection.",
  },
  {
    icon: UserCheck,
    title: "Dedicated Coordinator",
    body: "A trained on-ground coordinator runs arrivals, checklists, technical riders and D-day execution.",
  },
  {
    icon: Landmark,
    title: "IP & Corporate Production",
    body: "Full-stack execution for institutional clients, corporate conclaves, sports leagues and government summits.",
  },
];

const STEPS = [
  { n: "01", title: "Share your brief", body: "Date, city, guest count, budget and the services you already know you need." },
  { n: "02", title: "Eventalogy builds the plan", body: "Get a tailored itinerary, budget split and shortlist of matching venues and partners." },
  { n: "03", title: "Compare real quotes", body: "Review itemised quotes from verified venues and production teams side by side." },
  { n: "04", title: "Lock milestones in escrow", body: "Approve the plan and release payments against clear 25/50/25 milestones." },
  { n: "05", title: "Run the show", body: "Track the schedule, coordinator checklist and payments in one live workspace." },
];

const PARTNER_LOGOS = [
  { name: "NIT Raipur", src: "/partners/nitrr.jpg" },
  { name: "Startup India", src: "/partners/startup-india.png" },
  { name: "DST-NIDHI", src: "/partners/dst-nidhi.jpg" },
  { name: "Google", src: "/partners/google.png" },
  { name: "AIIMS", src: "/partners/aiims.jpg" },
  { name: "Odoo", src: "/partners/odoo.png" },
  { name: "CCPL", src: "/partners/ccpl.png" },
  { name: "CSCS", src: "/partners/cscs.jpg" },
  { name: "MOIET", src: "/partners/moiet.png" },
  { name: "PMG Mumbai", src: "/partners/pmg-mumbai.jpg" },
  { name: "SportsMint", src: "/partners/sportsmint.jpg" },
  { name: "GGreenTech", src: "/partners/ggreentech.jpg" },
  { name: "CleanTech", src: "/partners/cleantech.png" },
  { name: "Master League", src: "/partners/master-league.jpg" },
  { name: "Legend90", src: "/partners/legend90.jpg" },
  { name: "DST India", src: "/partners/dst-india.jpg" },
  { name: "Khelo India", src: "/partners/khelo-india.png" },
  { name: "Startup Chhattisgarh", src: "/partners/startup-chhattisgarh.jpg" },
  { name: "AI Impact Summit", src: "/partners/ai-impact-summit.jpg" },
  { name: "SIS Entertainment", src: "/partners/sis-entertainment.jpg" },
  { name: "TrendyAI", src: "/partners/trendyai.png" },
];

const PAST_EVENTS = [
  {
    title: "Chhattisgarh Cricket Premier League (CCPL) & CSCS",
    detail: "Operations, gating and infrastructure management across large-scale cricket league matchdays.",
    tags: ["Sports league", "Gating", "Infrastructure"],
    icon: Trophy,
    image: "/past-work/ccpl-cscs.jpg",
  },
  {
    title: "Raipur Comedy Festival",
    detail: "Central India's biggest comedy festival — on-ground operations and production support.",
    tags: ["Live comedy", "Production"],
    icon: Mic2,
    image: "/past-work/raipur-comedy-festival.jpg",
  },
  {
    title: "E-Summit NIT Raipur & Chhattisgarh Startup Summit 2025, Durg",
    detail: "Campus and startup summits handled from stage planning to delegate experience.",
    tags: ["Campus", "Summit"],
    icon: GraduationCap,
    image: "/past-work/e-summit.jpg",
  },
  {
    title: "ISIE Formula Imperial & Indian Karting Race 2025",
    detail: "Ground operations for motorsport events, from gating to participant movement.",
    tags: ["Motorsport", "Operations"],
    icon: Briefcase,
    image: "/past-work/formula-imperial.jpg",
  },
  {
    title: "AI Impact Summit 2026, Bharat & AIIMS Raipur programmes",
    detail: "Institutional programme operations and production execution for flagship summits.",
    tags: ["Institutional", "AI Summit"],
    icon: Landmark,
    image: "/past-work/ai-impact-summit.jpg",
  },
  {
    title: "Weddings, sangeets & private celebrations",
    detail: "Entrance decor, stage and mandap setups, hospitality flow and on-day coordination.",
    tags: ["Weddings", "Decor", "Coordination"],
    icon: PartyPopper,
    image: "/past-work/wedding-setup.jpg",
  },
];

const USE_CASES = [
  {
    title: "Weddings & celebrations",
    body: "Venues, catering, decor, photography and production for weddings, sangeets and receptions.",
    tags: ["Mehendi", "Sangeet", "Reception"],
    href: "/browse?tab=venues",
    cta: "Browse venues",
    icon: PartyPopper,
    tint: "from-[#FBF3DE] via-[#FFFDF9] to-white",
    iconBg: "bg-brand-goldDark text-white",
  },
  {
    title: "Corporate & summits",
    body: "Convention halls, stage and AV crews, delegate flows and one clear budget for launches and award nights.",
    tags: ["Offsites", "Launches", "Awards"],
    href: "/browse?tab=vendors",
    cta: "Browse vendors",
    icon: Briefcase,
    tint: "from-[#F5F1E8] via-[#FFFDF9] to-white",
    iconBg: "bg-ink text-brand-goldBright",
  },
  {
    title: "Concerts & shows",
    body: "Rigging, power, staging, safety checks and run-of-show planning for live music and ticketed shows.",
    tags: ["Rigging", "Power", "Run of show"],
    href: "/app",
    cta: "Start a plan",
    icon: Mic2,
    tint: "from-[#FFFBEF] via-[#FFFDF8] to-white",
    iconBg: "bg-brand-gold text-white",
  },
  {
    title: "Government & campus",
    body: "Public campaigns, convocations, festivals and university programmes with audited on-ground operations.",
    tags: ["Govt events", "College fests"],
    href: "/services",
    cta: "See services",
    icon: Landmark,
    tint: "from-[#FFF6E0] via-[#FFFDF7] to-white",
    iconBg: "bg-brand-emerald text-white",
  },
];

export default function HomePage() {
  const router = useRouter();
  const [searchTab, setSearchTab] = useState<"venues" | "vendors">("venues");
  const [heroQuery, setHeroQuery] = useState("");
  const [previewTab, setPreviewTab] = useState<"plan" | "venues" | "budget">("plan");

  const [venues, setVenues] = useState<VenueItem[]>([]);
  const [vendors, setVendors] = useState<VendorItem[]>([]);
  const [counts, setCounts] = useState({ venues: 0, vendors: 0, locations: 0 });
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
          locations: Number(data.counts?.locations || 0),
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

  const statVenues = counts.venues ? counts.venues.toLocaleString("en-IN") : "31,000+";
  const statVendors = counts.vendors ? counts.vendors.toLocaleString("en-IN") : "9,000+";
  const statLocations = counts.locations ? counts.locations.toLocaleString("en-IN") : "230+";

  return (
    <div className="bg-background text-textPrimary">
      {/* ================= HERO ================= */}
      <section className="relative overflow-hidden border-b border-ink/10 bg-background">
        <div className="pointer-events-none absolute inset-0 tech-grid-light" />
        <div className="pointer-events-none absolute -left-40 top-0 h-[420px] w-[420px] rounded-full bg-[#D4AF37]/20 blur-[120px]" />
        <div className="pointer-events-none absolute right-0 top-24 h-[480px] w-[480px] rounded-full bg-[#C59B27]/20 blur-[130px]" />

        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 pb-10 pt-12 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:pb-16 lg:pt-20">
          <div className="space-y-7 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-white/80 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-textSecondary shadow-sm backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-accent shadow-[0_0_0_3px_rgba(197,155,39,0.22)]" />
              India&apos;s celebration operating system
            </div>

            <h1 className="font-display text-[clamp(1.95rem,8vw,2.65rem)] font-extrabold leading-[1.02] tracking-[-0.045em] text-textPrimary lg:text-[clamp(2.65rem,4.15vw,3.75rem)]">
              <span className="block">Every event,</span>
              <span className="gradient-text block text-balance">engineered end to end.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-textSecondary sm:text-lg">
              Eventalogy brings your venues, production partners, itemised budget, floorplans and
              milestone payments into one live workspace — with an AI planner and an on-ground
              coordinator behind every plan.
            </p>

            {/* Search panel */}
            <div className="max-w-2xl rounded-[1.4rem] border border-ink/10 bg-white p-2.5 shadow-card">
              <div className="flex items-center gap-1 border-b border-borderLight px-1 pb-2">
                <button
                  type="button"
                  onClick={() => setSearchTab("venues")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-all ${
                    searchTab === "venues"
                      ? "bg-ink text-white shadow-sm"
                      : "text-textSecondary hover:bg-background hover:text-textPrimary"
                  }`}
                >
                  <Building2 className="h-4 w-4" />
                  <span>Venues</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSearchTab("vendors")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-all ${
                    searchTab === "vendors"
                      ? "bg-ink text-white shadow-sm"
                      : "text-textSecondary hover:bg-background hover:text-textPrimary"
                  }`}
                >
                  <Users className="h-4 w-4" />
                  <span>Vendors &amp; production</span>
                </button>
                <span className="ml-auto hidden items-center gap-1.5 pr-2 text-[11px] font-semibold text-textMuted sm:inline-flex">
                  <Sparkles className="h-3.5 w-3.5 text-accent" />
                  Guided planning
                </span>
              </div>
              <form onSubmit={handleHeroSearch} className="flex flex-col gap-2 pt-2 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-textMuted" />
                  <input
                    type="text"
                    value={heroQuery}
                    onChange={(event) => setHeroQuery(event.target.value)}
                    aria-label={searchTab === "venues" ? "Search venues" : "Search vendors"}
                    placeholder={
                      searchTab === "venues"
                        ? "Search by city, venue or space type"
                        : "Search by service, crew or city"
                    }
                    className="w-full rounded-xl border border-transparent bg-background py-3 pl-11 pr-3 text-sm text-textPrimary placeholder:text-textMuted focus:border-accent focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="gradient-cta inline-flex items-center justify-center gap-1.5 rounded-xl px-6 py-3 text-sm font-bold text-white shadow-sm transition"
                >
                  <span>Search {searchTab === "venues" ? "venues" : "vendors"}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/app"
                className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-bold text-white shadow-card transition-colors hover:bg-accent-dark"
              >
                <Sparkles className="h-4 w-4 text-accent" />
                <span>Start planning free</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/browse"
                className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-white/80 px-5 py-3 text-sm font-bold text-textPrimary transition-colors hover:border-ink/35 hover:bg-white"
              >
                <span>Explore venues &amp; partners</span>
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-textSecondary">
              {["Verified venues & vendors", "25/50/25 escrow milestones", "On-ground coordinator"].map(
                (item) => (
                  <span key={item} className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    {item}
                  </span>
                )
              )}
            </div>
          </div>

          {/* Product preview */}
          <div className="relative lg:col-span-5">
            <div className="relative rounded-[2rem] border border-ink/10 bg-gradient-to-br from-white to-[#EDE5D6] p-3 shadow-card sm:p-4">
              <div className="relative overflow-hidden rounded-[1.5rem] bg-ink p-5 text-white sm:p-6">
                <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-accent/40 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-accent-magenta/30 blur-3xl" />
                <div className="pointer-events-none absolute inset-0 tech-grid-dark opacity-60" />

                <div className="relative">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/10">
                        <Layers className="h-3.5 w-3.5 text-accent" />
                      </span>
                      <span className="text-xs font-semibold text-white/80">Eventalogy Studio</span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                      Live plan
                    </span>
                  </div>

                  <div className="mt-5 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/45">
                        Current brief
                      </p>
                      <h2 className="mt-1 font-display text-xl font-bold tracking-tight sm:text-2xl">
                        Wedding · 450 guests
                      </h2>
                      <p className="mt-1 text-xs text-white/55">Dec 2026 · Raipur · ₹18L budget</p>
                    </div>
                    <span className="rounded-xl bg-white/10 px-2.5 py-1.5 text-[10px] font-bold text-white/80">
                      5-step flow
                    </span>
                  </div>

                  <div className="mt-5 flex gap-1 rounded-xl bg-white/[0.06] p-1">
                    {(
                      [
                        ["plan", "Event plan"],
                        ["venues", "Matches"],
                        ["budget", "Budget"],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPreviewTab(key)}
                        className={`flex-1 rounded-lg px-3 py-2 text-[11px] font-bold transition-colors ${
                          previewTab === key
                            ? "bg-white text-ink shadow-sm"
                            : "text-white/60 hover:text-white"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="mt-4 min-h-[190px]">
                    {previewTab === "plan" && (
                      <div className="space-y-3">
                        <div className="ml-auto max-w-[88%] rounded-2xl rounded-br-md bg-white/10 p-3 text-xs leading-relaxed text-white/85">
                          Plan a December wedding for 450 guests in Raipur under ₹18L with a
                          heritage venue and stage production.
                        </div>
                        <div className="flex max-w-[96%] items-start gap-2.5 rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.06] p-3 text-xs leading-relaxed text-white/75">
                          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#D4AF37] to-[#996515] text-ink shadow-sm">
                            <Bot className="h-4 w-4" />
                          </span>
                          <div>
                            <span className="mb-1.5 flex items-center gap-1.5 font-bold text-brand-goldBright">
                              <Sparkles className="h-3.5 w-3.5" /> Eventalogy AI planner
                            </span>
                            Matching 3 heritage venues, 2 stage partners and a full budget split.
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {["3 venue matches", "Budget split ready", "Coordinator assigned"].map(
                            (chip) => (
                              <span
                                key={chip}
                                className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[10px] font-semibold text-white/75"
                              >
                                <CheckCircle2 className="h-3 w-3 text-emerald-300" />
                                {chip}
                              </span>
                            )
                          )}
                        </div>
                      </div>
                    )}

                    {previewTab === "venues" && (
                      <div className="space-y-2.5">
                        {(venues.length > 0
                          ? venues.slice(0, 2).map((v) => ({
                              name: v.name,
                              meta: `${v.fullCity} · ${v.capacityLabel}`,
                              price: v.tariff,
                              image: v.image,
                            }))
                          : [
                              {
                                name: "Heritage Palace",
                                meta: "Raipur · 500+ guests",
                                price: "From ₹2.4L",
                                image:
                                  "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=300&auto=format&fit=crop",
                              },
                              {
                                name: "Grand Convention Hall",
                                meta: "Raipur · 800+ guests",
                                price: "From ₹1.8L",
                                image:
                                  "https://images.unsplash.com/photo-1511578314322-379afb476865?q=80&w=300&auto=format&fit=crop",
                              },
                            ]
                        ).map((venue) => (
                          <div
                            key={venue.name}
                            className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.06] p-2.5"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={venue.image}
                              alt={venue.name}
                              className="h-12 w-14 rounded-lg object-cover"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-bold text-white">{venue.name}</p>
                              <p className="mt-0.5 truncate text-[10px] text-white/55">{venue.meta}</p>
                            </div>
                            <span className="shrink-0 text-[11px] font-bold text-accent">{venue.price}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {previewTab === "budget" && (
                      <div className="space-y-3.5">
                        {[
                          { label: "Venue & hospitality", pct: 42, color: "bg-accent" },
                          { label: "Stage, sound & lights", pct: 26, color: "bg-brand-goldBright" },
                          { label: "Catering & decor", pct: 22, color: "bg-accent-magenta" },
                          { label: "Buffer & contingency", pct: 10, color: "bg-emerald-400" },
                        ].map((row) => (
                          <div key={row.label}>
                            <div className="flex items-center justify-between text-[11px] font-semibold text-white/70">
                              <span>{row.label}</span>
                              <span className="text-white">{row.pct}%</span>
                            </div>
                            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                              <div
                                className={`h-full rounded-full ${row.color}`}
                                style={{ width: `${row.pct}%` }}
                              />
                            </div>
                          </div>
                        ))}
                        <p className="pt-1 text-[10px] text-white/45">
                          Escrow milestones: 25% booking · 50% production · 25% event day
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Floating chips */}
              <div className="absolute -bottom-5 left-3 hidden items-center gap-2 rounded-2xl border border-ink/10 bg-white px-3.5 py-2.5 shadow-card sm:flex">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <LockKeyhole className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[10px] font-bold text-textPrimary">Milestone in escrow</p>
                  <p className="text-[10px] text-textMuted">25% held safely · released on sign-off</p>
                </div>
              </div>
              <div className="absolute -top-5 right-3 hidden items-center gap-2 rounded-2xl border border-ink/10 bg-white px-3.5 py-2.5 shadow-card sm:flex">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-light text-accent-dark">
                  <FileCheck2 className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[10px] font-bold text-textPrimary">Layout safety check</p>
                  <p className="text-[10px] text-textMuted">Exit widths &amp; capacity passed</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Live stats strip */}
        <div className="relative mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-3 rounded-[1.6rem] border border-ink/10 bg-white p-4 shadow-soft sm:gap-4 lg:grid-cols-4 lg:p-6">
            {[
              { value: statVenues, label: "Verified venues listed", icon: Building2 },
              { value: statVendors, label: "Production partners", icon: Users },
              { value: statLocations, label: "Cities & regions", icon: MapPin },
              { value: "25/50/25", label: "Milestone escrow", icon: ShieldCheck },
            ].map((stat) => (
              <div key={stat.label} className="flex items-center gap-3 rounded-xl p-2 sm:gap-4 sm:p-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-background text-accent-dark sm:h-12 sm:w-12">
                  <stat.icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-display text-xl font-extrabold tracking-tight text-textPrimary sm:text-2xl">
                    {stat.value}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-textSecondary sm:text-xs">
                    {stat.label}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= PARTNERS ================= */}
      <section className="border-b border-ink/10 bg-surface py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center gap-1 text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-textMuted">
              Partners &amp; collaborators
            </p>
            <p className="text-sm text-textSecondary">
              Institutions, campuses, brands and production platforms we have worked with across India
            </p>
          </div>
          <div className="marquee-mask relative mt-7 overflow-hidden">
            <div className="flex w-max animate-marquee items-stretch gap-4 hover:[animation-play-state:paused]">
              {[...PARTNER_LOGOS, ...PARTNER_LOGOS].map((partner, index) => (
                <div
                  key={partner.name + index}
                  className="flex h-[88px] w-[156px] shrink-0 flex-col items-center justify-center gap-2 rounded-2xl border border-borderLight bg-white px-3 py-2.5"
                  title={partner.name}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={partner.src}
                    alt={partner.name}
                    loading="lazy"
                    className="max-h-9 max-w-[122px] object-contain mix-blend-multiply"
                  />
                  <span className="max-w-full truncate text-[10px] font-bold uppercase tracking-wide text-textMuted">
                    {partner.name}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ================= BENTO: 4-PILLAR STACK ================= */}
      <section className="relative bg-background py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-dark">
                The 4-pillar stack
              </p>
              <h2 className="font-display text-3xl font-extrabold tracking-[-0.035em] text-textPrimary sm:text-4xl lg:text-[2.75rem] lg:leading-[1.08]">
                Not a directory.
                <br />
                <span className="gradient-text-cool">An event operations stack.</span>
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-textSecondary sm:text-base">
                Most portals stop at a phone number. Eventalogy connects guided planning, verified
                supply, escrowed money and real on-ground execution.
              </p>
            </div>
            <Link
              href="/services"
              className="inline-flex items-center gap-1.5 self-start rounded-full border border-ink/15 bg-white px-4 py-2.5 text-sm font-bold text-textPrimary transition-colors hover:border-ink/35 md:self-auto"
            >
              <span>Explore services</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12">
            {/* MCP server & connectors */}
            <div className="relative overflow-hidden rounded-[1.8rem] bg-ink p-6 text-white shadow-card lg:col-span-5">
              <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-accent/40 blur-3xl" />
              <div className="pointer-events-none absolute inset-0 tech-grid-dark opacity-50" />
              <div className="relative">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-accent">
                  <Bot className="h-5 w-5" />
                </span>
                <h3 className="mt-5 font-display text-xl font-bold tracking-tight">
                  AI Planner &amp; 5-Step Flow
                </h3>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-white/65">
                  Describe the event in plain words. Get a tailored itinerary, budget distribution
                  and vendor matches in seconds — then refine in five guided steps.
                </p>
                <div className="mt-5 space-y-2.5">
                  <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-white/10 px-3.5 py-2.5 text-xs text-white/80">
                    Corporate offsite · 200 guests · Hyderabad · ₹9L
                  </div>
                  <div className="w-fit max-w-[92%] rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.06] px-3.5 py-2.5 text-xs text-white/75">
                    <span className="mb-1 flex items-center gap-1.5 font-bold text-accent">
                      <Sparkles className="h-3.5 w-3.5" /> Draft plan ready
                    </span>
                    Convention hall shortlist + AV crew + 25/50/25 payment plan.
                  </div>
                </div>
              </div>
            </div>

            {/* Verified marketplace */}
            <div className="flex flex-col justify-between rounded-[1.8rem] border border-ink/10 bg-white p-6 shadow-sm lg:col-span-4">
              <div>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <BadgeCheck className="h-5 w-5" />
                </span>
                <h3 className="mt-5 font-display text-xl font-bold tracking-tight text-textPrimary">
                  Verified Marketplace
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-textSecondary">
                  KYC/GST-vetted venues and partners across 20+ categories with transparent pricing
                  and rate protection.
                </p>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-2.5">
                {["KYC verified", "GST compliant", "Rate protection", "20+ categories"].map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-background px-3 py-2 text-[11px] font-bold text-textPrimary"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Coordinator */}
            <div className="rounded-[1.8rem] border border-ink/10 bg-white p-6 shadow-sm lg:col-span-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-light text-accent-dark">
                <UserCheck className="h-5 w-5" />
              </span>
              <h3 className="mt-5 font-display text-xl font-bold tracking-tight text-textPrimary">
                Dedicated Coordinator
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-textSecondary">
                A trained person on-site to oversee vendors, arrivals, checklists and technical
                riders.
              </p>
              <div className="mt-5 space-y-2 rounded-2xl bg-background p-3.5">
                {["Vendor check-in", "Stage & sound check", "Guest flow & exits"].map((task) => (
                  <p key={task} className="flex items-center gap-2 text-xs font-semibold text-textPrimary">
                    <ClipboardList className="h-3.5 w-3.5 text-accent" />
                    {task}
                  </p>
                ))}
              </div>
            </div>

            {/* Escrow */}
            <div className="rounded-[1.8rem] border border-ink/10 bg-brand-goldLight p-6 shadow-sm lg:col-span-4">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-accent-dark">
                <LockKeyhole className="h-5 w-5" />
              </span>
              <h3 className="mt-5 font-display text-xl font-bold tracking-tight text-textPrimary">
                Milestone Escrow
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-textSecondary">
                Money moves only when work moves — 25% booking, 50% production, 25% event day.
              </p>
              <div className="mt-5 flex items-center gap-2">
                {[
                  ["25%", "Booking"],
                  ["50%", "Production"],
                  ["25%", "Event day"],
                ].map(([pct, label], index) => (
                  <div key={label} className="flex flex-1 items-center gap-2">
                    <div className="flex-1 rounded-xl bg-white p-3 text-center shadow-sm">
                      <p className="font-display text-lg font-extrabold text-textPrimary">{pct}</p>
                      <p className="text-[10px] font-semibold text-textMuted">{label}</p>
                    </div>
                    {index < 2 && <ArrowRight className="h-3.5 w-3.5 shrink-0 text-accent" />}
                  </div>
                ))}
              </div>
            </div>

            {/* Production & floorplans */}
            <div className="flex flex-col justify-between rounded-[1.8rem] border border-ink/10 bg-white p-6 shadow-sm lg:col-span-4">
              <div>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-goldLight text-brand-goldDark">
                  <ReceiptText className="h-5 w-5" />
                </span>
                <h3 className="mt-5 font-display text-xl font-bold tracking-tight text-textPrimary">
                  One itemised budget &amp; safe layouts
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-textSecondary">
                  See costs by category before you commit, and get floorplan checks for exits,
                  capacity and safety before event day.
                </p>
              </div>
              <div className="mt-5 space-y-2 rounded-2xl border border-borderLight bg-background p-3.5">
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-textSecondary">Category budget</span>
                  <span className="text-textPrimary">100% mapped</span>
                </div>
                <div className="flex h-2 overflow-hidden rounded-full bg-surfaceElevated">
                  <span className="w-[42%] bg-accent" />
                  <span className="w-[26%] bg-brand-goldBright" />
                  <span className="w-[22%] bg-accent-magenta" />
                  <span className="w-[10%] bg-emerald-500" />
                </div>
                <p className="flex items-center gap-1.5 pt-1 text-[11px] font-semibold text-emerald-700">
                  <FileCheck2 className="h-3.5 w-3.5" /> Exit width &amp; capacity check passed
                </p>
              </div>
            </div>
          </div>

          {/* 4 pillars compact list */}
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {PILLARS.map((pillar) => (
              <div
                key={pillar.title}
                className="flex gap-3 rounded-2xl border border-borderLight bg-white/70 p-4"
              >
                <pillar.icon className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <div>
                  <p className="text-xs font-bold text-textPrimary">{pillar.title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-textSecondary">{pillar.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= HOW IT WORKS ================= */}
      <section className="border-y border-ink/10 bg-surface py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-dark">
              How it works
            </p>
            <h2 className="font-display text-3xl font-extrabold tracking-[-0.035em] text-textPrimary sm:text-4xl">
              From first brief to final cue
            </h2>
            <p className="text-sm leading-relaxed text-textSecondary sm:text-base">
              Five guided steps replace the endless calls, spreadsheets and scattered quotes.
            </p>
          </div>

          <div className="relative mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="pointer-events-none absolute left-0 right-0 top-6 hidden border-t border-dashed border-ink/15 lg:block" />
            {STEPS.map((step) => (
              <div
                key={step.n}
                className="relative flex flex-col rounded-2xl border border-borderLight bg-background p-5"
              >
                <span className="relative z-10 flex h-11 w-11 items-center justify-center rounded-full bg-ink font-display text-xs font-extrabold text-white ring-4 ring-surface">
                  {step.n}
                </span>
                <h3 className="mt-4 font-display text-base font-bold tracking-tight text-textPrimary">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-textSecondary">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= COMPARISON: OLD WAY VS EVENTALOGY ================= */}
      <section className="relative overflow-hidden border-y border-ink/10 bg-surface py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl space-y-3 text-center">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-dark">
              Why teams switch
            </p>
            <h2 className="font-display text-3xl font-extrabold tracking-[-0.035em] text-textPrimary sm:text-4xl">
              Traditional planning vs one workspace
            </h2>
            <p className="text-sm leading-relaxed text-textSecondary sm:text-base">
              Based on what actually goes wrong while planning events across India — and how
              Eventalogy is built to remove each step of friction.
            </p>
          </div>

          <div className="mt-10 overflow-hidden rounded-[1.6rem] border border-ink/10 bg-white shadow-soft">
            <div className="hidden grid-cols-[1.15fr_1fr_1.2fr] gap-4 border-b border-borderLight bg-background/70 px-6 py-4 text-[11px] font-bold uppercase tracking-[0.14em] text-textMuted md:grid">
              <span>What slows you down</span>
              <span>Old way</span>
              <span className="text-accent-dark">With Eventalogy</span>
            </div>
            {[
              {
                area: "Finding venues & partners",
                old: "12–15+ calls across scattered vendor networks",
                next: "One live catalog with verified venues & production partners",
              },
              {
                area: "Quotes & pricing",
                old: "Opaque pricing and endless WhatsApp quote loops",
                next: "Itemised quotes side by side with transparent details",
              },
              {
                area: "Payments",
                old: "Lump-sum advances and uncertainty on the event day",
                next: "25/50/25 milestone escrow, released on sign-off",
              },
              {
                area: "Vendor trust",
                old: "Unvetted contacts with zero accountability",
                next: "KYC/GST-vetted partners across 20+ categories",
              },
              {
                area: "Event day",
                old: "The host chasing every vendor and checklist",
                next: "Dedicated on-ground coordinator with a live checklist",
              },
              {
                area: "Layouts & safety",
                old: "Guesswork on capacity, exits and power",
                next: "Floorplan checks for exits, capacity and safety",
              },
            ].map((row) => (
              <div
                key={row.area}
                className="grid grid-cols-1 gap-3 border-t border-borderLight px-5 py-5 first:border-t-0 md:grid-cols-[1.15fr_1fr_1.2fr] md:items-center md:gap-4 md:px-6"
              >
                <p className="font-display text-sm font-bold text-textPrimary">{row.area}</p>
                <p className="flex items-start gap-2 text-sm leading-snug text-textSecondary">
                  <X className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <span>{row.old}</span>
                </p>
                <p className="flex items-start gap-2 rounded-xl bg-[#FFFDF9] px-3 py-2 text-sm font-semibold leading-snug text-textPrimary md:-my-1">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{row.next}</span>
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= 30-SECOND BRIEF BUILDER ================= */}
      <QuickBriefBuilder />

      {/* ================= LIVE CATALOG ================= */}
      <section className="bg-background py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-dark">
                Live marketplace
              </p>
              <h2 className="font-display text-3xl font-extrabold tracking-[-0.035em] text-textPrimary sm:text-4xl">
                Venues and partners you can plan with
              </h2>
              <p className="text-sm text-textSecondary sm:text-base">
                {counts.venues > 0 || counts.vendors > 0
                  ? `${counts.venues.toLocaleString("en-IN")} active venues and ${counts.vendors.toLocaleString("en-IN")} production partners listed right now.`
                  : "Real listings from the Eventalogy catalog — no placeholder inventory."}
              </p>
            </div>
            <Link
              href="/browse"
              className="inline-flex items-center gap-1.5 self-start rounded-full bg-ink px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-dark md:self-auto"
            >
              <span>Explore the full catalog</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {listingsLoading ? (
            <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="animate-pulse rounded-[1.4rem] border border-borderLight bg-white p-4"
                >
                  <div className="h-40 rounded-xl bg-surfaceElevated" />
                  <div className="mt-4 h-5 w-2/3 rounded bg-surfaceElevated" />
                  <div className="mt-2 h-4 w-1/2 rounded bg-surfaceElevated" />
                </div>
              ))}
            </div>
          ) : listingsError ? (
            <div className="mt-8 rounded-2xl border border-dashed border-borderLight bg-white p-8 text-center">
              <p className="text-base font-semibold text-textPrimary">
                Couldn&apos;t load listings right now
              </p>
              <p className="mt-1 text-sm text-textSecondary">
                Check your connection, or open the catalog to try again.
              </p>
              <Link
                href="/browse"
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white"
              >
                <span>Open catalog</span>
              </Link>
            </div>
          ) : venues.length === 0 && vendors.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-dashed border-borderLight bg-white p-8 text-center">
              <p className="text-base font-semibold text-textPrimary">No listings published yet</p>
              <p className="mt-1 text-sm text-textSecondary">
                Start a plan in the studio and we&apos;ll match venues and partners as they join.
              </p>
              <Link
                href="/app"
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white"
              >
                <span>Open the planning studio</span>
              </Link>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {venues.slice(0, 3).map((venue) => (
                <Link
                  key={venue.id}
                  href={`/browse/${venue.id}`}
                  className="card-lift group flex flex-col overflow-hidden rounded-[1.4rem] border border-ink/10 bg-white"
                >
                  <div className="relative h-44 w-full overflow-hidden bg-surfaceElevated">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={venue.image}
                      alt={venue.name}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute left-3 top-3 rounded-full bg-ink/85 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur">
                      {venue.spaceType}
                    </span>
                    {venue.verified && (
                      <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-emerald-700 backdrop-blur">
                        <BadgeCheck className="h-3 w-3" /> Verified
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="font-display text-lg font-bold tracking-tight text-textPrimary">
                      {venue.name}
                    </h3>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-textSecondary">
                      <MapPin className="h-3.5 w-3.5 text-accent" />
                      {venue.fullCity}
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-borderLight pt-3.5 text-sm">
                      <span className="font-semibold text-textPrimary">{venue.capacityLabel}</span>
                      <span className="font-bold text-accent-dark">{venue.tariff}</span>
                    </div>
                  </div>
                </Link>
              ))}
              {vendors.slice(0, 3).map((vendor) => (
                <Link
                  key={vendor.id}
                  href={`/browse/${vendor.id}`}
                  className="card-lift group flex flex-col overflow-hidden rounded-[1.4rem] border border-ink/10 bg-white"
                >
                  <div className="relative h-32 w-full overflow-hidden bg-surfaceElevated">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={vendor.image}
                      alt={vendor.name}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute left-3 top-3 rounded-full bg-ink/85 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur">
                      {vendor.category}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="font-display text-lg font-bold tracking-tight text-textPrimary">
                      {vendor.name}
                    </h3>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-textSecondary">
                      <MapPin className="h-3.5 w-3.5 text-accent" />
                      {vendor.city}
                    </p>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-textSecondary">
                      {vendor.manifest}
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-borderLight pt-3.5 text-sm">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                        {vendor.tier}
                      </span>
                      <span className="font-bold text-accent-dark">{vendor.pricing}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ================= USE CASES ================= */}
      <section className="border-y border-ink/10 bg-surface py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-dark">
              Built for every stage
            </p>
            <h2 className="font-display text-3xl font-extrabold tracking-[-0.035em] text-textPrimary sm:text-4xl">
              From a 50-guest birthday to a 15,000-seat show
            </h2>
          </div>
          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {USE_CASES.map((item) => (
              <div
                key={item.title}
                className={`card-lift flex flex-col justify-between rounded-[1.6rem] border border-ink/10 bg-gradient-to-br ${item.tint} p-6`}
              >
                <div>
                  <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${item.iconBg}`}>
                    <item.icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-5 font-display text-xl font-bold tracking-tight text-textPrimary">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-textSecondary">{item.body}</p>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {item.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-ink/10 bg-white/70 px-2.5 py-1 text-[10px] font-semibold text-textSecondary"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
                <Link
                  href={item.href}
                  className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-textPrimary hover:text-accent-dark"
                >
                  <span>{item.cta}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= PAST WORK / TRACTION ================= */}
      <section className="relative overflow-hidden bg-ink py-16 text-white lg:py-24">
        <div className="pointer-events-none absolute inset-0 tech-grid-dark opacity-60" />
        <div className="pointer-events-none absolute -left-24 top-10 h-80 w-80 rounded-full bg-accent/30 blur-[110px]" />
        <div className="pointer-events-none absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-accent-magenta/25 blur-[110px]" />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">
                Proven on ground
              </p>
              <h2 className="font-display text-3xl font-extrabold tracking-[-0.035em] sm:text-4xl lg:text-[2.75rem] lg:leading-[1.08]">
                Past work that runs
                <br />
                <span className="gradient-text">real crowds.</span>
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-white/65 sm:text-base">
                From cricket league matchdays to comedy festivals and national summits — Eventalogy
                has handled operations, gating, infrastructure and production on ground.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <span className="rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white/80">
                Incubated at NITRR-FIE
              </span>
              <span className="rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white/80">
                Supported under DST-NIDHI
              </span>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {PAST_EVENTS.map((event, index) => (
              <div
                key={event.title}
                className="card-lift relative overflow-hidden rounded-[1.6rem] border border-white/10 bg-white/[0.06] backdrop-blur-sm"
              >
                <div className="relative h-44 w-full overflow-hidden bg-ink-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={event.image}
                    alt={event.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/20 to-transparent" />
                  <span className="absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-ink/70 text-brand-goldBright backdrop-blur">
                    <event.icon className="h-5 w-5" />
                  </span>
                  <span className="absolute right-4 top-3 font-display text-3xl font-extrabold text-white/35">
                    0{index + 1}
                  </span>
                </div>
                <div className="p-5">
                  <h3 className="font-display text-lg font-bold tracking-tight text-white">
                    {event.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/60">{event.detail}</p>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {event.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[10px] font-semibold text-white/70"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 text-xs text-white/55">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" /> High-impact event portfolio
            </span>
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Institutional &amp; government programs
            </span>
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Sports leagues &amp; live festivals
            </span>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-2 border-t border-white/10 pt-6 text-[11px] font-semibold text-white/55">
            <span className="uppercase tracking-[0.16em] text-white/40">Our ecosystem</span>
            {["Eventalogy BTS", "Eventalogy Live", "Eventalogy Media", "Eventalogy Productions", "Eventalogy Web/App", "Eventalogy Talent", "Eventalogy Campus"].map((branch) => (
              <span
                key={branch}
                className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-white/70"
              >
                {branch}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ================= CLOSING CTA ================= */}
      <section className="bg-background py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-[2.2rem] border border-ink/10 bg-white p-7 shadow-card sm:p-10 lg:p-14">
            <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-accent/20 blur-[100px]" />
            <div className="pointer-events-none absolute -bottom-24 left-10 h-72 w-72 rounded-full bg-accent-magenta/15 blur-[100px]" />
            <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
              <div className="max-w-2xl space-y-3">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-dark">
                  Ready when you are
                </p>
                <h2 className="font-display text-3xl font-extrabold tracking-[-0.04em] text-textPrimary sm:text-4xl lg:text-5xl">
                  Ready to run your <span className="gradient-text">next event?</span>
                </h2>
                <p className="max-w-xl text-sm leading-relaxed text-textSecondary sm:text-base">
                  Start with a short brief in the planning studio. Compare verified venues and
                  partners, lock milestones in escrow and run the show from one workspace.
                </p>
              </div>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row lg:flex-col">
                <Link
                  href="/app"
                  className="gradient-cta inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-bold text-white shadow-glow transition"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Open the planning studio</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="https://wa.me/918000093812?text=Hi%20Eventalogy!%20I%27d%20like%20help%20planning%20an%20event."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-ink/15 bg-white px-6 py-3.5 text-sm font-bold text-textPrimary transition-colors hover:border-ink/35"
                >
                  <MessageCircle className="h-4 w-4 text-emerald-600" />
                  <span>Chat with the team</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
