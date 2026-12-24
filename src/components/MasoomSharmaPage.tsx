"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarPlus,
  Download,
  ExternalLink,
  Mail,
  MapPin,
  Maximize2,
  Minus,
  Phone,
  Plus,
  X,
} from "lucide-react";

const BOOKING_URL = "https://www.eventloops.in/masoom-sharma/book/tickets?p=raipur";
const EVENT_ISO = "2026-12-26T18:00:00+05:30";
const VENUE_NAME = "Hotel Hukam's Lalit Mahal";
const VENUE_FULL_ADDRESS =
  "HOTEL HUKAM'S LALIT MAHAL RAIPUR, New Raipur Interchange, Mumbai - Kolkata Hwy, Serikhedi, Raipur, Chhattisgarh 492012";
const MAPS_QUERY = encodeURIComponent(VENUE_FULL_ADDRESS);
const MAPS_LINK = `https://www.google.com/maps/search/?api=1&query=${MAPS_QUERY}`;
const MAPS_EMBED = `https://maps.google.com/maps?q=${MAPS_QUERY}&t=&z=14&ie=UTF8&iwloc=&output=embed`;

const PASSES = [
  {
    id: "vip",
    name: "VIP",
    phase: "Phase 1",
    price: "₹1,299",
    zone: "MAIN ARENA",
    remaining: "760 left",
    line: "Full concert access for 1 guest, with bars and food counters.",
    perks: ["Main entry gate", "2 bars & 2 food counters", "Standing arena"],
  },
  {
    id: "fan-pit",
    name: "Fan Pit",
    phase: "Phase 1",
    price: "₹1,799",
    zone: "RAMP SIDE",
    remaining: "860 left",
    line: "Front standing right beside the 40 ft stage ramp for 1 guest.",
    perks: ["Dedicated Fan Pit gate", "Both sides of 40 ft ramp", "Closest standing view"],
    featured: true,
  },
];

const TABLES = [
  {
    id: "vvip",
    name: "VVIP Table",
    badge: "T6–T10 · Front Lounge",
    price: "₹1,50,000",
    perGuest: "From ₹12,500 / guest",
    guests: "10–12 guests",
    status: "9 left",
    signature: true,
    chips: ["2 Premium Whiskeys", "12 Beers", "Unlimited Starters"],
    inclusions: [
      "2 Bottles Premium Whiskey (Blue Label or Gold Label)",
      "1 Bottle Vodka / Rum (Absolut or Bacardi)",
      "1 Bottle Gin (Bombay Sapphire or Premium)",
      "12 Beers",
      "Unlimited Starters (Chana Roast, Paneer & more)",
      "Red Bull, Tonic, Soft Drinks & Water",
    ],
  },
  {
    id: "vip-table",
    name: "VIP Table",
    badge: "T1–T5 · Lounge Seating",
    price: "₹1,00,000",
    perGuest: "₹12,500 / guest",
    guests: "8 guests",
    status: "10 left",
    chips: ["Gold + Double Black", "10 Beers", "Unlimited Starters"],
    inclusions: [
      "1 Bottle Premium Whiskey (Gold Label)",
      "1 Bottle Whiskey (Double Black)",
      "1 Bottle Vodka / Rum (Absolut or Bacardi)",
      "10 Beers",
      "Unlimited Starters",
      "Red Bull, Tonic, Soft Drinks & Water",
    ],
  },
  {
    id: "gold",
    name: "Gold Table",
    badge: "T11–T16 · Seated",
    price: "₹60,000",
    perGuest: "₹10,000 / guest",
    guests: "6 guests",
    status: "11 left",
    chips: ["Double Black + Spirit", "8 Beers", "Table Service"],
    inclusions: [
      "1 Bottle Whiskey (Double Black)",
      "1 Bottle Vodka / Rum / Gin",
      "8 Beers",
      "Unlimited Starters",
      "Red Bull, Tonic, Soft Drinks & Water",
      "Dedicated Table Service",
    ],
  },
  {
    id: "silver",
    name: "Silver Table",
    badge: "Standing Lounge",
    price: "₹30,000",
    perGuest: "₹7,500 / guest",
    guests: "4 guests",
    status: "7 left",
    chips: ["1 Bottle Spirit", "6 Beers", "4 Wristbands"],
    inclusions: [
      "1 Bottle Whiskey / Vodka / Gin / Rum",
      "6 Beers",
      "Limited Starters",
      "Red Bull, Tonic, Soft Drinks & Water",
      "Wristband Entry for 4 Guests",
    ],
  },
];

interface ArenaZone {
  id: string;
  num: string;
  label: string;
  category: string;
  price: string;
  subPrice: string;
  gate: string;
  note: string;
  highlights: string[];
  ctaLabel: string;
  ctaHref: string;
  pin: { top: string; left: string };
  zoom: number;
}

const ARENA_ZONES: ArenaZone[] = [
  {
    id: "fanpit",
    num: "1",
    label: "Fan Pit",
    category: "Standing · Closest View",
    price: "₹1,799",
    subPrice: "1 guest · 860 left",
    gate: "Dedicated Fan Pit Entry",
    note: "Right beside both sides of the 40 ft stage ramp and 100 ft console lane.",
    highlights: ["Closest standing sightline", "Left & right ramp pockets", "Fast separate gate"],
    ctaLabel: "Book Fan Pit on EventLoops",
    ctaHref: BOOKING_URL,
    pin: { top: "43%", left: "37%" },
    zoom: 1.42,
  },
  {
    id: "vip-arena",
    num: "2",
    label: "VIP Arena",
    category: "Standing · Best Value",
    price: "₹1,299",
    subPrice: "1 guest · 760 left",
    gate: "Main Entry Gate",
    note: "Full main floor facing the stage with direct access to both bars and food counters.",
    highlights: ["2 bars & 2 food counters", "Open dance & crowd floor", "Full LED screen view"],
    ctaLabel: "Book VIP Pass on EventLoops",
    ctaHref: BOOKING_URL,
    pin: { top: "71%", left: "50%" },
    zoom: 1.32,
  },
  {
    id: "vvip",
    num: "3",
    label: "VVIP Tables",
    category: "Tables T6–T10 · Front Lounge",
    price: "₹1,50,000",
    subPrice: "10–12 guests · From ₹12,500/head",
    gate: "Separate Outside Table Entry",
    note: "Prime inner lounge row right along the Fan Pit flank with maximum comfort and spirits.",
    highlights: ["2 Premium Whiskeys + 2 Spirits", "12 Beers & Unlimited Starters", "9 tables left"],
    ctaLabel: "Book VVIP Table on EventLoops",
    ctaHref: BOOKING_URL,
    pin: { top: "39%", left: "70%" },
    zoom: 1.55,
  },
  {
    id: "vip-table",
    num: "4",
    label: "VIP Tables",
    category: "Tables T1–T5 · Lounge",
    price: "₹1,00,000",
    subPrice: "8 guests · ₹12,500/head",
    gate: "Separate Table Entry",
    note: "Elevated lounge seating inside Left & Right Lounges with clear stage angles.",
    highlights: ["Gold Label + Double Black", "10 Beers & Unlimited Starters", "10 tables left"],
    ctaLabel: "Book VIP Table on EventLoops",
    ctaHref: BOOKING_URL,
    pin: { top: "39%", left: "22%" },
    zoom: 1.55,
  },
  {
    id: "gold",
    num: "5",
    label: "Gold Tables",
    category: "Tables T11–T16 · Seated",
    price: "₹60,000",
    subPrice: "6 guests · ₹10,000/head",
    gate: "Table Entry Corridor",
    note: "Outer lounge seated tables with dedicated service and full starter access.",
    highlights: ["Double Black + 1 Spirit", "8 Beers & Unlimited Starters", "Dedicated table service"],
    ctaLabel: "Book Gold Table on EventLoops",
    ctaHref: BOOKING_URL,
    pin: { top: "36%", left: "14%" },
    zoom: 1.6,
  },
  {
    id: "silver",
    num: "6",
    label: "Silver Tables",
    category: "Standing Table · 4 Guests",
    price: "₹30,000",
    subPrice: "4 guests · ₹7,500/head",
    gate: "Table Entry Corridor",
    note: "Compact standing group tables inside the lower lounge wing with wristbands.",
    highlights: ["1 Bottle Spirit + 6 Beers", "Limited Starters & Mixers", "7 tables left"],
    ctaLabel: "Book Silver Table on EventLoops",
    ctaHref: BOOKING_URL,
    pin: { top: "49%", left: "83%" },
    zoom: 1.58,
  },
  {
    id: "stage",
    num: "7",
    label: "Stage & Ramp",
    category: "Production · 60 × 40 FT",
    price: "250 × 300 ft",
    subPrice: "Full arena footprint",
    gate: "Green Room & Backstage",
    note: "Elevated stage with twin LED screens and a 40 ft forward ramp projecting into the Fan Pit.",
    highlights: ["60 × 40 ft main stage", "40 ft forward ramp", "100 ft central console lane"],
    ctaLabel: "View Standing Passes",
    ctaHref: "#passes",
    pin: { top: "22%", left: "50%" },
    zoom: 1.48,
  },
];

const ENTRY_GATES = [
  { gate: "Main Entry", forZone: "VIP Arena (₹1,299)" },
  { gate: "Fan Pit Entry", forZone: "Fan Pit (₹1,799)" },
  { gate: "Table Entry", forZone: "Gold & Silver Tables" },
  { gate: "Separate Outside Entry", forZone: "VVIP & VIP Lounges" },
];

const FAQS = [
  {
    q: "How will I receive my tickets?",
    a: "Digital only — no physical shipping. Completing checkout on EventLoops gives you an instant booking reference and email confirmation. Carry it with a valid photo ID.",
  },
  {
    q: "When do gates open?",
    a: "Saturday, 26 December 2026 at 6:00 PM IST. The show runs until 10:00 PM IST.",
  },
  {
    q: "How do I book lounge tables?",
    a: "Book online via EventLoops with any Book button, or call JM Events at 94062 51814 / jmevents1508@gmail.com for offline reservations.",
  },
  {
    q: "What is the refund and entry policy?",
    a: "Valid only for this date, time, and venue. Admission may be refused for invalid/duplicated tickets, prohibited items, or misconduct (no refund for removal). Cancellation/postponement refunds follow the organizer's policy; jurisdiction is Kanker, Chhattisgarh.",
  },
  {
    q: "Convenience fees or age limit?",
    a: "No convenience fee is added on the ticket selection step. No specific age limit is listed — call 94062 51814 if bringing minors.",
  },
];

function Reveal({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div ref={ref} className={`ms-reveal ${visible ? "is-visible" : ""} ${className}`}>
      {children}
    </div>
  );
}

function downloadIcs() {
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Eventalogy//Masoom Sharma Live//EN",
    "BEGIN:VEVENT",
    "UID:masoom-sharma-raipur-2026@eventalogy",
    "DTSTAMP:20261224T120000Z",
    "DTSTART:20261226T123000Z",
    "DTEND:20261226T163000Z",
    "SUMMARY:Masoom Sharma Live in Raipur — FIRST Edition",
    `LOCATION:${VENUE_FULL_ADDRESS}`,
    `DESCRIPTION:JM Events presents FIRST: Masoom Sharma Live at Hotel Hukam's Lalit Mahal Raipur. Gates open 6:00 PM IST. Tickets: ${BOOKING_URL} | Queries: 94062 51814`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "masoom-sharma-live-raipur-26-dec-2026.ics";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function downloadPassPng(name: string, tier: (typeof PASSES)[number]) {
  const w = 1080;
  const h = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const displayName = (name.trim() || "YOUR NAME").toUpperCase().slice(0, 22);
  ctx.fillStyle = "#141212";
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = tier.id === "fan-pit" ? "#B91C2C" : "#1F1B1B";
  ctx.fillRect(64, 64, w - 128, 350);

  ctx.strokeStyle = "rgba(184, 146, 47, 0.7)";
  ctx.lineWidth = 3;
  ctx.strokeRect(64, 64, w - 128, h - 128);

  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ctx.font = "600 25px sans-serif";
  ctx.fillText("JM EVENTS  ·  FIRST EDITION  ·  RAIPUR", 112, 138);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 92px Georgia, serif";
  ctx.fillText("Masoom Sharma", 112, 260);

  ctx.fillStyle = "#F5EDE3";
  ctx.font = "italic 40px Georgia, serif";
  ctx.fillText("Live in Raipur", 112, 330);

  ctx.fillStyle = "#9C9288";
  ctx.font = "600 22px sans-serif";
  ctx.fillText("PREVIEW PASS HOLDER", 112, 520);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 72px sans-serif";
  ctx.fillText(displayName, 112, 608);

  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(112, 672);
  ctx.lineTo(w - 112, 672);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#D4AF5A";
  ctx.font = "700 22px sans-serif";
  ctx.fillText("ZONE", 112, 748);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 62px sans-serif";
  ctx.fillText(tier.zone, 112, 822);
  ctx.fillStyle = "#F0606D";
  ctx.font = "700 54px sans-serif";
  ctx.fillText(tier.price, 112, 896);

  ctx.fillStyle = "#9C9288";
  ctx.font = "600 20px sans-serif";
  ctx.fillText("DATE & TIME", 112, 990);
  ctx.fillText("VENUE", 480, 990);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "600 31px sans-serif";
  ctx.fillText("Sat, 26 Dec 2026 · 6 PM", 112, 1038);
  ctx.fillText("Lalit Mahal, Raipur", 480, 1038);

  let bx = 112;
  const pattern = [6, 4, 3, 6, 8, 4, 2, 5, 10, 4, 3, 7, 5, 3, 8, 6];
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  let pi = 0;
  while (bx < w - 120) {
    const bw = pattern[pi % pattern.length];
    if (pi % 2 === 0) ctx.fillRect(bx, 1126, bw, 56);
    bx += bw + 4;
    pi++;
  }

  ctx.fillStyle = "rgba(255,255,255,0.48)";
  ctx.font = "500 20px sans-serif";
  ctx.fillText("PREVIEW CARD ONLY · OFFICIAL TICKETS ON EVENTLOOPS.IN", 112, 1234);

  const link = document.createElement("a");
  link.download = `masoom-sharma-pass-${displayName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export default function MasoomSharmaPage() {
  const [frontCard, setFrontCard] = useState<"poster" | "map">("poster");
  const [openTable, setOpenTable] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [activeZone, setActiveZone] = useState<string>("fanpit");
  const [showHotspots, setShowHotspots] = useState(true);
  const [zoomActive, setZoomActive] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  const [showPassMaker, setShowPassMaker] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [previewTierId, setPreviewTierId] = useState("fan-pit");
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null);
  const [progress, setProgress] = useState(0);
  const pillsRef = useRef<HTMLDivElement>(null);
  const [pillFade, setPillFade] = useState({ left: false, right: true });
  const [timeLeft, setTimeLeft] = useState<{ d: number; h: number; m: number; live: boolean } | null>(
    null
  );

  useEffect(() => {
    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        const y = window.scrollY;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        setProgress(max > 0 ? Math.min(1, y / max) : 0);
        rafId = 0;
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    const target = new Date(EVENT_ISO).getTime();
    const tick = () => {
      const diff = target - Date.now();
      if (diff <= 0) {
        setTimeLeft({ d: 0, h: 0, m: 0, live: true });
        return;
      }
      setTimeLeft({
        d: Math.floor(diff / 86400000),
        h: Math.floor((diff % 86400000) / 3600000),
        m: Math.floor((diff % 3600000) / 60000),
        live: false,
      });
    };
    tick();
    const id = setInterval(tick, 15000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const el = pillsRef.current;
    if (!el) return;
    const syncFade = () => {
      setPillFade({
        left: el.scrollLeft > 4,
        right: el.scrollLeft < el.scrollWidth - el.clientWidth - 4,
      });
    };
    syncFade();
    el.addEventListener("scroll", syncFade, { passive: true });
    window.addEventListener("resize", syncFade);
    return () => {
      el.removeEventListener("scroll", syncFade);
      window.removeEventListener("resize", syncFade);
    };
  }, [isDesktop]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const currentZone = ARENA_ZONES.find((z) => z.id === activeZone) ?? ARENA_ZONES[0];
  const previewTier = PASSES.find((p) => p.id === previewTierId) ?? PASSES[1];
  const pinX = parseFloat(currentZone.pin.left);
  const pinY = parseFloat(currentZone.pin.top);
  const effectiveZoom = isDesktop && zoomActive;
  const mapZoom = effectiveZoom ? currentZone.zoom : 1;
  // Pure GPU fixed-origin (50% 50%) cinema pan on desktop only — static on mobile/tablet!
  const maxPan = effectiveZoom ? 50 * (1 - 1 / mapZoom) : 0;
  const panX = effectiveZoom ? Math.max(-maxPan, Math.min(maxPan, (50 - pinX) * 0.9)) : 0;
  const panY = effectiveZoom ? Math.max(-maxPan, Math.min(maxPan, (50 - pinY) * 0.9)) : 0;

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#141212]">
      {/* ─── SUBTLE 2px GPU PROGRESS LINE ─── */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] bg-transparent">
        <div
          className="h-full w-full origin-left bg-[#B91C2C] will-change-transform"
          style={{ transform: `scaleX(${progress})` }}
        />
      </div>

      {/* ─── REFINED GLASS NAVBAR ─── */}
      <header className="sticky top-0 z-40 border-b border-[#141212]/[0.07] bg-[#FAF8F5]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6C655D] transition hover:text-[#141212]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Eventalogy</span>
            </Link>
            <span className="hidden h-4 w-px bg-[#141212]/15 sm:inline-block" />
            <a href="#top" className="ms-serif-display text-base font-semibold tracking-tight text-[#141212]">
              Masoom Sharma
            </a>
          </div>

          <nav className="hidden items-center gap-7 text-xs font-medium text-[#6C655D] md:flex">
            <a href="#passes" className="transition hover:text-[#141212]">
              Passes
            </a>
            <a href="#tables" className="transition hover:text-[#141212]">
              Tables
            </a>
            <a href="#arena" className="transition hover:text-[#141212]">
              Arena
            </a>
            <a href="#venue" className="transition hover:text-[#141212]">
              Venue
            </a>
            <a href="#faq" className="transition hover:text-[#141212]">
              FAQ
            </a>
          </nav>

          <a
            href={BOOKING_URL}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#141212] px-5 py-2 text-xs font-medium text-[#FAF8F5] transition hover:bg-[#B91C2C]"
          >
            Book Tickets
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </header>

      {/* ─── 2-COLUMN LUXURY HERO WITH INTERACTIVE LAYERED POSTER STACK ─── */}
      <section id="top" className="relative overflow-hidden px-5 pb-20 pt-10 sm:px-8 sm:pb-24 sm:pt-14 lg:pt-16">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.08fr_0.92fr] lg:gap-16">
          {/* Left Typography */}
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#B91C2C]/20 bg-[#B91C2C]/[0.06] px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A21624]">
              JM Events &middot; First Edition &middot; Raipur
            </div>

            <h1 className="ms-serif-display mt-6 text-[clamp(3.3rem,7.2vw,5.6rem)] font-semibold leading-[0.95] tracking-[-0.025em] text-[#141212]">
              Masoom
              <span className="block italic text-[#B91C2C]">Sharma</span>
            </h1>

            <p className="mt-5 max-w-md text-base leading-relaxed text-[#575049] sm:text-lg">
              One live night of Haryanvi hits at {VENUE_NAME}. Saturday, 26 December 2026 &middot;
              6:00 PM IST.
            </p>

            {/* Primary Actions */}
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <a
                href={BOOKING_URL}
                className="inline-flex items-center gap-2 rounded-full bg-[#B91C2C] px-7 py-3.5 text-sm font-medium text-white shadow-lg shadow-[#B91C2C]/20 transition hover:bg-[#991522]"
              >
                Book on EventLoops
                <ArrowUpRight className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={downloadIcs}
                className="inline-flex items-center gap-2 rounded-full border border-[#141212]/18 bg-white px-5 py-3.5 text-sm font-medium text-[#141212] transition hover:border-[#141212]"
              >
                <CalendarPlus className="h-4 w-4 text-[#B91C2C]" />
                Save Date
              </button>
            </div>

            {/* Quiet Compact Countdown + Starting Price */}
            <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4 border-t border-[#141212]/10 pt-6">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8A8277]">
                  Starts From
                </div>
                <div className="ms-serif-display text-2xl font-semibold text-[#141212]">₹1,299</div>
              </div>
              <div className="h-8 w-px bg-[#141212]/10" />
              {timeLeft && (
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8A8277]">
                    {timeLeft.live ? "Status" : "Countdown"}
                  </div>
                  <div className="ms-serif-display text-2xl font-semibold text-[#141212]">
                    {timeLeft.live
                      ? "Live Tonight"
                      : `${timeLeft.d}d : ${String(timeLeft.h).padStart(2, "0")}h : ${String(
                          timeLeft.m
                        ).padStart(2, "0")}m`}
                  </div>
                </div>
              )}
              <div className="hidden h-8 w-px bg-[#141212]/10 sm:block" />
              <div className="hidden sm:block">
                <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8A8277]">
                  Capacity
                </div>
                <div className="ms-serif-display text-2xl font-semibold text-[#141212]">2,665</div>
              </div>
            </div>
          </div>

          {/* Right Interactive Layered Poster Stack */}
          <div className="relative mx-auto w-full max-w-[440px] py-4">
            <div className="relative aspect-[4/5] w-full">
              {/* Back Card — 3D Map */}
              <button
                type="button"
                onClick={() =>
                  frontCard === "map"
                    ? setLightbox({ src: "/masoom-sharma/layout-3d.webp", alt: "3D Arena Layout" })
                    : setFrontCard("map")
                }
                className={`absolute inset-0 overflow-hidden rounded-[26px] border border-[#141212]/10 bg-[#141212] transition-all duration-500 ease-out ${
                  frontCard === "map"
                    ? "ms-hero-shadow z-20 rotate-1 scale-100 cursor-zoom-in"
                    : "z-10 -translate-x-5 translate-y-4 -rotate-6 scale-[0.92] opacity-85 hover:-translate-x-6 hover:opacity-100"
                }`}
              >
                <img
                  src="/masoom-sharma/layout-3d.webp"
                  alt="3D Arena Layout"
                  className="h-full w-full object-contain bg-[#141212]"
                />
              </button>

              {/* Front Card — Official Poster */}
              <button
                type="button"
                onClick={() =>
                  frontCard === "poster"
                    ? setLightbox({
                        src: "/masoom-sharma/poster.webp",
                        alt: "Masoom Sharma Live in Raipur Official Poster",
                      })
                    : setFrontCard("poster")
                }
                className={`absolute inset-0 overflow-hidden rounded-[26px] border border-white bg-[#141212] transition-all duration-500 ease-out ${
                  frontCard === "poster"
                    ? "ms-hero-shadow z-20 rotate-1 scale-100 cursor-zoom-in"
                    : "z-10 translate-x-5 translate-y-4 rotate-6 scale-[0.92] opacity-85 hover:translate-x-6 hover:opacity-100"
                }`}
              >
                <img
                  src="/masoom-sharma/poster.webp"
                  alt="Masoom Sharma Live in Raipur Official Poster"
                  className="h-full w-full object-cover object-top"
                />
              </button>
            </div>

            {/* Clean Switch Pills Below Stack */}
            <div className="mt-7 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setFrontCard("poster")}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                  frontCard === "poster"
                    ? "bg-[#141212] text-white"
                    : "bg-white text-[#6C655D] hover:text-[#141212]"
                }`}
              >
                Show Poster
              </button>
              <button
                type="button"
                onClick={() => setFrontCard("map")}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                  frontCard === "map"
                    ? "bg-[#141212] text-white"
                    : "bg-white text-[#6C655D] hover:text-[#141212]"
                }`}
              >
                3D Arena Map
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ─── DRAMATIC OBSIDIAN STATEMENT BAND (Visual Rhythm!) ─── */}
      <section className="bg-[#141212] px-5 py-16 text-[#FAF8F5] sm:px-8 sm:py-20">
        <Reveal>
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-col items-start justify-between gap-8 border-b border-white/12 pb-10 md:flex-row md:items-end">
              <h2 className="ms-serif-display text-3xl font-semibold leading-tight sm:text-5xl">
                Live at Lalit Mahal, Raipur.
              </h2>
              <p className="max-w-xs text-sm leading-relaxed text-white/65">
                250 &times; 300 ft open-air setup at Serikhedi, Raipur.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-2 gap-8 md:grid-cols-4">
              {[
                { value: "250 × 300 ft", label: "Open-air arena" },
                { value: "60 × 40 ft", label: "Stage + twin LEDs" },
                { value: "40 ft", label: "Forward ramp" },
                { value: "4 Gates", label: "2 bars · 2 food counters" },
              ].map((stat) => (
                <div key={stat.label}>
                  <div className="ms-serif-display text-2xl font-semibold text-white sm:text-3xl">
                    {stat.value}
                  </div>
                  <div className="mt-1 text-xs uppercase tracking-[0.14em] text-white/50">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      </section>

      {/* ─── PASSES (Crisp Light vs Obsidian Pair + Optional Custom Pass Maker) ─── */}
      <section id="passes" className="scroll-mt-20 px-5 py-20 sm:px-8 sm:py-24">
        <div className="mx-auto max-w-5xl">
          <Reveal>
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B91C2C]">
                  Standing Admission
                </p>
                <h2 className="ms-serif-display mt-2 text-4xl font-semibold tracking-tight text-[#141212] sm:text-5xl">
                  Choose your pass
                </h2>
              </div>
              <span className="text-xs text-[#787269]">
                Early phases (₹999 / ₹1,299) sold out
              </span>
            </div>
          </Reveal>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {PASSES.map((pass) => (
              <Reveal key={pass.id}>
                <div
                  className={`ms-card-shadow flex h-full flex-col justify-between rounded-[26px] p-8 transition duration-300 hover:-translate-y-1 ${
                    pass.featured
                      ? "border border-[#B8922F]/40 bg-[#141212] text-[#FAF8F5]"
                      : "border border-[#141212]/[0.08] bg-white text-[#141212]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.16em]">
                      <span className={pass.featured ? "text-[#E5A84B]" : "text-[#8A8277]"}>
                        {pass.phase} &middot; {pass.zone}
                      </span>
                      <span className={pass.featured ? "text-[#F07D87]" : "text-[#B91C2C]"}>
                        {pass.remaining}
                      </span>
                    </div>

                    <div className="mt-5 flex items-baseline justify-between gap-4">
                      <h3 className="ms-serif-display text-4xl font-semibold">{pass.name}</h3>
                      <div className="text-3xl font-semibold tracking-tight">{pass.price}</div>
                    </div>

                    <p
                      className={`mt-3 text-sm leading-relaxed ${
                        pass.featured ? "text-white/70" : "text-[#575049]"
                      }`}
                    >
                      {pass.line}
                    </p>

                    <div className="mt-5 flex flex-wrap gap-2">
                      {pass.perks.map((perk) => (
                        <span
                          key={perk}
                          className={`rounded-full px-3 py-1 text-[11px] font-medium ${
                            pass.featured
                              ? "bg-white/10 text-white/85"
                              : "bg-[#FAF8F5] text-[#4A443E]"
                          }`}
                        >
                          {perk}
                        </span>
                      ))}
                    </div>
                  </div>

                  <a
                    href={BOOKING_URL}
                    className={`mt-8 inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-medium transition ${
                      pass.featured
                        ? "bg-[#B91C2C] text-white hover:bg-[#d12233]"
                        : "bg-[#141212] text-[#FAF8F5] hover:bg-[#B91C2C]"
                    }`}
                  >
                    Book {pass.name} on EventLoops
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                </div>
              </Reveal>
            ))}
          </div>

          {/* Sleek Optional Custom Pass Preview Toggle */}
          <div className="mt-8 rounded-[22px] border border-[#141212]/[0.08] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-[#141212]">
                  Want a shareable story card with your name?
                </div>
                <div className="text-xs text-[#787269]">
                  Preview only — official tickets are always booked on EventLoops.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPassMaker((s) => !s)}
                className="rounded-full border border-[#141212]/18 px-5 py-2 text-xs font-medium text-[#141212] transition hover:bg-[#141212] hover:text-white"
              >
                {showPassMaker ? "Hide Preview" : "Create Pass Card"}
              </button>
            </div>

            {showPassMaker && (
              <div className="mt-6 grid items-center gap-6 border-t border-[#141212]/10 pt-6 md:grid-cols-[0.9fr_1.1fr]">
                <div className="space-y-3">
                  <input
                    type="text"
                    maxLength={22}
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Type your name"
                    className="w-full rounded-xl border border-[#141212]/18 bg-[#FAF8F5] px-4 py-3 text-sm font-medium text-[#141212] focus:border-[#B91C2C] focus:outline-none"
                  />
                  <div className="flex gap-2">
                    {PASSES.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPreviewTierId(p.id)}
                        className={`flex-1 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                          previewTierId === p.id
                            ? "border-[#141212] bg-[#141212] text-white"
                            : "border-[#141212]/15 bg-white text-[#575049]"
                        }`}
                      >
                        {p.name} ({p.price})
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadPassPng(guestName, previewTier)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#B91C2C] px-4 py-3 text-xs font-semibold text-white transition hover:bg-[#991522]"
                  >
                    <Download className="h-4 w-4" />
                    Download PNG Story Card
                  </button>
                </div>

                {/* Live Mini Pass */}
                <div className="flex overflow-hidden rounded-2xl bg-[#141212] text-white shadow-xl">
                  <div className="flex-1 p-5">
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.16em] text-white/55">
                      <span className="text-[#E5A84B]">JM Events &middot; Raipur</span>
                      <span>Preview</span>
                    </div>
                    <div className="ms-serif-display mt-3 break-words text-2xl font-semibold">
                      {(guestName.trim() || "Your Name").toUpperCase()}
                    </div>
                    <div className="mt-4 flex items-end justify-between border-t border-white/12 pt-3">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-white/50">
                          {previewTier.zone}
                        </div>
                        <div className="text-xs font-semibold">26 Dec &middot; 6:00 PM</div>
                      </div>
                      <div className="text-lg font-semibold text-[#E5A84B]">{previewTier.price}</div>
                    </div>
                  </div>
                  <div
                    className="flex w-24 shrink-0 flex-col items-center justify-between border-l border-dashed border-white/25 p-3.5"
                    style={{ backgroundColor: previewTier.featured ? "#B91C2C" : "#221E1E" }}
                  >
                    <span className="font-mono text-[9px] tracking-widest text-white/80">
                      DEC 26
                    </span>
                    <div className="ms-barcode" />
                    <span className="text-[9px] font-semibold tracking-widest text-white/85">
                      RPR
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ─── VIP LOUNGE TABLES (Rich 2×2 Showcase Cards) ─── */}
      <section id="tables" className="scroll-mt-20 border-t border-[#141212]/[0.07] bg-white px-5 py-20 sm:px-8 sm:py-24">
        <div className="mx-auto max-w-5xl">
          <Reveal>
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#9A7820]">
                  Hospitality &amp; Bottle Service
                </p>
                <h2 className="ms-serif-display mt-2 text-4xl font-semibold tracking-tight text-[#141212] sm:text-5xl">
                  Lounge Tables
                </h2>
              </div>
              <a
                href="tel:9406251814"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#141212] underline underline-offset-4 hover:text-[#B91C2C]"
              >
                <Phone className="h-3.5 w-3.5" />
                Offline Desk: 94062 51814
              </a>
            </div>
          </Reveal>

          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            {TABLES.map((table) => {
              const isOpen = openTable === table.id;
              return (
                <Reveal key={table.id}>
                  <div
                    className={`ms-card-shadow flex h-full flex-col justify-between rounded-[24px] border p-7 transition ${
                      table.signature
                        ? "border-[#B8922F]/50 bg-gradient-to-br from-[#191513] to-[#121010] text-[#FAF8F5]"
                        : "border-[#141212]/[0.08] bg-[#FAF8F5] text-[#141212]"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span
                          className={`font-semibold uppercase tracking-[0.14em] ${
                            table.signature ? "text-[#E5A84B]" : "text-[#9A7820]"
                          }`}
                        >
                          {table.badge}
                        </span>
                        <span className={table.signature ? "text-white/60" : "text-[#787269]"}>
                          {table.status}
                        </span>
                      </div>

                      <div className="mt-4 flex items-baseline justify-between gap-3">
                        <h3 className="ms-serif-display text-3xl font-semibold">{table.name}</h3>
                        <div className="text-right">
                          <div className="text-xl font-semibold">{table.price}</div>
                          <div
                            className={`text-[11px] font-medium ${
                              table.signature ? "text-[#E5A84B]" : "text-[#B91C2C]"
                            }`}
                          >
                            {table.perGuest}
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {table.chips.map((c) => (
                          <span
                            key={c}
                            className={`rounded-full px-3 py-1 text-[11px] font-medium ${
                              table.signature
                                ? "bg-white/10 text-white/85"
                                : "bg-white text-[#4A443E] border border-[#141212]/[0.06]"
                            }`}
                          >
                            {c}
                          </span>
                        ))}
                      </div>

                      {isOpen && (
                        <ul
                          className={`mt-4 space-y-1.5 border-t pt-4 text-xs ${
                            table.signature
                              ? "border-white/12 text-white/80"
                              : "border-[#141212]/10 text-[#4A443E]"
                          }`}
                        >
                          {table.inclusions.map((inc) => (
                            <li key={inc} className="flex items-start gap-2">
                              <span
                                className={`mt-1.5 h-1 w-1 shrink-0 rounded-full ${
                                  table.signature ? "bg-[#E5A84B]" : "bg-[#B91C2C]"
                                }`}
                              />
                              <span>{inc}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="mt-6 flex items-center gap-2.5 pt-2">
                      <a
                        href={BOOKING_URL}
                        className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold transition ${
                          table.signature
                            ? "bg-[#E5A84B] text-[#141212] hover:bg-[#f0be70]"
                            : "bg-[#141212] text-[#FAF8F5] hover:bg-[#B91C2C]"
                        }`}
                      >
                        Book Table
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => setOpenTable(isOpen ? null : table.id)}
                        className={`rounded-full border px-4 py-2.5 text-xs font-medium transition ${
                          table.signature
                            ? "border-white/25 text-white hover:border-white"
                            : "border-[#141212]/18 bg-white text-[#141212] hover:border-[#141212]"
                        }`}
                      >
                        {isOpen ? "Hide menu" : "Full menu"}
                      </button>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── THE ARENA (Fits Entirely in One Desktop Viewport!) ─── */}
      <section
        id="arena"
        className="scroll-mt-16 bg-[#F2ECE3] px-5 py-14 sm:px-8 lg:flex lg:h-[calc(100svh-4rem)] lg:min-h-[620px] lg:flex-col lg:justify-center lg:py-4"
      >
        <div className="mx-auto flex w-full max-w-6xl flex-col lg:h-full lg:max-h-[760px]">
          {/* Compact Top Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h2 className="ms-serif-display text-3xl font-semibold tracking-tight text-[#141212] sm:text-4xl">
                Pick your spot
              </h2>
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#B91C2C]">
                3D Arena Map
              </span>
            </div>

            <div className="flex items-center gap-2">
              {effectiveZoom && (
                <button
                  type="button"
                  onClick={() => setZoomActive(false)}
                  className="rounded-full bg-[#B91C2C] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#991522]"
                >
                  Reset View
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowHotspots((v) => !v)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  showHotspots
                    ? "bg-[#141212] text-white"
                    : "border border-[#141212]/15 bg-white text-[#575049]"
                }`}
              >
                {showHotspots ? "Hide Pins" : "Show Pins"}
              </button>
              <button
                type="button"
                onClick={() =>
                  setLightbox({
                    src: "/masoom-sharma/layout-3d.webp",
                    alt: "3D Arena & Table Layout — 250 × 300 ft",
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-[#141212]/15 bg-white px-3.5 py-1.5 text-xs font-medium text-[#141212] transition hover:border-[#141212]"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                Full Size
              </button>
            </div>
          </div>

          {/* Compact Zone Selector Pills — inset clean track with soft edge fades on mobile/tablet */}
          <div className="relative mt-3">
            {/* Soft Left Edge Fade (appears only after scrolling right) */}
            <div
              className={`pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-[#F2ECE3] to-transparent transition-opacity duration-200 lg:hidden ${
                pillFade.left ? "opacity-100" : "opacity-0"
              }`}
            />
            {/* Soft Right Edge Fade (hints more pills to swipe) */}
            <div
              className={`pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-[#F2ECE3] to-transparent transition-opacity duration-200 lg:hidden ${
                pillFade.right ? "opacity-100" : "opacity-0"
              }`}
            />

            <div
              ref={pillsRef}
              className="ms-no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto rounded-full px-0.5 py-0.5 lg:flex-wrap lg:overflow-visible lg:px-0"
            >
              {ARENA_ZONES.map((z) => {
                const active = activeZone === z.id;
                return (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => {
                      if (!isDesktop) {
                        setActiveZone(z.id);
                        return;
                      }
                      if (z.id === "fanpit" && activeZone === "fanpit" && !zoomActive) {
                        setZoomActive(true);
                      } else if (z.id === "fanpit" && !zoomActive) {
                        setActiveZone(z.id);
                        setZoomActive(false);
                      } else {
                        setActiveZone(z.id);
                        setZoomActive(z.id !== "fanpit" || zoomActive || activeZone !== "fanpit");
                      }
                    }}
                    className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? "bg-[#B91C2C] text-white shadow-sm"
                        : "bg-white text-[#4A443E] hover:text-[#141212]"
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                        active ? "bg-white text-[#B91C2C]" : "bg-[#141212]/10 text-[#141212]"
                      }`}
                    >
                      {z.num}
                    </span>
                    {z.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2-Column Studio — Silky Fixed-Origin GPU Pan/Zoom on Desktop, Static on Mobile/Tablet */}
          <div className="mt-4 grid min-h-0 flex-1 items-stretch gap-5 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="ms-hero-shadow relative flex w-full items-center justify-center overflow-hidden rounded-[22px] border border-white bg-black lg:min-h-[360px]">
              {/* FIXED transform-origin: 50% 50% so every desktop pan+zoom glides like silk! */}
              <div
                className="relative aspect-[4/5] w-full shrink-0 lg:h-full lg:w-auto lg:max-h-full lg:will-change-transform"
                style={{
                  transformOrigin: "50% 50%",
                  transform: effectiveZoom
                    ? `scale(${mapZoom}) translate3d(${panX}%, ${panY}%, 0)`
                    : "scale(1) translate3d(0%, 0%, 0)",
                  transition: isDesktop
                    ? "transform 950ms cubic-bezier(0.22, 1, 0.36, 1)"
                    : "none",
                }}
              >
                <img
                  src="/masoom-sharma/layout-3d.webp"
                  alt="Masoom Sharma Live 3D Arena Layout"
                  className="block h-full w-full object-contain"
                />

                {showHotspots &&
                  ARENA_ZONES.map((z) => {
                    const active = activeZone === z.id;
                    return (
                      <button
                        key={z.id}
                        type="button"
                        onClick={() => {
                          if (!isDesktop) {
                            setActiveZone(z.id);
                            return;
                          }
                          if (z.id === activeZone && zoomActive) {
                            setZoomActive(false);
                          } else {
                            setActiveZone(z.id);
                            setZoomActive(true);
                          }
                        }}
                        aria-label={`Inspect ${z.label}`}
                        style={{
                          top: z.pin.top,
                          left: z.pin.left,
                          transform: `translate(-50%, -50%) scale(${1 / mapZoom})`,
                          transition: isDesktop
                            ? "transform 950ms cubic-bezier(0.22, 1, 0.36, 1)"
                            : "none",
                        }}
                        className="absolute"
                      >
                        <span
                          className={`relative flex h-6 w-6 items-center justify-center rounded-full border-2 text-[11px] font-bold shadow-lg transition-colors duration-300 sm:h-7 sm:w-7 sm:text-xs ${
                            active
                              ? "border-white bg-[#B91C2C] text-white ring-4 ring-[#B91C2C]/35"
                              : "border-white/90 bg-[#141212]/90 text-white hover:bg-[#B91C2C]"
                          }`}
                        >
                          {z.num}
                        </span>
                      </button>
                    );
                  })}
              </div>

              {/* Subtle floating label showing current view */}
              <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-[#141212]/80 px-3 py-1.5 text-[11px] font-medium text-white backdrop-blur-md">
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#B91C2C] text-[10px] font-bold">
                  {currentZone.num}
                </span>
                <span>
                  {effectiveZoom
                    ? `${currentZone.label} · Zoomed`
                    : `${currentZone.label} · Full Arena`}
                </span>
              </div>
            </div>

            {/* Live Actionable Zone Card — Compact Fit */}
            <div className="ms-card-shadow flex min-h-0 flex-col justify-between rounded-[22px] border border-[#141212]/[0.08] bg-white p-5 sm:p-6">
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold uppercase tracking-[0.14em] text-[#B91C2C]">
                    {currentZone.category}
                  </span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#141212] text-[11px] font-bold text-white">
                    {currentZone.num}
                  </span>
                </div>

                <h3 className="ms-serif-display mt-2 text-2xl font-semibold text-[#141212] sm:text-3xl">
                  {currentZone.label}
                </h3>

                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-xl font-semibold text-[#141212] sm:text-2xl">
                    {currentZone.price}
                  </span>
                  <span className="text-xs text-[#787269]">{currentZone.subPrice}</span>
                </div>

                <p className="mt-2.5 text-[13px] leading-relaxed text-[#575049]">
                  {currentZone.note}
                </p>

                {/* Factual Zone Specs */}
                <div className="mt-4 divide-y divide-[#141212]/10 border-y border-[#141212]/10 text-xs">
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <span className="text-[#787269]">Price / Scale</span>
                    <span className="font-semibold text-[#141212]">{currentZone.price}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <span className="text-[#787269]">Access</span>
                    <span className="font-semibold text-[#141212]">{currentZone.subPrice}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <span className="text-[#787269]">Entry Gate</span>
                    <span className="text-right font-semibold text-[#141212]">{currentZone.gate}</span>
                  </div>
                </div>

                {/* Key Highlights */}
                <ul className="mt-4 space-y-1.5 text-xs text-[#4A443E]">
                  {currentZone.highlights.map((h) => (
                    <li key={h} className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#B91C2C]" />
                      {h}
                    </li>
                  ))}
                </ul>
              </div>

              <a
                href={currentZone.ctaHref}
                className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#141212] px-5 py-3 text-xs font-semibold text-white transition hover:bg-[#B91C2C]"
              >
                {currentZone.ctaLabel}
                <ArrowUpRight className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Compact 1-Row Entry Gate Reference */}
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ENTRY_GATES.map((g) => (
              <div
                key={g.gate}
                className="rounded-xl border border-[#141212]/[0.06] bg-white/80 px-3 py-2"
              >
                <div className="text-[11px] font-semibold text-[#141212]">{g.gate}</div>
                <div className="text-[10px] text-[#787269]">{g.forZone}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── VENUE & SCHEDULE CARD ─── */}
      <section id="venue" className="scroll-mt-20 px-5 py-20 sm:px-8 sm:py-24">
        <div className="mx-auto max-w-5xl">
          <div className="ms-card-shadow overflow-hidden rounded-[28px] border border-[#141212]/[0.07] bg-white">
            <div className="grid lg:grid-cols-[0.95fr_1.05fr]">
              <div className="relative flex flex-col justify-between p-8 sm:p-10">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B91C2C]">
                    Saturday, 26 December 2026
                  </p>
                  <h2 className="ms-serif-display mt-3 text-3xl font-semibold leading-tight text-[#141212] sm:text-4xl">
                    {VENUE_NAME}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#575049]">
                    New Raipur Interchange, Mumbai – Kolkata Hwy, Serikhedi, Raipur, Chhattisgarh
                    492012
                  </p>

                  {/* Minimal 3-Step Evening Strip */}
                  <div className="mt-7 grid grid-cols-3 gap-3 border-y border-[#141212]/10 py-4 text-xs">
                    <div>
                      <div className="font-semibold text-[#141212]">6:00 PM</div>
                      <div className="text-[#787269]">Gates open</div>
                    </div>
                    <div>
                      <div className="font-semibold text-[#B91C2C]">Live Set</div>
                      <div className="text-[#787269]">Masoom Sharma</div>
                    </div>
                    <div>
                      <div className="font-semibold text-[#141212]">10:00 PM</div>
                      <div className="text-[#787269]">Ends</div>
                    </div>
                  </div>
                </div>

                <div className="mt-7 space-y-4">
                  <div className="flex flex-wrap gap-2.5">
                    <a
                      href={BOOKING_URL}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#B91C2C] px-6 py-3 text-xs font-semibold text-white transition hover:bg-[#991522]"
                    >
                      Book Tickets
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                    <a
                      href={MAPS_LINK}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#141212]/18 px-5 py-3 text-xs font-medium text-[#141212] transition hover:border-[#141212]"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      Directions
                    </a>
                    <button
                      type="button"
                      onClick={downloadIcs}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#141212]/18 px-4 py-3 text-xs font-medium text-[#141212] transition hover:border-[#141212]"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      .ICS
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#6C655D]">
                    <a
                      href="tel:9406251814"
                      className="inline-flex items-center gap-1.5 font-medium text-[#141212] hover:text-[#B91C2C]"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      94062 51814
                    </a>
                    <a
                      href="mailto:jmevents1508@gmail.com"
                      className="inline-flex items-center gap-1.5 hover:text-[#141212]"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      jmevents1508@gmail.com
                    </a>
                  </div>
                </div>
              </div>

              <div className="h-72 bg-[#FAF8F5] lg:h-full lg:min-h-[380px]">
                <iframe
                  title="Hotel Hukam's Lalit Mahal Raipur"
                  src={MAPS_EMBED}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="h-full w-full border-0"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── QUESTIONS ─── */}
      <section id="faq" className="scroll-mt-20 border-t border-[#141212]/[0.07] bg-white px-5 py-20 sm:px-8 sm:py-24">
        <div className="mx-auto max-w-3xl">
          <h2 className="ms-serif-display text-center text-4xl font-semibold tracking-tight text-[#141212] sm:text-5xl">
            FAQs
          </h2>

          <div className="mt-10 divide-y divide-[#141212]/10 border-y border-[#141212]/10">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 py-5 text-left"
                  >
                    <span className="text-[15px] font-medium text-[#141212]">{faq.q}</span>
                    {isOpen ? (
                      <Minus className="h-4 w-4 shrink-0 text-[#B91C2C]" />
                    ) : (
                      <Plus className="h-4 w-4 shrink-0 text-[#6C655D]" />
                    )}
                  </button>
                  {isOpen && (
                    <p className="pb-5 pr-8 text-sm leading-relaxed text-[#575049]">{faq.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── SLEEK OBSIDIAN FOOTER ─── */}
      <footer className="bg-[#141212] px-5 py-12 text-[#FAF8F5] sm:px-8">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-8 sm:flex-row sm:items-end">
          <div>
            <div className="ms-serif-display text-2xl font-semibold">
              Masoom Sharma <span className="italic text-[#E5A84B]">Live</span>
            </div>
            <p className="mt-2 text-xs text-white/55">
              JM Events (FIRST Edition) &middot; Raipur &middot; Hosted on{" "}
              <Link href="/" className="text-white/85 underline underline-offset-4 hover:text-white">
                Eventalogy
              </Link>
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 sm:items-end">
            <div className="flex items-center gap-3">
              <span className="text-[10px] uppercase tracking-[0.16em] text-white/45">
                Official Ticketing
              </span>
              <img
                src="/masoom-sharma/show-logo.png"
                alt="EventLoops"
                className="h-4 w-auto object-contain opacity-90"
              />
            </div>
            <a
              href={BOOKING_URL}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#B91C2C] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#d12233]"
            >
              Checkout on EventLoops
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </footer>

      {/* ─── FULLSCREEN ZOOM MODAL ─── */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141212]/95 p-4"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            aria-label="Close zoom view"
            className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightbox.src}
            alt={lightbox.alt}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[94vw] rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
