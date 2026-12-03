"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

const COMPARISON_REASONS = [
  {
    title: "Transparent & Itemized Pricing",
    others: "Vague lump-sum quotes with surprise last-minute add-ons for power, rigging, and overtime.",
    eventalogy: "Clear itemized production breakdowns with upfront venue tariffs and verified vendor rates.",
  },
  {
    title: "Milestone Escrow Protection",
    others: "Heavy upfront cash advances with little recourse if a vendor delays or under-delivers.",
    eventalogy: "25/50/25 milestone escrow — funds release only as load-in, setup, and strike are verified.",
  },
  {
    title: "Verified Technical Readiness",
    others: "Guesswork on hall power capacity, sound curfews, and stage rigging clearances.",
    eventalogy: "Pre-verified 3-phase DG capacity, acoustic limits, and NBC 2016 safety clearances.",
  },
  {
    title: "Single-Desk Execution",
    others: "Coordinating 15+ separate caterers, decorators, sound crews, and venue managers yourself.",
    eventalogy: "One unified production desk managing venues, KYC-verified vendors, and run-of-show.",
  },
  {
    title: "Curated & Vetted Inventory",
    others: "Unverified classifieds directories with outdated photos and inconsistent availability.",
    eventalogy: "Handpicked palaces, convention arenas, and Tier-4/5 KYC-verified production partners.",
  },
];

export default function ComparisonCarousel() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const current = COMPARISON_REASONS[index];

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setIndex((i) => (i === COMPARISON_REASONS.length - 1 ? 0 : i + 1));
    }, 4200);
    return () => clearInterval(id);
  }, [paused]);

  const prev = () => setIndex((i) => (i === 0 ? COMPARISON_REASONS.length - 1 : i - 1));
  const next = () => setIndex((i) => (i === COMPARISON_REASONS.length - 1 ? 0 : i + 1));

  return (
    <section
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative z-10 bg-[#18191D] py-14 lg:py-20 px-4 sm:px-6 lg:px-8 text-white"
    >
      <div className="mx-auto max-w-4xl space-y-8 text-center">
        <div className="space-y-2">
          <h2 className="font-outfit text-2xl sm:text-3xl font-bold tracking-tight text-white">
            5 Reasons to Plan with Eventalogy
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            {index + 1} of {COMPARISON_REASONS.length}
          </p>
        </div>

        {/* Centered Comparison Card */}
        <div className="relative mx-auto max-w-3xl">
          <div className="rounded-2xl bg-white text-[#18181B] p-6 sm:p-10 shadow-2xl">
            <h3 className="text-lg sm:text-xl font-bold text-[#18181B] mb-8">
              {current.title}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-6 sm:gap-8 text-left sm:text-center">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Other Event Planners
                </p>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {current.others}
                </p>
              </div>

              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-slate-300 text-xs font-bold text-slate-500">
                VS
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#18181B]">
                  Eventalogy
                </p>
                <p className="text-sm font-medium text-[#18181B] leading-relaxed">
                  {current.eventalogy}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={prev}
            aria-label="Previous comparison"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 text-white hover:bg-white/10 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Next comparison"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 text-white hover:bg-white/10 transition-colors"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
