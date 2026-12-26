"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useScroll,
  useSpring,
} from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Bot,
  Briefcase,
  Building2,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  GraduationCap,
  Landmark,
  Layers,
  LockKeyhole,
  Mail,
  MapPin,
  MessageCircle,
  Mic2,
  PartyPopper,
  Pause,
  Play,
  ReceiptText,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import type { VenueItem, VendorItem } from "@/data/catalog";
import { mapApiVenue, mapApiVendor } from "@/lib/catalogApi";
import QuickBriefBuilder from "@/components/QuickBriefBuilder";
import ProofModals, { type ProofModalKind } from "@/components/ProofModals";
import { AnimatedBar, CountUpNumber, Reveal } from "@/components/MotionPrimitives";
import EventVisuals from "@/components/EventVisuals";
import OutreachInboxModal from "@/components/OutreachInboxModal";
import TrustExtras from "@/components/TrustExtras";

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
  const [autoCycle, setAutoCycle] = useState(true);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 32,
    restDelta: 0.001,
  });

  // Gentle auto-cycling on the Studio preview card; skips ticks while tab is hidden
  useEffect(() => {
    if (!autoCycle) return;
    const order: Array<"plan" | "venues" | "budget"> = ["plan", "venues", "budget"];
    const id = setInterval(() => {
      if (document.hidden) return;
      setPreviewTab((prev) => order[(order.indexOf(prev) + 1) % order.length]);
    }, 4500);
    return () => clearInterval(id);
  }, [autoCycle]);

  const [venues, setVenues] = useState<VenueItem[]>([]);
  const [vendors, setVendors] = useState<VendorItem[]>([]);
  const [counts, setCounts] = useState({ venues: 0, vendors: 0, locations: 0 });
  const [listingsLoading, setListingsLoading] = useState(true);
  const [listingsError, setListingsError] = useState(false);

  // Interactive Nowadays-style proof modals + clickable past-work scope modal
  const [proofModal, setProofModal] = useState<ProofModalKind>(null);
  const [outreachOpen, setOutreachOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<(typeof PAST_EVENTS)[number] | null>(null);

  useEffect(() => {
    if (!selectedEvent) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedEvent(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedEvent]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(`/api/catalog?tab=all&limit=6`);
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
    <MotionConfig reducedMotion="user">
    <div className="bg-background text-textPrimary">
      {/* Ultra-thin scroll progress rail pinned directly under sticky Navbar */}
      <motion.div
        style={{ scaleX: smoothProgress, transformOrigin: "0% 50%" }}
        className="pointer-events-none fixed inset-x-0 top-16 z-40 h-[2px] bg-gradient-to-r from-[#996515] via-[#D4AF37] to-[#FBF3DE]"
      />

      {/* ================= HERO ================= */}
      <section className="relative overflow-hidden border-b border-ink/10 bg-background">
        <div className="pointer-events-none absolute inset-0 tech-grid-light" />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle 340px at 8% 15%, rgba(212,175,55,0.18) 0%, transparent 70%), radial-gradient(circle 380px at 90% 35%, rgba(197,155,39,0.16) 0%, transparent 72%)",
          }}
        />

        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 pb-10 pt-8 sm:gap-12 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:pb-16 lg:pt-20">
          <div className="space-y-5 sm:space-y-7 lg:col-span-7">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-white/95 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-textSecondary shadow-sm"
            >
              <span className="h-2 w-2 rounded-full bg-accent shadow-[0_0_0_3px_rgba(197,155,39,0.22)]" />
              India&apos;s celebration operating system
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="font-display text-[clamp(1.95rem,8vw,2.65rem)] font-extrabold leading-[1.02] tracking-[-0.045em] text-textPrimary lg:text-[clamp(2.65rem,4.15vw,3.75rem)]"
            >
              <span className="block">Every event,</span>
              <span className="gradient-text block text-balance">engineered end to end.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-xl text-base leading-relaxed text-textSecondary sm:text-lg"
            >
              Eventalogy brings your venues, production partners, itemised budget, floorplans and
              milestone payments into one live workspace — with a guided planner and an on-ground
              coordinator behind every plan.
            </motion.p>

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
              {[
                "Verified venues & vendors",
                "25/50/25 escrow milestones",
                "Layout safety checks",
                "On-ground coordinator",
              ].map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  {item}
                </span>
              ))}
            </div>
          </div>

          {/* Product preview — live auto-playing Eventalogy Studio card */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="relative lg:col-span-5"
          >
            <div className="relative rounded-[2rem] border border-ink/10 bg-gradient-to-br from-white to-[#EDE5D6] p-3 shadow-card sm:p-4">
              <div className="relative overflow-hidden rounded-[1.5rem] bg-ink p-5 text-white sm:p-6">
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      "radial-gradient(circle 240px at 88% 8%, rgba(212,175,55,0.28) 0%, transparent 72%), radial-gradient(circle 220px at 12% 92%, rgba(197,155,39,0.20) 0%, transparent 72%)",
                  }}
                />
                <div className="pointer-events-none absolute inset-0 tech-grid-dark opacity-50" />

                <div className="relative">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/10">
                        <Layers className="h-3.5 w-3.5 text-accent" />
                      </span>
                      <span className="text-xs font-semibold text-white/80">Eventalogy Studio</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAutoCycle((v) => !v)}
                        aria-label={autoCycle ? "Pause preview animation" : "Play preview animation"}
                        title={autoCycle ? "Pause preview" : "Auto-play preview"}
                        className="flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white/80 transition hover:border-accent hover:text-accent"
                      >
                        {autoCycle ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                      </button>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                        Live plan
                      </span>
                    </div>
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
                        onClick={() => {
                          setPreviewTab(key);
                          setAutoCycle(false);
                        }}
                        className={`relative flex-1 rounded-lg px-3 py-2 text-[11px] font-bold transition-colors ${
                          previewTab === key
                            ? "text-ink"
                            : "text-white/60 hover:text-white"
                        }`}
                      >
                        {previewTab === key && (
                          <motion.span
                            layoutId="studioPreviewTab"
                            transition={{ type: "spring", stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-lg bg-white shadow-sm"
                          />
                        )}
                        <span className="relative z-10">{label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="mt-4 min-h-[190px]">
                    <AnimatePresence mode="wait">
                    {previewTab === "plan" && (
                      <motion.div
                        key="plan"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                        className="space-y-3"
                      >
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
                              <Sparkles className="h-3.5 w-3.5" /> Sample plan preview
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
                      </motion.div>
                    )}

                    {previewTab === "venues" && (
                      <motion.div
                        key="venues"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                        className="space-y-2.5"
                      >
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
                      </motion.div>
                    )}

                    {previewTab === "budget" && (
                      <motion.div
                        key="budget"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                        className="space-y-3.5"
                      >
                        {[
                          { label: "Venue & hospitality", pct: 42, color: "bg-accent" },
                          { label: "Stage, sound & lights", pct: 26, color: "bg-brand-goldBright" },
                          { label: "Catering & decor", pct: 22, color: "bg-accent-magenta" },
                          { label: "Buffer & contingency", pct: 10, color: "bg-emerald-400" },
                        ].map((row, idx) => (
                          <div key={row.label}>
                            <div className="flex items-center justify-between text-[11px] font-semibold text-white/70">
                              <span>{row.label}</span>
                              <span className="text-white">{row.pct}%</span>
                            </div>
                            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                              <motion.div
                                initial={{ width: "0%" }}
                                animate={{ width: `${row.pct}%` }}
                                transition={{ duration: 0.65, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                                className={`h-full rounded-full ${row.color}`}
                              />
                            </div>
                          </div>
                        ))}
                        <p className="pt-1 text-[10px] text-white/45">
                          Escrow milestones: 25% booking · 50% production · 25% event day
                        </p>
                      </motion.div>
                    )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Live stats strip with rolling counters */}
        <Reveal className="relative mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-3 rounded-[1.6rem] border border-ink/10 bg-white p-4 shadow-soft sm:gap-4 lg:grid-cols-4 lg:p-6">
            {[
              { node: <CountUpNumber value={counts.venues} fallback={statVenues} />, label: "Verified venues listed", icon: Building2 },
              { node: <CountUpNumber value={counts.vendors} fallback={statVendors} />, label: "Production partners", icon: Users },
              { node: <CountUpNumber value={counts.locations} fallback={statLocations} />, label: "Cities & regions", icon: MapPin },
              { node: "25/50/25", label: "Milestone escrow", icon: ShieldCheck },
            ].map((stat) => (
              <div key={stat.label} className="flex items-center gap-3 rounded-xl p-2 sm:gap-4 sm:p-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-background text-accent-dark sm:h-12 sm:w-12">
                  <stat.icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-display text-xl font-extrabold tracking-tight text-textPrimary sm:text-2xl">
                    {stat.node}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-textSecondary sm:text-xs">
                    {stat.label}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Reveal>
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
                  {partner.src && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={partner.src}
                      alt={partner.name}
                      loading="lazy"
                      className="max-h-9 max-w-[122px] object-contain mix-blend-multiply"
                    />
                  )}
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

          {/* Balanced 2x2 grid for event hosts */}
          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* 1. Guided planner & safe layouts */}
            <div className="flex flex-col justify-between rounded-[1.8rem] border border-ink/10 bg-white p-7 shadow-sm">
              <div>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-goldLight text-brand-goldDark">
                  <ReceiptText className="h-5 w-5" />
                </span>
                <h3 className="mt-5 font-display text-xl font-bold tracking-tight text-textPrimary">
                  Guided Planner &amp; Safe Layouts
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-textSecondary">
                  Turn your date, city, guests and budget into an itinerary, category budget split
                  and floorplan safety checks before you commit.
                </p>
              </div>
              <div className="mt-6 space-y-2 rounded-2xl border border-borderLight bg-background p-4">
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-textSecondary">Category budget</span>
                  <span className="text-textPrimary">100% mapped</span>
                </div>
                <div className="flex h-2 overflow-hidden rounded-full bg-surfaceElevated">
                  <AnimatedBar width="42%" className="h-full bg-accent" delay={0.1} />
                  <AnimatedBar width="26%" className="h-full bg-brand-goldBright" delay={0.22} />
                  <AnimatedBar width="22%" className="h-full bg-accent-magenta" delay={0.34} />
                  <AnimatedBar width="10%" className="h-full bg-emerald-500" delay={0.46} />
                </div>
                <p className="flex items-center gap-1.5 pt-1 text-[11px] font-semibold text-emerald-700">
                  <FileCheck2 className="h-3.5 w-3.5" /> Exit width &amp; capacity check passed
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProofModal("breakdown")}
                className="mt-5 inline-flex items-center gap-1.5 self-start text-xs font-bold text-accent-dark transition hover:text-textPrimary"
              >
                <span>See sample breakdown</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* 2. Verified marketplace */}
            <div className="flex flex-col justify-between rounded-[1.8rem] border border-ink/10 bg-white p-7 shadow-sm">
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
              <Link
                href="/browse"
                className="mt-5 inline-flex items-center gap-1.5 self-start text-xs font-bold text-accent-dark transition hover:text-textPrimary"
              >
                <span>Browse verified catalog</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* 3. Milestone escrow */}
            <div className="flex flex-col justify-between rounded-[1.8rem] border border-ink/10 bg-brand-goldLight p-7 shadow-sm">
              <div>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-accent-dark">
                  <LockKeyhole className="h-5 w-5" />
                </span>
                <h3 className="mt-5 font-display text-xl font-bold tracking-tight text-textPrimary">
                  Milestone Escrow
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-textSecondary">
                  Money moves only when work moves — 25% booking, 50% production, 25% event day.
                </p>
              </div>
              <div className="mt-6 flex items-center gap-2">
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
              <button
                type="button"
                onClick={() => setProofModal("escrow")}
                className="mt-5 inline-flex items-center gap-1.5 self-start text-xs font-bold text-accent-dark transition hover:text-textPrimary"
              >
                <span>Preview escrow flow</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* 4. Dedicated coordinator */}
            <div className="flex flex-col justify-between rounded-[1.8rem] border border-ink/10 bg-white p-7 shadow-sm">
              <div>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-light text-accent-dark">
                  <UserCheck className="h-5 w-5" />
                </span>
                <h3 className="mt-5 font-display text-xl font-bold tracking-tight text-textPrimary">
                  Dedicated Coordinator
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-textSecondary">
                  A trained coordinator on-site to oversee vendors, arrivals, checklists, technical
                  riders and D-day execution.
                </p>
              </div>
              <div className="mt-6 grid grid-cols-1 gap-2 rounded-2xl bg-background p-4 sm:grid-cols-3">
                {["Vendor check-in", "Stage & sound check", "Guest flow & exits"].map((task) => (
                  <p key={task} className="flex items-center gap-2 text-xs font-semibold text-textPrimary">
                    <ClipboardList className="h-3.5 w-3.5 shrink-0 text-accent" />
                    {task}
                  </p>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setProofModal("checklist")}
                className="mt-5 inline-flex items-center gap-1.5 self-start text-xs font-bold text-accent-dark transition hover:text-textPrimary"
              >
                <span>Try sample D-day checklist</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Slim developer integration strip — preserves MCP & connectors cleanly */}
          <div className="mt-5 flex flex-col items-start justify-between gap-3 rounded-2xl border border-ink/10 bg-ink px-5 py-4 text-white sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-accent">
                <Layers className="h-4 w-4" />
              </span>
              <p className="text-xs text-white/80 sm:text-sm">
                <span className="font-bold text-white">For teams &amp; builders:</span> Connect
                supported tools via the Eventalogy MCP Server &amp; scoped Studio Connectors.
              </p>
            </div>
            <Link
              href="/releases"
              className="inline-flex shrink-0 items-center gap-1.5 text-xs font-bold text-accent transition hover:text-white"
            >
              <span>Releases &amp; MCP docs</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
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
            <motion.div
              initial={{ scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 1.0, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: "left" }}
              className="pointer-events-none absolute left-0 right-0 top-6 hidden border-t border-dashed border-accent/50 lg:block"
            />
            {STEPS.map((step, idx) => (
              <Reveal key={step.n} delay={idx * 0.09} className="relative flex flex-col">
              <div
                className="relative flex h-full flex-col rounded-2xl border border-borderLight bg-background p-5 transition duration-300 hover:-translate-y-1 hover:border-accent/60 hover:shadow-soft"
              >
                <span className="relative z-10 flex h-11 w-11 items-center justify-center rounded-full bg-ink font-display text-xs font-extrabold text-white ring-4 ring-surface">
                  {step.n}
                </span>
                <h3 className="mt-4 font-display text-base font-bold tracking-tight text-textPrimary">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-textSecondary">{step.body}</p>
              </div>
              </Reveal>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-borderLight bg-background px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-goldLight text-accent-dark">
                <Mail className="h-4 w-4" />
              </span>
              <p className="text-xs text-textSecondary sm:text-sm">
                <span className="font-bold text-textPrimary">Curious how vendor outreach looks?</span>{" "}
                Preview structured sample threads for venues, AV riders and escrow terms.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOutreachOpen(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-bold text-white transition hover:bg-accent-dark"
            >
              <span>Read sample outreach</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* ================= COMPARISON: OLD WAY VS EVENTALOGY ================= */}
      <section className="relative overflow-hidden border-b border-ink/10 bg-surface py-16 lg:py-24">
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

          {/* Visual Before/After Benchmark Bars (honest qualitative comparison) */}
          <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2">
            {[
              {
                title: "Shortlisting & quote clarity",
                oldLabel: "Old way · Scattered calls & PDFs",
                oldWidth: "92%",
                newLabel: "Eventalogy · One verified catalog",
                newWidth: "24%",
              },
              {
                title: "Payments & event-day tracking",
                oldLabel: "Old way · Separate advances & manual chasing",
                oldWidth: "88%",
                newLabel: "Eventalogy · 25/50/25 escrow + live checklist",
                newWidth: "28%",
              },
            ].map((bar) => (
              <div
                key={bar.title}
                className="rounded-[1.4rem] border border-ink/10 bg-background p-5 sm:p-6"
              >
                <p className="font-display text-sm font-bold text-textPrimary">{bar.title}</p>
                <div className="mt-4 space-y-3">
                  <div>
                    <div className="flex items-baseline justify-between gap-3 text-xs text-textSecondary">
                      <span className="min-w-0">{bar.oldLabel}</span>
                      <span className="shrink-0 font-semibold text-textMuted">High effort</span>
                    </div>
                    <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white">
                      <AnimatedBar width={bar.oldWidth} className="h-full rounded-full bg-slate-300" delay={0.1} />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-baseline justify-between gap-3 text-xs font-semibold text-textPrimary">
                      <span className="min-w-0">{bar.newLabel}</span>
                      <span className="shrink-0 text-emerald-700">Streamlined</span>
                    </div>
                    <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white">
                      <AnimatedBar width={bar.newWidth} className="h-full rounded-full bg-accent" delay={0.28} />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 overflow-hidden rounded-[1.6rem] border border-ink/10 bg-white shadow-soft">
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

      {/* ================= VISUAL PLANNING CHARTS (DONUT + ESCROW CURVE) ================= */}
      <EventVisuals />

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

          {/* Live Catalog Proportional Mix Bar (real API numbers) */}
          {counts.venues + counts.vendors > 0 && (
            <div className="mt-6 rounded-2xl border border-ink/10 bg-white px-5 py-4 shadow-soft">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                <span className="text-textPrimary">
                  Live supply mix · {(counts.venues + counts.vendors).toLocaleString("en-IN")} listings
                </span>
                <div className="flex flex-wrap items-center gap-4 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-textSecondary">
                    <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                    Venues{" "}
                    <strong className="text-textPrimary">
                      {Math.round((counts.venues / (counts.venues + counts.vendors)) * 100)}%
                    </strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-textSecondary">
                    <span className="h-2.5 w-2.5 rounded-full bg-ink" />
                    Partners{" "}
                    <strong className="text-textPrimary">
                      {Math.round((counts.vendors / (counts.venues + counts.vendors)) * 100)}%
                    </strong>
                  </span>
                </div>
              </div>
              <div className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-surfaceElevated">
                <div
                  className="h-full shrink-0 bg-accent transition-all duration-700"
                  style={{ width: `${Math.round((counts.venues / (counts.venues + counts.vendors)) * 100)}%` }}
                />
                <div className="h-full flex-1 bg-ink" />
              </div>
            </div>
          )}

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
            <div className="mt-8 flex flex-col items-center justify-between gap-4 rounded-2xl border border-borderLight bg-white px-6 py-5 sm:flex-row">
              <p className="text-sm text-textSecondary">
                Live listings couldn&apos;t load right now — browse the full catalog to view venues
                and partners.
              </p>
              <Link
                href="/browse"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white transition hover:bg-accent-dark"
              >
                <span>Open catalog</span>
                <ArrowRight className="h-3.5 w-3.5" />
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
            <div className="mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:grid md:grid-cols-2 md:gap-5 md:overflow-visible md:pb-0 lg:grid-cols-3">
              {venues.slice(0, 3).map((venue) => (
                <Link
                  key={venue.id}
                  href={`/browse/${venue.id}`}
                  className="card-lift group flex w-[82%] shrink-0 snap-start flex-col overflow-hidden rounded-[1.4rem] border border-ink/10 bg-white md:w-auto"
                >
                  <div className="relative h-44 w-full overflow-hidden bg-surfaceElevated">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={venue.image}
                      alt={venue.name}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute left-3 top-3 rounded-full bg-ink/90 px-2.5 py-1 text-[10px] font-bold text-white">
                      {venue.spaceType}
                    </span>
                    {venue.verified && (
                      <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-emerald-700 shadow-sm">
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
                  className="card-lift group flex w-[82%] shrink-0 snap-start flex-col overflow-hidden rounded-[1.4rem] border border-ink/10 bg-white md:w-auto"
                >
                  <div className="relative h-32 w-full overflow-hidden bg-surfaceElevated">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={vendor.image}
                      alt={vendor.name}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute left-3 top-3 rounded-full bg-ink/90 px-2.5 py-1 text-[10px] font-bold text-white">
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
            {USE_CASES.map((item, idx) => (
              <Reveal key={item.title} delay={idx * 0.07} className="flex">
              <div
                className={`card-lift flex w-full flex-col justify-between rounded-[1.6rem] border border-ink/10 bg-gradient-to-br ${item.tint} p-6`}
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
              </Reveal>
            ))}
          </div>

          {/* Role-based quick paths ("Who Eventalogy is built for") */}
          <div className="mt-10 border-t border-borderLight pt-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-textMuted">
              Built for every team
            </p>
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              {[
                { label: "Families & Weddings", note: "One plan & escrow", href: "/app" },
                { label: "Corporate & HR", note: "Offsites & summits", href: "/browse?tab=venues" },
                { label: "Campus & Govt", note: "Audited execution", href: "/services" },
                { label: "Event Agencies", note: "Verified supply", href: "/browse?tab=vendors" },
                { label: "Venues & Vendors", note: "List your inventory", href: "/partner" },
              ].map((role) => (
                <Link
                  key={role.label}
                  href={role.href}
                  className="group flex items-center justify-between gap-2 rounded-2xl border border-borderLight bg-background px-4 py-3.5 transition hover:border-accent hover:bg-white"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-textPrimary group-hover:text-accent-dark">
                      {role.label}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-textMuted">{role.note}</p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-textMuted transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent-dark" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ================= PAST WORK / TRACTION ================= */}
      <section className="relative overflow-hidden bg-ink py-16 text-white lg:py-24">
        <div className="pointer-events-none absolute inset-0 tech-grid-dark opacity-50" />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle 340px at 6% 18%, rgba(212,175,55,0.20) 0%, transparent 72%), radial-gradient(circle 340px at 94% 90%, rgba(197,155,39,0.16) 0%, transparent 72%)",
          }}
        />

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

          <div className="mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:grid md:grid-cols-2 md:gap-5 md:overflow-visible md:pb-0 lg:grid-cols-3">
            {PAST_EVENTS.map((event, index) => (
              <Reveal key={event.title} delay={index * 0.06} className="flex w-[82%] shrink-0 snap-start md:w-auto">
              <button
                type="button"
                onClick={() => setSelectedEvent(event)}
                className="card-lift group relative flex w-full flex-col overflow-hidden rounded-[1.6rem] border border-white/10 bg-white/[0.06] text-left transition hover:border-accent/60"
              >
                <div className="relative h-44 w-full overflow-hidden bg-ink-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={event.image}
                    alt={event.title}
                    loading="lazy"
                    className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/20 to-transparent" />
                  <span className="absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-ink/85 text-brand-goldBright">
                    <event.icon className="h-5 w-5" />
                  </span>
                  <span className="absolute right-4 top-4 rounded-full border border-white/15 bg-ink/85 px-2.5 py-1 font-mono text-xs font-bold text-white">
                    0{index + 1}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-display text-lg font-bold tracking-tight text-white">
                    {event.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/60">{event.detail}</p>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
                    <div className="flex flex-wrap gap-1.5">
                      {event.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[10px] font-semibold text-white/70"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-accent opacity-80 transition group-hover:opacity-100">
                      View scope <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </button>
              </Reveal>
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

      {/* ================= TIMELINE, FORMAT SPOTLIGHT & TRUST FAQ ================= */}
      <TrustExtras />

      {/* ================= CLOSING CTA ================= */}
      <section className="bg-background py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-[2.2rem] border border-ink/10 bg-white p-7 shadow-card sm:p-10 lg:p-14">
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "radial-gradient(circle 300px at 90% 8%, rgba(212,175,55,0.16) 0%, transparent 72%), radial-gradient(circle 280px at 14% 96%, rgba(197,155,39,0.12) 0%, transparent 72%)",
              }}
            />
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

      {/* Interactive Proof Modals */}
      <ProofModals open={proofModal} onClose={() => setProofModal(null)} />
      <OutreachInboxModal open={outreachOpen} onClose={() => setOutreachOpen(false)} />

      {/* Past-work Case-Study Scope Modal */}
      <AnimatePresence>
      {selectedEvent && (
        <motion.div
          role="dialog"
          aria-modal="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setSelectedEvent(null)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-[1.8rem] border border-white/15 bg-ink text-white shadow-card"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedEvent(null)}
              aria-label="Close case study"
              className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-ink/80 text-white backdrop-blur transition hover:border-accent hover:text-accent"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="relative h-60 w-full overflow-hidden sm:h-72">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selectedEvent.image}
                alt={selectedEvent.title}
                className="h-full w-full object-cover object-top"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/25 to-transparent" />
              <div className="absolute bottom-5 left-6 right-6 flex flex-wrap gap-2">
                {selectedEvent.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-accent/40 bg-ink/75 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-brand-goldBright backdrop-blur"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
            <div className="p-6 sm:p-8">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
                Proven on ground
              </p>
              <h3 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                {selectedEvent.title}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-white/75">{selectedEvent.detail}</p>
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
                <span className="inline-flex items-center gap-1.5 text-xs text-white/60">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  Eventalogy operations &amp; production scope
                </span>
                <Link
                  href={`/app?brief=${encodeURIComponent(`An event similar to ${selectedEvent.title}`)}`}
                  onClick={() => setSelectedEvent(null)}
                  className="gradient-cta inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-bold text-white"
                >
                  Plan a similar event <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}
