"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  Building2,
  CalendarDays,
  GraduationCap,
  MapPin,
  MessageCircle,
  Mic2,
  PartyPopper,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";

const EVENT_TYPES = [
  { label: "Wedding", icon: PartyPopper },
  { label: "Corporate", icon: Briefcase },
  { label: "Birthday", icon: Sparkles },
  { label: "Concert / Show", icon: Mic2 },
  { label: "Campus / Govt", icon: GraduationCap },
] as const;

const BUDGET_PRESETS = [
  { label: "₹3L", value: "300000" },
  { label: "₹8L", value: "800000" },
  { label: "₹15L", value: "1500000" },
  { label: "₹30L", value: "3000000" },
];

const WHATSAPP_NUMBER = "918000093812";

function formatInr(raw: string): string {
  const num = Number(raw);
  if (!raw.trim() || !Number.isFinite(num) || num <= 0) return "";
  if (num >= 10000000) {
    const cr = num / 10000000;
    return `₹${Number.isInteger(cr) ? cr : cr.toFixed(1)} Cr`;
  }
  if (num >= 100000) {
    const lakhs = num / 100000;
    return `₹${Number.isInteger(lakhs) ? lakhs : lakhs.toFixed(1)}L`;
  }
  return `₹${num.toLocaleString("en-IN")}`;
}

function getNextMonths(count = 12): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    out.push(d.toLocaleString("en-IN", { month: "short", year: "numeric" }));
  }
  return out;
}

export default function QuickBriefBuilder() {
  const monthOptions = useMemo(() => getNextMonths(12), []);
  const [eventType, setEventType] = useState<(typeof EVENT_TYPES)[number]["label"]>("Wedding");
  const [city, setCity] = useState("");
  const [date, setDate] = useState("");
  const [guests, setGuests] = useState("");
  const [budget, setBudget] = useState("");

  const formattedBudget = useMemo(() => formatInr(budget), [budget]);
  const fullInrBudget = useMemo(() => {
    const num = Number(budget);
    return budget.trim() && Number.isFinite(num) && num > 0
      ? `₹${num.toLocaleString("en-IN")}`
      : "";
  }, [budget]);

  const brief = useMemo(() => {
    const parts = [`${eventType} event`];
    if (city.trim()) parts.push(`in ${city.trim()}`);
    if (date) parts.push(`around ${date}`);
    if (guests.trim()) parts.push(`for ${Number(guests).toLocaleString("en-IN")} guests`);
    if (fullInrBudget) {
      parts.push(
        `with a budget of ${fullInrBudget}${formattedBudget && formattedBudget !== fullInrBudget ? ` (${formattedBudget})` : ""}`
      );
    }
    return `Hi Eventalogy! I want to plan a ${parts.join(" ")}. Please help me with venues, production partners and a budget plan.`;
  }, [eventType, city, date, guests, fullInrBudget, formattedBudget]);

  const briefParam = brief
    .replace(/^Hi Eventalogy! I want to plan a /, "")
    .replace(/\. Please.*$/, "");
  const studioHref = `/app?brief=${encodeURIComponent(briefParam)}`;
  const whatsappHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(brief)}`;

  return (
    <section className="relative overflow-hidden border-y border-ink/10 bg-background py-24 lg:py-32">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle 320px at 92% 24%, rgba(212,175,55,0.14) 0%, transparent 72%)",
        }}
      />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="space-y-3 lg:col-span-4">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-dark">
              30-second brief
            </p>
            <h2 className="font-display text-3xl font-extrabold tracking-[-0.035em] text-textPrimary sm:text-4xl">
              Tell us the basics.
              <br />
              <span className="gradient-text">We&apos;ll shape the plan.</span>
            </h2>
            <p className="text-sm leading-relaxed text-textSecondary sm:text-base">
              No forms with 20 fields. Pick the event, add the essentials and carry the same brief
              into the planning studio or straight to our team on WhatsApp.
            </p>
            <div className="hidden flex-wrap gap-2 pt-2 lg:flex">
              {["No spam calls", "Clear budget split", "25/50/25 escrow"].map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-ink/10 bg-white px-3 py-1.5 text-[11px] font-semibold text-textSecondary"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:col-span-8">
            {/* Form */}
            <div className="rounded-[1.6rem] border border-ink/10 bg-white p-5 shadow-soft sm:p-6">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-textMuted">
                Event type
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {EVENT_TYPES.map((type) => (
                  <button
                    key={type.label}
                    type="button"
                    onClick={() => setEventType(type.label)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition-colors ${
                      eventType === type.label
                        ? "gradient-cta text-white shadow-sm"
                        : "border border-borderLight bg-background text-textSecondary hover:border-ink/25"
                    }`}
                  >
                    <type.icon className="h-3.5 w-3.5" />
                    {type.label}
                  </button>
                ))}
              </div>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-textMuted">
                    City
                  </span>
                  <span className="relative mt-1.5 block">
                    <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-accent-dark" />
                    <input
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Raipur, Delhi, Mumbai…"
                      className="w-full rounded-xl border border-borderLight bg-background py-2.5 pl-9 pr-3 text-sm text-textPrimary placeholder:text-textMuted focus:border-accent focus:bg-white focus:outline-none"
                    />
                  </span>
                </label>

                <label className="block">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-textMuted">
                    Target month
                  </span>
                  <span className="relative mt-1.5 block">
                    <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-accent-dark" />
                    <select
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full appearance-none rounded-xl border border-borderLight bg-background py-2.5 pl-9 pr-8 text-sm text-textPrimary focus:border-accent focus:bg-white focus:outline-none"
                    >
                      <option value="">Flexible / pick month</option>
                      {monthOptions.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </span>
                </label>

                <label className="block">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-textMuted">
                    Guests
                  </span>
                  <span className="relative mt-1.5 block">
                    <Users className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-accent-dark" />
                    <input
                      type="number"
                      min={1}
                      value={guests}
                      onChange={(e) => setGuests(e.target.value)}
                      placeholder="e.g. 450"
                      className="w-full rounded-xl border border-borderLight bg-background py-2.5 pl-9 pr-3 text-sm text-textPrimary placeholder:text-textMuted focus:border-accent focus:bg-white focus:outline-none"
                    />
                  </span>
                </label>

                <label className="block">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-textMuted">
                    Budget (₹){formattedBudget ? ` · ${formattedBudget}` : ""}
                  </span>
                  <span className="relative mt-1.5 block">
                    <Wallet className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-accent-dark" />
                    <input
                      type="number"
                      min={0}
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                      placeholder="e.g. 1500000"
                      className="w-full rounded-xl border border-borderLight bg-background py-2.5 pl-9 pr-3 text-sm text-textPrimary placeholder:text-textMuted focus:border-accent focus:bg-white focus:outline-none"
                    />
                  </span>
                </label>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[10px] font-bold uppercase tracking-wide text-textMuted">
                  Quick budget:
                </span>
                {BUDGET_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setBudget(preset.value)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      budget === preset.value
                        ? "bg-ink text-white"
                        : "border border-borderLight bg-background text-textSecondary hover:border-ink/25"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Preview card */}
            <div className="flex flex-col justify-between rounded-[1.6rem] bg-ink p-5 text-white shadow-card sm:p-6">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-xs font-bold text-white/80">
                    <Building2 className="h-4 w-4 text-accent" />
                    Your brief
                  </span>
                  <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white/75">
                    Live preview
                  </span>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-white/85">{brief}</p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {[
                    eventType,
                    city.trim() || "City to add",
                    date || "Month flexible",
                    guests.trim() ? `${Number(guests).toLocaleString("en-IN")} guests` : "Guests to add",
                    formattedBudget || "Budget to add",
                  ].map((chip) => (
                    <span
                      key={chip}
                      className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[10px] font-semibold text-white/80"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                <Link
                  href={studioHref}
                  className="gradient-cta inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold text-white shadow-sm transition"
                >
                  <span>Continue in Studio</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-white/20 bg-white/[0.06] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-white/[0.12]"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-300" />
                  <span>Send on WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
