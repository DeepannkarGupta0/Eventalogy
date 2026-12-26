"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, PieChart, ShieldCheck, TrendingUp } from "lucide-react";

interface BudgetProfile {
  id: string;
  label: string;
  defaultBudget: number;
  note: string;
  slices: Array<{
    key: string;
    label: string;
    pct: number;
    color: string;
    detail: string;
  }>;
}

const BUDGET_PROFILES: BudgetProfile[] = [
  {
    id: "wedding",
    label: "Wedding",
    defaultBudget: 1800000,
    note: "Typical 400–500 guest wedding split",
    slices: [
      { key: "venue", label: "Venue & hospitality", pct: 42, color: "#996515", detail: "Hall, lawn, rooms & parking" },
      { key: "prod", label: "Stage, sound & lights", pct: 26, color: "#D4AF37", detail: "Mandap rig, audio & lighting" },
      { key: "cater", label: "Catering & decor", pct: 22, color: "#18181B", detail: "Florals, seating & menu" },
      { key: "buf", label: "Buffer & contingency", pct: 10, color: "#059669", detail: "On-day extras & backup" },
    ],
  },
  {
    id: "corporate",
    label: "Corporate",
    defaultBudget: 1200000,
    note: "Typical 250–350 delegate summit split",
    slices: [
      { key: "venue", label: "Convention hall & stay", pct: 38, color: "#996515", detail: "Hall, breakout rooms & F&B" },
      { key: "prod", label: "AV, LED & stage", pct: 32, color: "#D4AF37", detail: "Screens, mics, livestream & crew" },
      { key: "cater", label: "Branding & hospitality", pct: 20, color: "#18181B", detail: "Signage, kits & lounge setup" },
      { key: "buf", label: "Buffer & contingency", pct: 10, color: "#059669", detail: "Last-minute speaker/tech needs" },
    ],
  },
  {
    id: "concert",
    label: "Concert / Show",
    defaultBudget: 2500000,
    note: "Typical live-music / festival production split",
    slices: [
      { key: "venue", label: "Ground & permissions", pct: 28, color: "#996515", detail: "Arena rental, barricades & safety" },
      { key: "prod", label: "Sound, truss & lighting", pct: 42, color: "#D4AF37", detail: "Line arrays, power DG & stage" },
      { key: "cater", label: "Artist, gating & ops", pct: 20, color: "#18181B", detail: "Backstage, entry & crew" },
      { key: "buf", label: "Buffer & contingency", pct: 10, color: "#059669", detail: "Weather & power backup" },
    ],
  },
  {
    id: "campus",
    label: "Campus / Govt",
    defaultBudget: 800000,
    note: "Typical summit, fest or institutional split",
    slices: [
      { key: "venue", label: "Auditorium & logistics", pct: 30, color: "#996515", detail: "Venue setup, seating & tents" },
      { key: "prod", label: "Stage, audio & LED", pct: 35, color: "#D4AF37", detail: "Main stage & tech support" },
      { key: "cater", label: "Registration & F&B", pct: 25, color: "#18181B", detail: "Delegate kits & refreshments" },
      { key: "buf", label: "Buffer & contingency", pct: 10, color: "#059669", detail: "Security & contingency" },
    ],
  },
];

const ESCROW_NODES = [
  {
    id: 0,
    x: 92,
    y: 138,
    step: "25%",
    phase: "Booking",
    detail: "Deposit protected when brief & scope are locked.",
  },
  {
    id: 1,
    x: 204,
    y: 78,
    step: "75% total",
    phase: "Production (50%)",
    detail: "Released only after fabrication, AV & layout check pass.",
  },
  {
    id: 2,
    x: 316,
    y: 36,
    step: "100%",
    phase: "Event Day (25%)",
    detail: "Final payout settles after host signs off completion.",
  },
];

function formatShortInr(val: number): string {
  if (val >= 10000000) return `₹${(val / 10000000).toFixed(1)} Cr`;
  const lakhs = val / 100000;
  return `₹${Number.isInteger(lakhs) ? lakhs : lakhs.toFixed(1)}L`;
}

export default function EventVisuals() {
  const [profileId, setProfileId] = useState("wedding");
  const [totalBudget, setTotalBudget] = useState(1800000);
  const [hoverSlice, setHoverSlice] = useState<string | null>(null);
  const [escrowFocus, setEscrowFocus] = useState(1);

  const profile = BUDGET_PROFILES.find((p) => p.id === profileId) || BUDGET_PROFILES[0];
  const activeSlice = profile.slices.find((s) => s.key === hoverSlice) || null;

  // SVG Donut ring geometry (r=74 -> circumference ~464.95)
  const r = 74;
  const circ = 2 * Math.PI * r;
  let runningOffset = 0;

  const focusedNode = ESCROW_NODES[escrowFocus];

  return (
    <section className="border-b border-ink/10 bg-surface py-16 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-dark">
            Visual planning clarity
          </p>
          <h2 className="font-display text-3xl font-extrabold tracking-[-0.035em] text-textPrimary sm:text-4xl">
            See where every rupee goes — and how it stays protected
          </h2>
          <p className="text-sm leading-relaxed text-textSecondary sm:text-base">
            Switch event types, adjust a sample budget slider, or click milestone points to explore
            how Eventalogy structures splits and escrow protection.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* ─── LEFT: INTERACTIVE BUDGET DONUT CHART ─── */}
          <div className="rounded-[1.8rem] border border-ink/10 bg-background p-6 shadow-soft sm:p-7 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-goldLight text-accent-dark">
                  <PieChart className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-textPrimary">
                    Sample Budget Split
                  </h3>
                  <p className="text-[11px] text-textMuted">Illustrative estimate · {profile.note}</p>
                </div>
              </div>
              <span className="rounded-full border border-borderLight bg-white px-3 py-1 font-mono text-xs font-bold text-textPrimary">
                {formatShortInr(totalBudget)}
              </span>
            </div>

            {/* Event Type Switcher */}
            <div className="mt-5 flex flex-wrap gap-2">
              {BUDGET_PROFILES.map((p) => {
                const active = p.id === profileId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setProfileId(p.id);
                      setTotalBudget(p.defaultBudget);
                      setHoverSlice(null);
                    }}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      active
                        ? "bg-ink text-white shadow-sm"
                        : "border border-borderLight bg-white text-textSecondary hover:border-ink/30"
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            {/* Interactive Donut + Synchronized Legend Bars */}
            <div className="mt-6 grid grid-cols-1 items-center gap-6 sm:grid-cols-12">
              <div className="relative flex justify-center sm:col-span-5">
                <svg viewBox="0 0 200 200" className="h-52 w-52 -rotate-90">
                  <circle cx="100" cy="100" r={r} fill="none" stroke="#E8E2D5" strokeWidth="22" />
                  {profile.slices.map((s) => {
                    const segLen = (s.pct / 100) * circ;
                    const offset = -runningOffset;
                    runningOffset += segLen;
                    const isActive = hoverSlice === s.key;
                    return (
                      <motion.circle
                        key={`${profile.id}-${s.key}`}
                        cx="100"
                        cy="100"
                        r={r}
                        fill="none"
                        stroke={s.color}
                        strokeWidth={isActive ? 27 : 22}
                        strokeDasharray={`${segLen} ${circ}`}
                        initial={{ strokeDashoffset: circ }}
                        animate={{ strokeDashoffset: offset }}
                        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                        className="cursor-pointer transition-[stroke-width] duration-200"
                        onMouseEnter={() => setHoverSlice(s.key)}
                        onMouseLeave={() => setHoverSlice(null)}
                      />
                    );
                  })}
                </svg>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-textMuted">
                    {activeSlice ? `${activeSlice.pct}% share` : "Sample total"}
                  </span>
                  <span className="mt-0.5 font-display text-2xl font-extrabold text-textPrimary tabular-nums">
                    {activeSlice
                      ? formatShortInr(Math.round((totalBudget * activeSlice.pct) / 100))
                      : formatShortInr(totalBudget)}
                  </span>
                  <span className="mt-0.5 line-clamp-1 max-w-[110px] text-[10px] font-medium text-textSecondary">
                    {activeSlice ? activeSlice.label : profile.label}
                  </span>
                </div>
              </div>

              <div className="space-y-3 sm:col-span-7">
                {profile.slices.map((s) => {
                  const amount = Math.round((totalBudget * s.pct) / 100);
                  const isActive = hoverSlice === s.key;
                  return (
                    <div
                      key={s.key}
                      onMouseEnter={() => setHoverSlice(s.key)}
                      onMouseLeave={() => setHoverSlice(null)}
                      className={`cursor-pointer rounded-xl border p-2.5 transition ${
                        isActive
                          ? "border-accent bg-white shadow-sm"
                          : "border-transparent bg-white/60 hover:bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="flex items-center gap-2 text-textPrimary">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: s.color }}
                          />
                          {s.label}
                        </span>
                        <span className="font-mono text-textPrimary tabular-nums">
                          ₹{amount.toLocaleString("en-IN")}{" "}
                          <span className="text-textMuted">({s.pct}%)</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surfaceElevated">
                        <motion.div
                          key={`${profile.id}-${s.key}-bar`}
                          initial={{ width: "0%" }}
                          animate={{ width: `${s.pct}%` }}
                          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                          className="h-full rounded-full"
                          style={{ backgroundColor: s.color }}
                        />
                      </div>
                      <p className="mt-1 text-[10px] text-textMuted">{s.detail}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Interactive Budget Slider */}
            <div className="mt-6 rounded-2xl border border-borderLight bg-white px-4 py-3.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-textSecondary">Adjust sample budget</span>
                <span className="font-mono text-accent-dark tabular-nums">
                  ₹{totalBudget.toLocaleString("en-IN")}
                </span>
              </div>
              <input
                type="range"
                min={300000}
                max={5000000}
                step={100000}
                value={totalBudget}
                onChange={(e) => setTotalBudget(Number(e.target.value))}
                aria-label="Adjust sample budget in rupees"
                className="mt-2 h-2 w-full cursor-pointer appearance-none rounded-full bg-surfaceElevated accent-[#996515]"
              />
              <div className="mt-1 flex justify-between text-[10px] font-medium text-textMuted">
                <span>₹3L</span>
                <span>₹25L</span>
                <span>₹50L</span>
              </div>
            </div>
          </div>

          {/* ─── RIGHT: INTERACTIVE 25/50/25 ESCROW RELEASE GRAPH ─── */}
          <div className="flex flex-col justify-between rounded-[1.8rem] bg-ink p-6 text-white shadow-card sm:p-7 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-accent">
                    <TrendingUp className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      Escrow Release Curve
                    </h3>
                    <p className="text-[11px] text-white/55">Cumulative payout vs risk</p>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-400/15 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
                  25 / 50 / 25
                </span>
              </div>

              {/* SVG Step-Area Protection Chart */}
              <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <svg viewBox="0 0 360 190" className="w-full overflow-visible">
                  {/* Horizontal grid guides */}
                  {[36, 78, 120, 160].map((y, idx) => (
                    <g key={y}>
                      <line
                        x1="34"
                        y1={y}
                        x2="340"
                        y2={y}
                        stroke="rgba(255,255,255,0.08)"
                        strokeDasharray="3 4"
                      />
                      <text x="4" y={y + 4} fill="rgba(255,255,255,0.4)" fontSize="9" fontFamily="monospace">
                        {idx === 0 ? "100%" : idx === 1 ? "75%" : idx === 2 ? "50%" : "0%"}
                      </text>
                    </g>
                  ))}

                  {/* Shaded area under Eventalogy escrow step curve */}
                  <motion.path
                    d="M34 160 L92 160 L92 138 L204 138 L204 78 L316 78 L316 36 L340 36 L340 160 Z"
                    fill="rgba(212,175,55,0.16)"
                    initial={{ opacity: 0 }}
                    whileInView={{ opacity: 1 }}
                    viewport={{ once: true, amount: 0.4 }}
                    transition={{ duration: 0.8 }}
                  />

                  {/* Old way dashed line (high lump-sum upfront) */}
                  <motion.path
                    d="M34 160 L60 64 L340 36"
                    fill="none"
                    stroke="rgba(148,163,184,0.65)"
                    strokeWidth="2"
                    strokeDasharray="5 5"
                    initial={{ pathLength: 0 }}
                    whileInView={{ pathLength: 1 }}
                    viewport={{ once: true, amount: 0.4 }}
                    transition={{ duration: 0.9, ease: "easeOut" }}
                  />

                  {/* Eventalogy step curve */}
                  <motion.path
                    d="M34 160 L92 160 L92 138 L204 138 L204 78 L316 78 L316 36 L340 36"
                    fill="none"
                    stroke="#D4AF37"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    whileInView={{ pathLength: 1 }}
                    viewport={{ once: true, amount: 0.4 }}
                    transition={{ duration: 1.1, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
                  />

                  {/* Clickable Milestone Nodes */}
                  {ESCROW_NODES.map((node) => {
                    const active = escrowFocus === node.id;
                    return (
                      <g
                        key={node.id}
                        className="cursor-pointer"
                        onClick={() => setEscrowFocus(node.id)}
                      >
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r={active ? 10 : 7}
                          fill={active ? "rgba(212,175,55,0.28)" : "rgba(255,255,255,0.08)"}
                        />
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r="4.5"
                          fill={active ? "#D4AF37" : "#FFFFFF"}
                        />
                        <text
                          x={node.x}
                          y={180}
                          textAnchor="middle"
                          fill={active ? "#D4AF37" : "rgba(255,255,255,0.5)"}
                          fontSize="9"
                          fontWeight={active ? "700" : "500"}
                        >
                          {node.id === 0 ? "Booking" : node.id === 1 ? "Production" : "Event Day"}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                <div className="mt-3 flex flex-wrap gap-4 border-t border-white/10 pt-3 text-[10px] text-white/60">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-4 rounded bg-accent" /> Eventalogy escrow
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0 w-4 border-t-2 border-dashed border-slate-400" /> Typical upfront risk
                  </span>
                </div>
              </div>

              {/* Active Node Callout */}
              <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-accent">{focusedNode.phase}</span>
                  <span className="font-mono font-bold text-white">{focusedNode.step}</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-white/75">{focusedNode.detail}</p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-300">
                <ShieldCheck className="h-4 w-4" /> Funds released on sign-off
              </span>
              <Link
                href="/cost-estimator"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-accent hover:text-white"
              >
                Full estimator <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
