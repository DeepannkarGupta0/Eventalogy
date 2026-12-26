"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  LockKeyhole,
  ReceiptText,
  ShieldCheck,
  X,
} from "lucide-react";

export type ProofModalKind = "breakdown" | "escrow" | "checklist" | null;

const ESCROW_STAGES = [
  {
    pct: "25%",
    label: "Booking",
    title: "Venue & crew locked",
    trigger: "Signed scope & approved plan",
    holds: "Booking deposit held safely while dates, deliverables and GST terms are confirmed.",
    signoff: "Host approves plan + admin review passes before vendor enquiries release.",
  },
  {
    pct: "50%",
    label: "Production",
    title: "Prep & fabrication ready",
    trigger: "Vendor milestones & layout check",
    holds: "Production tranche unlocks only once decor, stage, AV and setup specs are confirmed.",
    signoff: "Coordinator verifies technical rider, exit widths and capacity checklist.",
  },
  {
    pct: "25%",
    label: "Event Day",
    title: "Show completed & signed off",
    trigger: "D-day delivery verification",
    holds: "Final balance stays protected until the event concludes cleanly per agreed scope.",
    signoff: "Host confirms completion inside the workspace and final payout settles.",
  },
];

const INITIAL_CHECKLIST = [
  { id: "handover", time: "08:00 AM", task: "Venue handover & entry-gate check", owner: "Coordinator" },
  { id: "safety", time: "10:30 AM", task: "Power backup, exit widths & capacity check", owner: "Operations" },
  { id: "av", time: "01:00 PM", task: "Stage truss, sound & lighting check", owner: "Production" },
  { id: "catering", time: "04:00 PM", task: "Decor walkthrough & catering station prep", owner: "Hospitality" },
  { id: "doors", time: "06:00 PM", task: "Guest flow, signage & registration open", owner: "Coordinator" },
  { id: "close", time: "11:00 PM", task: "Event wrap & final milestone sign-off", owner: "Host & Team" },
];

export default function ProofModals({
  open,
  onClose,
}: {
  open: ProofModalKind;
  onClose: () => void;
}) {
  const [escrowStep, setEscrowStep] = useState(0);
  const [checked, setChecked] = useState<string[]>(["handover", "safety", "av"]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const toggleItem = (id: string) => {
    setChecked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const progressPct = Math.round((checked.length / INITIAL_CHECKLIST.length) * 100);
  const currentEscrow = ESCROW_STAGES[escrowStep];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="relative max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-[1.8rem] border border-ink/10 bg-white p-6 shadow-card sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close preview"
          className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full border border-borderLight bg-background text-textSecondary transition hover:border-ink/30 hover:text-textPrimary"
        >
          <X className="h-4 w-4" />
        </button>

        {/* 1. SAMPLE BREAKDOWN: MESSY QUOTES -> CLEAN INR SPLIT */}
        {open === "breakdown" && (
          <div>
            <div className="pr-12">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-goldLight px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-brand-goldDark sm:text-[11px]">
                <ReceiptText className="h-3.5 w-3.5 shrink-0" />
                Sample · 450-guest wedding
              </span>
            </div>
            <h3 className="mt-3 pr-10 font-display text-2xl font-extrabold tracking-tight text-textPrimary sm:text-3xl">
              From scattered quotes to one itemised plan
            </h3>
            <p className="mt-1.5 text-sm text-textSecondary">
              See how Eventalogy organizes unformatted vendor messages into clear categories before
              you commit a rupee.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Old messy side */}
              <div className="rounded-2xl border border-borderLight bg-background p-4">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-textMuted">
                  <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
                  Typical quote messages
                </p>
                <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-textSecondary">
                  <div className="rounded-xl border border-borderLight bg-white p-3">
                    &ldquo;Hall + lawn approx 7–8L depending on date, GST extra, generator charges
                    separate.&rdquo;
                  </div>
                  <div className="rounded-xl border border-borderLight bg-white p-3">
                    &ldquo;Stage, lighting &amp; sound bundle ~4.5L, advance 60% cash before
                    setup.&rdquo;
                  </div>
                  <div className="rounded-xl border border-borderLight bg-white p-3">
                    &ldquo;Decor PDF attached (14 pages), floral upgrades quoted on call
                    later.&rdquo;
                  </div>
                </div>
                <p className="mt-3 text-[11px] font-medium text-textMuted">
                  Hard to compare · hidden extras · no safety check
                </p>
              </div>

              {/* Clean Eventalogy side */}
              <div className="rounded-2xl border border-accent/40 bg-ink p-4 text-white">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-accent">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  Clean Eventalogy breakdown
                </p>
                <div className="mt-3 divide-y divide-white/10 text-xs">
                  {[
                    ["Venue & hospitality", "42%", "₹7,56,000"],
                    ["Stage, sound & lights", "26%", "₹4,68,000"],
                    ["Catering & decor", "22%", "₹3,96,000"],
                    ["Buffer & contingency", "10%", "₹1,80,000"],
                  ].map(([label, pct, amt]) => (
                    <div key={label} className="flex items-center justify-between py-2.5">
                      <span className="text-white/80">
                        {label}{" "}
                        <span className="ml-1 text-[10px] text-white/45">({pct})</span>
                      </span>
                      <span className="font-mono font-bold text-white">{amt}</span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between pt-3 font-bold">
                    <span className="text-accent">Sample total</span>
                    <span className="font-mono text-sm text-white">₹18,00,000</span>
                  </div>
                </div>
                <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-white/[0.06] px-3 py-2 text-[11px] font-semibold text-emerald-300">
                  <FileCheck2 className="h-3.5 w-3.5 shrink-0" />
                  Exit width &amp; guest capacity check included
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-borderLight pt-5">
              <p className="text-xs text-textMuted">
                Sample split shown for illustration — real numbers come from your brief and quotes.
              </p>
              <Link
                href="/app"
                onClick={onClose}
                className="gradient-cta inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-bold text-white"
              >
                Build your real brief <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}

        {/* 2. INTERACTIVE 25/50/25 ESCROW FLOW */}
        {open === "escrow" && (
          <div>
            <div className="pr-12">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-goldLight px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-brand-goldDark sm:text-[11px]">
                <LockKeyhole className="h-3.5 w-3.5 shrink-0" />
                Interactive preview
              </span>
            </div>
            <h3 className="mt-3 pr-10 font-display text-2xl font-extrabold tracking-tight text-textPrimary sm:text-3xl">
              How 25 / 50 / 25 milestone escrow protects both sides
            </h3>
            <p className="mt-1.5 text-sm text-textSecondary">
              Click any milestone below to see what unlocks each payment release.
            </p>

            <div className="mt-6 grid grid-cols-3 gap-2.5">
              {ESCROW_STAGES.map((stage, idx) => {
                const active = idx === escrowStep;
                return (
                  <button
                    key={stage.label}
                    type="button"
                    onClick={() => setEscrowStep(idx)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      active
                        ? "border-accent bg-ink text-white shadow-card"
                        : "border-borderLight bg-background text-textPrimary hover:border-ink/30"
                    }`}
                  >
                    <p
                      className={`font-display text-2xl font-extrabold sm:text-3xl ${
                        active ? "text-accent" : "text-textPrimary"
                      }`}
                    >
                      {stage.pct}
                    </p>
                    <p
                      className={`mt-1 text-xs font-bold uppercase tracking-wide ${
                        active ? "text-white/80" : "text-textMuted"
                      }`}
                    >
                      {stage.label}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 rounded-2xl border border-borderLight bg-background p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-accent-dark">
                Milestone 0{escrowStep + 1} · {currentEscrow.pct} ({currentEscrow.label})
              </p>
              <h4 className="mt-1 font-display text-xl font-bold text-textPrimary">
                {currentEscrow.title}
              </h4>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-borderLight bg-white p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-textMuted">
                    Release trigger
                  </p>
                  <p className="mt-1 text-sm font-semibold text-textPrimary">
                    {currentEscrow.trigger}
                  </p>
                </div>
                <div className="rounded-xl border border-borderLight bg-white p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-textMuted">
                    Who signs off
                  </p>
                  <p className="mt-1 text-sm text-textSecondary">{currentEscrow.signoff}</p>
                </div>
              </div>
              <p className="mt-3 flex items-start gap-2 text-sm text-textSecondary">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                {currentEscrow.holds}
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-borderLight pt-5">
              <Link
                href="/escrow"
                onClick={onClose}
                className="text-xs font-bold text-accent-dark underline hover:text-textPrimary"
              >
                Read full payment terms
              </Link>
              <Link
                href="/app"
                onClick={onClose}
                className="gradient-cta inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-bold text-white"
              >
                Plan with escrow <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}

        {/* 3. INTERACTIVE COORDINATOR D-DAY CHECKLIST */}
        {open === "checklist" && (
          <div>
            <div className="pr-12">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-goldLight px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-brand-goldDark sm:text-[11px]">
                <ClipboardList className="h-3.5 w-3.5 shrink-0" />
                Sample run of show
              </span>
            </div>
            <h3 className="mt-3 pr-10 font-display text-2xl font-extrabold tracking-tight text-textPrimary sm:text-3xl">
              One live checklist instead of chasing 10 vendors
            </h3>
            <p className="mt-1.5 text-sm text-textSecondary">
              Try ticking items below — this is how a dedicated coordinator keeps load-in, AV and
              sign-offs moving on event day.
            </p>

            <div className="mt-5 rounded-2xl border border-borderLight bg-background p-4">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-textSecondary">Event-day readiness</span>
                <span className="font-mono text-accent-dark">
                  {checked.length} / {INITIAL_CHECKLIST.length} done ({progressPct}%)
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            <div className="mt-4 divide-y divide-borderLight rounded-2xl border border-borderLight bg-white">
              {INITIAL_CHECKLIST.map((item) => {
                const done = checked.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleItem(item.id)}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-background/70"
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                        done
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-borderLight bg-white"
                      }`}
                    >
                      {done && <CheckCircle2 className="h-3.5 w-3.5" />}
                    </span>
                    <span className="w-16 shrink-0 font-mono text-[11px] font-semibold text-textMuted">
                      {item.time}
                    </span>
                    <span
                      className={`flex-1 text-sm font-medium ${
                        done ? "text-textMuted line-through" : "text-textPrimary"
                      }`}
                    >
                      {item.task}
                    </span>
                    <span className="hidden rounded-full bg-background px-2.5 py-0.5 text-[10px] font-bold text-textSecondary sm:inline">
                      {item.owner}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-borderLight pt-5">
              <p className="text-xs text-textMuted">
                Interactive sample schedule — customized for every booked event.
              </p>
              <Link
                href="/app"
                onClick={onClose}
                className="gradient-cta inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-bold text-white"
              >
                Start planning your event <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
