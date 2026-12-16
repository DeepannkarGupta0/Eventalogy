"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, MapPin, ShieldCheck, Compass, Layers } from "lucide-react";

interface StoryChapter {
  num: string;
  eyebrow: string;
  title: string;
  body: string;
  accentRgb: string;
  cardTitle: string;
  cardSubtitle: string;
  metrics: { label: string; value: string }[];
  bullets: string[];
}

const CHAPTERS: StoryChapter[] = [
  {
    num: "01",
    eyebrow: "THE BRIEF",
    title: "One structured brief replaces weeks of back-and-forth.",
    body: "Share your event type, city, guest count, and target budget once. Eventalogy structures your requirements into a clear production scope immediately.",
    accentRgb: "184, 134, 11",
    cardTitle: "Corporate Tech Summit • Bengaluru",
    cardSubtitle: "200 Guests • Indoor Convention Hall • ₹12,00,000 Target",
    metrics: [
      { label: "Event Format", value: "Conference & Gala" },
      { label: "City Tier", value: "Bengaluru" },
    ],
    bullets: [
      "Stage + 16ft LED backdrop + 200 theater seats",
      "Line-array PA + 4 wireless mics + FOH desk",
      "Networking lounge + plated catering",
    ],
  },
  {
    num: "02",
    eyebrow: "THE VENUE MATCH",
    title: "Venues pre-screened for power, capacity & sound curfews.",
    body: "No more discovering on event week that the hall lacks 3-phase power or shuts sound at 9:30 PM. Every shortlisted space carries verified technical specs.",
    accentRgb: "16, 185, 129",
    cardTitle: "Conrad Grand Ballroom • Verified",
    cardSubtitle: "Ulsoor, Bengaluru • 800 Pax Max • Pillarless",
    metrics: [
      { label: "Power Feed", value: "400 kVA 3-Phase" },
      { label: "Sound Limit", value: "11:30 PM Indoor" },
    ],
    bullets: [
      "7 breakout & pre-function spaces available",
      "Load-in freight elevator & rigging points verified",
      "Real-time date availability confirmed",
    ],
  },
  {
    num: "03",
    eyebrow: "THE LAYOUT & BOM",
    title: "2D floor plans & itemized BOMs before you spend a rupee.",
    body: "Every layout is screened against NBC 2016 exit widths, balanced electrical loads, and acoustic coverage, paired with transparent vendor line items.",
    accentRgb: "59, 130, 246",
    cardTitle: "2D Schematic & Equipment BOM",
    cardSubtitle: "NBC 2016 Screened • Balanced Power Plan",
    metrics: [
      { label: "Exit Width", value: "4.0m (Compliant)" },
      { label: "Audio Coverage", value: "Line-Array PA" },
    ],
    bullets: [
      "2.4m clear center aisle + 2x 2.0m emergency exits",
      "16x Line Array + grandMA3 + 250 kVA Silent DG",
      "Zero hidden rigging or cabling surcharges",
    ],
  },
  {
    num: "04",
    eyebrow: "THE ESCROW",
    title: "25 / 50 / 25 milestone escrow protects every payout.",
    body: "Instead of risky 100% upfront cash advances, funds stay locked in escrow and release strictly on mutual confirmation, load-in verification, and clean strike.",
    accentRgb: "212, 175, 55",
    cardTitle: "Milestone Escrow Schedule",
    cardSubtitle: "100% Protected • Verified Payout Gates",
    metrics: [
      { label: "Booking Lock", value: "25% Advance" },
      { label: "Load-In & Strike", value: "50% / 25%" },
    ],
    bullets: [
      "25% released on mutual digital sign-off",
      "50% released after equipment load-in & soundcheck",
      "25% final settlement after clean event strike",
    ],
  },
];

export default function ScrollStory3D() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      // Start progressing as soon as section enters the middle of the viewport on desktop & mobile
      const totalScrollable = Math.max(1, rect.height - window.innerHeight * 0.55);
      const traveled = window.innerHeight * 0.35 - rect.top;
      const raw = Math.min(1, Math.max(0, traveled / totalScrollable));
      setScrollProgress(raw);
      const idx = Math.min(CHAPTERS.length - 1, Math.floor(raw * (CHAPTERS.length - 0.01)));
      setActiveIdx(idx);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const current = CHAPTERS[activeIdx];
  // Smooth continuous 3D rotation driven by scroll progress
  const localPhase = (scrollProgress * CHAPTERS.length) % 1;
  const rotateY = ((localPhase - 0.5) * -8).toFixed(2);
  const rotateX = (4 - localPhase * 6).toFixed(2);

  return (
    <section
      ref={containerRef}
      className="relative z-10 bg-[#FAF8F5]/75 border-y border-[#E8E2D5] py-16 lg:py-24 px-4 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <div className="max-w-2xl space-y-2 mb-10 lg:mb-14">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#B8860B]">
            How Eventalogy Works
          </p>
          <h2 className="font-outfit text-3xl sm:text-4xl font-black tracking-tight text-[#18181B]">
            From first brief to final strike, in four clear stages.
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Column: Continuous Thread + 4 Scroll Chapters */}
          <div className="lg:col-span-5 relative pl-7 space-y-10 lg:space-y-44 lg:py-16">
            {/* Vertical Thread */}
            <div
              aria-hidden="true"
              className="absolute left-2 top-2 bottom-2 w-[1.5px] bg-[#E5DEC9]"
            />
            <div
              aria-hidden="true"
              style={{
                height: `${Math.max(12, scrollProgress * 100)}%`,
                backgroundColor: `rgb(${current.accentRgb})`,
                transition: "background-color 400ms ease",
              }}
              className="absolute left-2 top-2 w-[1.5px]"
            />

            {CHAPTERS.map((ch, idx) => {
              const isActive = idx === activeIdx;
              return (
                <button
                  key={ch.num}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`relative block w-full text-left transition-all duration-500 ${
                    isActive ? "opacity-100" : "opacity-45 hover:opacity-75"
                  }`}
                >
                  {/* Thread Spark Node */}
                  <span
                    style={{
                      backgroundColor: isActive ? `rgb(${ch.accentRgb})` : "#D6CFC0",
                      boxShadow: isActive ? `0 0 12px rgba(${ch.accentRgb}, 0.65)` : "none",
                    }}
                    className="absolute -left-[25px] top-1.5 h-3 w-3 rounded-full border-2 border-[#FAF8F5] transition-all duration-300"
                  />

                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#B8860B]">
                    {ch.num} &middot; {ch.eyebrow}
                  </p>
                  <h3 className="mt-1.5 text-xl sm:text-2xl font-extrabold text-[#18181B] leading-snug">
                    {ch.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    {ch.body}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right Column: Sticky Scroll-Driven 3D Showcase Frame */}
          <div className="lg:col-span-7 lg:sticky lg:top-24">
            <div style={{ perspective: "1400px" }} className="w-full">
              <div
                style={{
                  transform: `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`,
                  transformStyle: "preserve-3d",
                  transition: "transform 220ms ease-out",
                  boxShadow:
                    "0 4px 14px rgba(24,24,27,0.08), 0 36px 80px -24px rgba(24,24,27,0.24)",
                }}
                className="relative rounded-3xl border border-[#E5DEC9] bg-[#141518] text-white overflow-hidden"
              >
                {/* 1.5px Top-Edge Gold Specular Rim */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-8 top-0 z-20 h-[1.5px] bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent"
                />

                {/* macOS Browser Chrome */}
                <div className="flex items-center justify-between border-b border-white/10 bg-[#1B1D22] px-5 py-3">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">
                    eventology-website.vercel.app/studio &bull; Stage {current.num}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                    {current.eyebrow}
                  </span>
                </div>

                {/* Card Body */}
                <div className="p-6 sm:p-8 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-5">
                    <div>
                      <h4 className="text-xl sm:text-2xl font-bold text-white">
                        {current.cardTitle}
                      </h4>
                      <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
                        {activeIdx === 1 && <MapPin className="h-3.5 w-3.5 text-emerald-400" />}
                        {activeIdx === 2 && <Compass className="h-3.5 w-3.5 text-sky-400" />}
                        {activeIdx === 3 && <ShieldCheck className="h-3.5 w-3.5 text-[#D4AF37]" />}
                        {activeIdx === 0 && <Layers className="h-3.5 w-3.5 text-[#D4AF37]" />}
                        <span>{current.cardSubtitle}</span>
                      </p>
                    </div>
                    <span className="self-start rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-bold text-slate-200">
                      Step {current.num} / 04
                    </span>
                  </div>

                  {/* Key Metrics */}
                  <div className="grid grid-cols-2 gap-4">
                    {current.metrics.map((m) => (
                      <div
                        key={m.label}
                        className="rounded-2xl border border-white/10 bg-white/5 p-4"
                      >
                        <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                          {m.label}
                        </p>
                        <p className="text-base sm:text-lg font-extrabold text-white mt-1">
                          {m.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Checklist */}
                  <div className="space-y-2.5 rounded-2xl border border-white/10 bg-[#0E1014] p-5">
                    {current.bullets.map((b) => (
                      <div key={b} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-300">
                        <CheckCircle2 className="h-4 w-4 text-[#D4AF37] shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
