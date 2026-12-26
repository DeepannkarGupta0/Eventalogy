"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ShieldCheck,
  UserCheck,
} from "lucide-react";

const TIMELINE_PHASES = [
  {
    id: "brief",
    window: "T-12 Weeks",
    title: "Brief & Shortlist",
    owner: "You + Studio",
    startPct: 0,
    widthPct: 24,
    handles: "Structures date, city, guest count, budget split & matching venues.",
    approval: "Approve your top venue & service preferences.",
  },
  {
    id: "quotes",
    window: "T-8 Weeks",
    title: "Quotes & Review",
    owner: "Eventalogy Ops",
    startPct: 20,
    widthPct: 24,
    handles: "Single review gate checks capacity, specs & GST-clear quotes side by side.",
    approval: "Sign off itemised scope & lock 25% booking milestone.",
  },
  {
    id: "prod",
    window: "T-3 Weeks",
    title: "Production & Layout",
    owner: "Verified Crews",
    startPct: 42,
    widthPct: 26,
    handles: "Exit widths, stage rigging, power backup, decor mockups & tech rider.",
    approval: "Release 50% production milestone once checks pass.",
  },
  {
    id: "dday",
    window: "Event Day",
    title: "Live Execution",
    owner: "Coordinator",
    startPct: 66,
    widthPct: 18,
    handles: "Vendor load-in, sound check, guest entry flow & live D-day checklist.",
    approval: "Enjoy the event while your coordinator runs cues.",
  },
  {
    id: "wrap",
    window: "Post-Event",
    title: "Wrap & Settlement",
    owner: "You + Escrow",
    startPct: 82,
    widthPct: 18,
    handles: "Completion checklist, invoices & clean closeout inside one workspace.",
    approval: "Confirm completion to settle final 25% payout.",
  },
];

const SPOTLIGHTS = [
  {
    id: "ccpl",
    label: "CCPL & CSCS",
    tag: "Sports League",
    headline: "Matchday operations stay calm when gating, infrastructure and checklists sit in one room.",
    note: "From stadium entry lanes to crew handoffs, every moving part runs off a single shared plan instead of scattered calls.",
    role: "Eventalogy Operations · Ground Execution",
    image: "/past-work/ccpl-cscs.jpg",
  },
  {
    id: "comedy",
    label: "Comedy Festival",
    tag: "Live Festival",
    headline: "Packed crowds need sound checks, seating flow and backstage timing running like clockwork.",
    note: "We bring production crews, venue readiness and coordinator run-of-show together so artists and organizers stay focused on the show.",
    role: "Eventalogy Live · Show Support",
    image: "/past-work/raipur-comedy-festival.jpg",
  },
  {
    id: "esummit",
    label: "NIT Raipur E-Summit",
    tag: "Campus Summit",
    headline: "Student teams deserve institutional-grade planning without chasing twenty vendors manually.",
    note: "Clear budgets, verified AV partners and structured schedules help campus and startup summits scale smoothly.",
    role: "Eventalogy Campus · Summit Operations",
    image: "/past-work/e-summit.jpg",
  },
  {
    id: "aiims",
    label: "AI Impact & AIIMS",
    tag: "Institutional",
    headline: "High-visibility institutional programs demand clean documentation, safety checks and reliable crews.",
    note: "Every technical spec, layout detail and deliverable is mapped ahead of time so event day has zero surprises.",
    role: "Eventalogy Productions · Institutional Desk",
    image: "/past-work/ai-impact-summit.jpg",
  },
  {
    id: "weddings",
    label: "Weddings & Sangeets",
    tag: "Private Celebrations",
    headline: "Families should enjoy the celebration — not spend their wedding day chasing decor and sound calls.",
    note: "One clear budget split, 25/50/25 milestone escrow and a dedicated on-ground coordinator keep every ritual moving on time.",
    role: "Eventalogy Planning · Family Celebrations",
    image: "/past-work/wedding-setup.jpg",
  },
];

const FAQS = [
  {
    q: "How does 25/50/25 milestone escrow protect my money?",
    a: "Instead of paying large lump-sum advances upfront, payouts follow three clear checkpoints: 25% when booking is locked, 50% when production checks pass, and 25% only after you sign off completion on event day.",
  },
  {
    q: "Will I get spam calls from random vendors after sharing a brief?",
    a: "No. Every plan goes through a single review gate before enquiries reach venues or vendors. You compare structured quotes inside one workspace without sharing your phone number across dozens of directories.",
  },
  {
    q: "Are venues and production partners KYC / GST verified?",
    a: "Yes — Eventalogy vets partner businesses across 20+ categories for GST/KYC compliance and keeps pricing transparent and itemised before you commit.",
  },
  {
    q: "Can I book just a venue or a single vendor instead of a full package?",
    a: "Yes. Use the catalog to browse and shortlist individual venues, decor studios, photographers, or production crews — or open the planning studio when you want the whole event stitched together.",
  },
  {
    q: "Who handles issues or delays on event day?",
    a: "A dedicated on-ground coordinator oversees load-in, sound and lighting checks, guest entry flow, and vendor timelines from one live checklist so you aren't firefighting calls.",
  },
];

export default function TrustExtras() {
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [spotIdx, setSpotIdx] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Gentle auto-rotation across the 5 format spotlights
  useEffect(() => {
    const id = setInterval(() => {
      setSpotIdx((i) => (i + 1) % SPOTLIGHTS.length);
    }, 5500);
    return () => clearInterval(id);
  }, []);

  const currentPhase = TIMELINE_PHASES[phaseIdx];
  const currentSpot = SPOTLIGHTS[spotIdx];

  return (
    <>
      {/* ─── 1. INTERACTIVE T-12 WEEKS → EVENT DAY TIMELINE (GANTT) ─── */}
      <section className="border-t border-ink/10 bg-surface py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl space-y-2.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-accent-dark">
                <CalendarClock className="h-3.5 w-3.5" />
                Planning Roadmap
              </p>
              <h2 className="font-display text-3xl font-extrabold tracking-[-0.035em] text-textPrimary sm:text-4xl">
                What happens after you share a brief
              </h2>
              <p className="text-sm text-textSecondary sm:text-base">
                Click any phase to see what Eventalogy handles automatically versus the quick
                approvals you make.
              </p>
            </div>
            <Link
              href="/app"
              className="inline-flex items-center gap-1.5 self-start text-sm font-bold text-accent-dark hover:text-textPrimary md:self-auto"
            >
              Start your timeline <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 rounded-[1.8rem] border border-ink/10 bg-background p-5 shadow-soft sm:p-7">
            {/* Horizontal Gantt Bars — compact on mobile */}
            <div className="space-y-1.5 sm:space-y-3">
              {TIMELINE_PHASES.map((phase, idx) => {
                const active = idx === phaseIdx;
                return (
                  <button
                    key={phase.id}
                    type="button"
                    onClick={() => setPhaseIdx(idx)}
                    className={`group grid w-full grid-cols-1 items-center gap-1.5 rounded-xl px-3 py-2 text-left transition sm:grid-cols-12 sm:gap-4 ${
                      active ? "bg-white shadow-sm ring-1 ring-accent/50" : "hover:bg-white/60"
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2 sm:col-span-3 sm:block">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-accent-dark">
                        {phase.window}
                      </span>
                      <p className="text-xs font-bold text-textPrimary sm:text-sm">{phase.title}</p>
                    </div>
                    <div className="relative h-4 rounded-full bg-surfaceElevated sm:col-span-7 sm:h-7">
                      <motion.div
                        initial={{ scaleX: 0 }}
                        whileInView={{ scaleX: 1 }}
                        viewport={{ once: true, amount: 0.4 }}
                        transition={{ duration: 0.65, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                        style={{
                          left: `${phase.startPct}%`,
                          width: `${phase.widthPct}%`,
                          transformOrigin: "left",
                        }}
                        className={`absolute bottom-1 top-1 flex items-center justify-center rounded-full px-2 text-[10px] font-bold transition ${
                          active
                            ? "bg-ink text-accent shadow-sm"
                            : "bg-accent/80 text-white group-hover:bg-ink"
                        }`}
                      >
                        <span className="hidden truncate md:inline">{phase.owner}</span>
                      </motion.div>
                    </div>
                    <div className="hidden text-right text-[11px] font-semibold text-textMuted sm:col-span-2 sm:block">
                      {active ? (
                        <span className="text-emerald-700">Selected</span>
                      ) : (
                        phase.owner
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Phase Detail Drawer */}
            <AnimatePresence mode="wait">
              <motion.div
                key={currentPhase.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25 }}
                className="mt-6 grid grid-cols-1 gap-4 rounded-2xl bg-ink p-5 text-white md:grid-cols-2"
              >
                <div>
                  <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-accent">
                    <UserCheck className="h-3.5 w-3.5" />
                    What Eventalogy handles ({currentPhase.window})
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/85">
                    {currentPhase.handles}
                  </p>
                </div>
                <div className="border-t border-white/10 pt-4 md:border-l md:border-t-0 md:pl-5 md:pt-0">
                  <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Your approval
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/85">
                    {currentPhase.approval}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* ─── 2. AUTO-ROTATING FORMAT SPOTLIGHT SWITCHER (HONEST TEAM NOTES) ─── */}
      <section className="border-t border-ink/10 bg-background py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-dark">
                Inside real formats
              </p>
              <h2 className="mt-1 font-display text-3xl font-extrabold tracking-[-0.035em] text-textPrimary sm:text-4xl">
                Built for calm execution, whatever the crowd
              </h2>
            </div>
            <span className="text-xs font-medium text-textMuted">
              Click any format to explore
            </span>
          </div>

          {/* 5-Tab Progress Switcher Bar (swipeable with right fade cue on mobile, 5-col on desktop) */}
          <div className="relative">
            <div className="flex gap-2 overflow-x-auto pb-1 pr-6 sm:grid sm:grid-cols-5 sm:overflow-visible sm:pb-0 sm:pr-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {SPOTLIGHTS.map((s, idx) => {
                const active = idx === spotIdx;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSpotIdx(idx)}
                    className={`relative min-w-[144px] shrink-0 overflow-hidden rounded-xl border px-3.5 py-2.5 text-left transition sm:min-w-0 sm:px-4 sm:py-3 ${
                      active
                        ? "border-ink bg-white shadow-sm"
                        : "border-borderLight bg-white/60 hover:bg-white"
                    }`}
                  >
                    <span
                      className={`block truncate text-xs font-bold ${
                        active ? "text-textPrimary" : "text-textMuted"
                      }`}
                    >
                      {s.label}
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] text-textMuted">{s.tag}</span>
                    {active && (
                      <motion.span
                        key={`prog-${spotIdx}`}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: 5.5, ease: "linear" }}
                        style={{ transformOrigin: "left" }}
                        className="absolute inset-x-0 bottom-0 h-[3px] bg-accent"
                      />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-background to-transparent sm:hidden" />
          </div>

          <div className="mt-4 h-[520px] overflow-hidden rounded-[1.8rem] border border-ink/10 bg-white shadow-soft sm:mt-5 sm:h-[460px] md:h-[320px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentSpot.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="grid h-full grid-cols-1 md:grid-cols-12"
              >
                <div className="relative h-48 overflow-hidden bg-ink md:col-span-5 md:h-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={currentSpot.image}
                    alt={currentSpot.label}
                    className="absolute inset-0 h-full w-full object-cover object-top"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent" />
                  <span className="absolute bottom-3.5 left-4 rounded-full bg-ink/90 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-brand-goldBright">
                    {currentSpot.tag}
                  </span>
                </div>
                <div className="flex min-h-0 flex-col justify-between p-5 sm:p-8 md:col-span-7 md:p-9">
                  <div className="min-h-0">
                    <p className="font-display text-[17px] font-bold leading-snug tracking-tight text-textPrimary sm:text-xl md:text-2xl">
                      &ldquo;{currentSpot.headline}&rdquo;
                    </p>
                    <p className="mt-2.5 text-xs leading-relaxed text-textSecondary sm:text-sm">
                      {currentSpot.note}
                    </p>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-borderLight pt-3.5">
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-textMuted sm:text-xs">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                      <span className="truncate">{currentSpot.role}</span>
                    </span>
                    <Link
                      href="/app"
                      className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-accent-dark hover:text-textPrimary"
                    >
                      Plan this format <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* ─── 3. COMPACT 5-QUESTION TRUST FAQ ACCORDION ─── */}
      <section className="border-t border-ink/10 bg-surface py-16 lg:py-24">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-4">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-dark">
              Common questions
            </p>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.035em] text-textPrimary sm:text-4xl">
              Clear answers before you start
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-textSecondary">
              Straight details on escrow, vendor verification, spam protection and event-day
              support.
            </p>
            <Link
              href="/faqs"
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-accent-dark hover:text-textPrimary"
            >
              View all FAQs <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="divide-y divide-borderLight overflow-hidden rounded-[1.6rem] border border-ink/10 bg-background lg:col-span-8">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="bg-white">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition hover:bg-background/60"
                  >
                    <span className="font-display text-sm font-bold text-textPrimary sm:text-base">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-accent-dark transition-transform duration-300 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.25, ease: "easeOut" }}
                        className="overflow-hidden"
                      >
                        <p className="px-6 pb-5 text-sm leading-relaxed text-textSecondary">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
