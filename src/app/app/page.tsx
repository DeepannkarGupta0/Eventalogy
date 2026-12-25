"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Laptop,
  Smartphone,
  ShieldCheck,
  Building2,
  ArrowRight,
  ExternalLink,
  CheckCircle2,
  Users,
  Download,
  Terminal,
} from "lucide-react";

const APK_URL =
  "https://github.com/DeepannkarGupta0/Eventalogy/releases/latest/download/eventology-release.apk";

export default function WebAppGatewayPage() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "/studio/index.html";
  const [embedActive, setEmbedActive] = useState(false);
  const [context, setContext] = useState({ brief: "", item: "" });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setContext({
      brief: params.get("brief") || "",
      item: params.get("item") || "",
    });
  }, []);

  const studioParams = new URLSearchParams();
  if (context.brief) studioParams.set("brief", context.brief);
  if (context.item) studioParams.set("item", context.item);
  const studioSrc = studioParams.toString()
    ? `${appUrl}${appUrl.includes("?") ? "&" : "?"}${studioParams.toString()}`
    : appUrl;

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#18181B] font-outfit antialiased flex flex-col selection:bg-[#FDE68A] selection:text-[#78350F]">

      <main className="flex-1">
        {/* ── 1. Clean Editorial Hero ───────────────────────────────────────── */}
        <section className="border-b border-[#E8E2D5] bg-gradient-to-b from-[#FFFDF9] via-[#FAF8F5] to-white py-14 md:py-20 px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-5xl space-y-6">
            <p className="text-xs font-bold uppercase tracking-widest text-[#B8860B]">
              Eventalogy Web Studio &amp; Android App
            </p>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-[-0.04em] text-[#18181B] leading-[1.06]">
              Plan, Book &amp; Manage Events{" "}
              <span className="gold-gradient-text">in One Workspace.</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
              Open the Eventalogy workspace directly in your browser or download the signed-in Android app. Sign in with your account to browse venues, plan your event, request quotes from production partners, and track bookings and payment milestones.
            </p>

            {(context.item || context.brief) && (
              <div className="rounded-2xl border border-[#E8E2D5] bg-white p-4 text-sm text-slate-700 shadow-sm">
                {context.item && (
                  <p><span className="font-bold text-[#18181B]">Selected:</span> {context.item}</p>
                )}
                {context.brief && (
                  <p className="mt-1"><span className="font-bold text-[#18181B]">Your brief:</span> {context.brief}</p>
                )}
                <p className="mt-1 text-xs text-slate-500">
                  This selection is carried into the Studio link below.
                </p>
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <a
                href={studioSrc}
                target="_blank"
                rel="noopener noreferrer"
                className="gradient-cta inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-white shadow-glow transition"
              >
                <span>Open Web Studio</span>
                <ExternalLink className="h-4 w-4" />
              </a>

              <a
                href={APK_URL}
                download="eventology-release.apk"
                className="inline-flex items-center gap-2 rounded-xl border border-[#E8E2D5] bg-white px-5 py-3 text-sm font-semibold text-[#18181B] hover:border-[#D4AF37] transition-colors"
              >
                <Download className="h-4 w-4 text-[#B8860B]" />
                <span>Download Android app</span>
              </a>

              <Link
                href="/releases"
                className="inline-flex items-center gap-2 rounded-xl border border-[#E8E2D5] bg-white px-5 py-3 text-sm font-semibold text-[#18181B] hover:border-[#D4AF37] transition-colors"
              >
                <Terminal className="h-4 w-4 text-[#B8860B]" />
                <span>Releases &amp; developer tools</span>
              </Link>

              <button
                onClick={() => setEmbedActive(!embedActive)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 hover:text-[#18181B] transition-colors"
              >
                <Laptop className="h-3.5 w-3.5 text-[#B8860B]" />
                <span>{embedActive ? "Hide Preview" : "Preview Inline"}</span>
              </button>
            </div>
          </div>
        </section>

        {/* ── 2. Optional In-Page Embed Frame ───────────────────────────────── */}
        {embedActive && (
          <section className="px-4 sm:px-6 lg:px-8 py-10 bg-white border-b border-[#E8E2D5]">
            <div className="mx-auto max-w-6xl">
              <div className="rounded-3xl border border-[#E8E2D5] bg-[#FAF8F5] overflow-hidden shadow-lg">
                <div className="flex items-center justify-between border-b border-[#E8E2D5] bg-white px-5 py-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                    <span className="ml-2 font-mono text-xs text-slate-500">
                      Eventalogy Studio
                    </span>
                  </div>
                  <div className="flex items-center gap-4">
                    <a
                      href={studioSrc}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#B8860B] hover:underline"
                    >
                      <span>Open Fullscreen</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      onClick={() => setEmbedActive(false)}
                      className="text-xs font-medium text-slate-500 hover:text-[#18181B]"
                    >
                      Close
                    </button>
                  </div>
                </div>

                <div className="w-full h-[640px] bg-white">
                  <iframe
                    src={studioSrc}
                    title="Eventalogy Web App"
                    className="w-full h-full border-0"
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                    loading="lazy"
                  />
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ── 3. Who It's Built For (3 Role Workspaces) ─────────────────────── */}
        <section className="py-16 md:py-20 px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl space-y-10">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-widest text-[#B8860B]">
                Three Coordinated Workspaces
              </p>
              <h2 className="font-outfit text-3xl sm:text-4xl font-black text-[#18181B] tracking-tight">
                One App for Clients, Vendors &amp; Operations
              </h2>
              <p className="text-sm sm:text-base text-slate-600">
                Sign in with your account and the workspace adapts automatically to your role.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Client */}
              <div className="rounded-3xl border border-[#E8E2D5] bg-white p-7 flex flex-col justify-between shadow-sm hover:border-[#D4AF37] transition-colors">
                <div className="space-y-4">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFF8E7] border border-[#FDE68A] text-[#B8860B]">
                    <Users className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      For Hosts &amp; Organizers
                    </p>
                    <h3 className="font-outfit text-xl font-bold text-[#18181B] mt-1">
                      Client Planner
                    </h3>
                  </div>
                  <ul className="space-y-2 text-xs sm:text-sm text-slate-600">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>Browse listed venues and production partners across India</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>Send enquiries and compare itemized vendor quotes</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>Track payments by milestone as work is completed</span>
                    </li>
                  </ul>
                </div>

                <div className="pt-6 mt-6 border-t border-slate-100">
                  <a
                    href={studioSrc}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B8860B] hover:underline"
                  >
                    <span>Open Client Workspace</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>

              {/* Vendor */}
              <div className="rounded-3xl border border-[#E8E2D5] bg-white p-7 flex flex-col justify-between shadow-sm hover:border-[#D4AF37] transition-colors">
                <div className="space-y-4">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      For Venues &amp; Crews
                    </p>
                    <h3 className="font-outfit text-xl font-bold text-[#18181B] mt-1">
                      Vendor Partner Hub
                    </h3>
                  </div>
                  <ul className="space-y-2 text-xs sm:text-sm text-slate-600">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>Receive matching quote requests and client enquiries directly</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>Manage portfolio, base tariffs &amp; booking calendar</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>Track milestone settlements &amp; completion sign-off</span>
                    </li>
                  </ul>
                </div>

                <div className="pt-6 mt-6 border-t border-slate-100">
                  <a
                    href={studioSrc}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:underline"
                  >
                    <span>Open Vendor Hub</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>

              {/* Operations & Escrow */}
              <div className="rounded-3xl border border-[#E8E2D5] bg-white p-7 flex flex-col justify-between shadow-sm hover:border-[#D4AF37] transition-colors">
                <div className="space-y-4">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 border border-slate-200 text-[#18181B]">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      For Directors &amp; Ops
                    </p>
                    <h3 className="font-outfit text-xl font-bold text-[#18181B] mt-1">
                      Production &amp; Escrow
                    </h3>
                  </div>
                  <ul className="space-y-2 text-xs sm:text-sm text-slate-600">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>Verify vendor KYC and manage catalog inventory</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>Review event completion evidence &amp; disputes</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>Approve milestone payments with a clear record</span>
                    </li>
                  </ul>
                </div>

                <div className="pt-6 mt-6 border-t border-slate-100">
                  <Link
                    href="/escrow"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#18181B] hover:text-[#B8860B] transition-colors"
                  >
                    <span>Read how payments work</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 4. Mobile Companion & Agentic Releases Strips ────────────────── */}
        <section className="pb-16 px-4 sm:px-6 lg:px-8 space-y-4">
          <div className="mx-auto max-w-6xl rounded-2xl border border-[#E8E2D5] bg-white px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
            <div className="space-y-1">
              <p className="text-sm font-bold text-[#18181B]">
                Need the Android field app for day-of coordination?
              </p>
              <p className="text-xs text-slate-600">
                Real-time sync with your Web Studio account — plan on desktop, run check-ins on site.
              </p>
            </div>
            <a
              href={APK_URL}
              download="eventology-release.apk"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#FFF8E7] px-5 py-2.5 text-xs font-bold text-[#78350F] hover:bg-[#FEF0C7] transition-colors shrink-0"
            >
              <Smartphone className="h-4 w-4 text-[#B8860B]" />
              <span>Download Android app</span>
            </a>
          </div>

          <div className="mx-auto max-w-6xl rounded-2xl border border-[#E8E2D5] bg-white px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
            <div className="space-y-1">
              <p className="text-sm font-bold text-[#18181B]">
                Connect Eventalogy to Antigravity, Claude, Gemini CLI, Cursor &amp; more
              </p>
              <p className="text-xs text-slate-600">
                Download the @eventology/mcp package, manage connector keys in Studio Connectors, and copy the 7 MCP client config presets.
              </p>
            </div>
            <Link
              href="/releases"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition-colors shrink-0"
            >
              <Terminal className="h-4 w-4 text-[#D4AF37]" />
              <span>Explore Releases &amp; MCP</span>
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
