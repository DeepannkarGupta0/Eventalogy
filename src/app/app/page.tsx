"use client";

import { useState } from "react";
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
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const APK_URL =
  "https://github.com/DeepannkarGupta0/Eventalogy/raw/5816c8f/public/download/eventology-release.apk";

export default function WebAppGatewayPage() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "/studio/index.html";
  const [embedActive, setEmbedActive] = useState(false);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#18181B] font-outfit antialiased flex flex-col selection:bg-[#FDE68A] selection:text-[#78350F]">
      <Navbar />

      <main className="flex-1">
        {/* ── 1. Clean Editorial Hero ───────────────────────────────────────── */}
        <section className="border-b border-[#E8E2D5] bg-gradient-to-b from-[#FFFDF9] via-[#FAF8F5] to-white py-14 md:py-20 px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-5xl space-y-6">
            <p className="text-xs font-bold uppercase tracking-widest text-[#B8860B]">
              Eventalogy Web Studio &amp; Android App
            </p>

            <h1 className="font-outfit text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-[#18181B] leading-[1.08]">
              Plan, Book &amp; Manage Events{" "}
              <span className="gold-gradient-text">in One Workspace.</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
              Open the Eventalogy workspace directly in your browser or download the Android app. Browse verified venues, send vendor RFQs, and track every booking with 25/50/25 milestone escrow.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3.5">
              <a
                href={appUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-6 py-3.5 text-sm font-bold text-white hover:bg-slate-800 transition-colors shadow-sm"
              >
                <span>Open Web App</span>
                <ExternalLink className="h-4 w-4" />
              </a>

              <button
                onClick={() => setEmbedActive(!embedActive)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E8E2D5] bg-white px-5 py-3.5 text-sm font-semibold text-[#18181B] hover:border-[#D4AF37] transition-colors"
              >
                <Laptop className="h-4 w-4 text-[#B8860B]" />
                <span>{embedActive ? "Close Preview" : "Preview on This Page"}</span>
              </button>

              <a
                href={APK_URL}
                download="eventology-release.apk"
                className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF37]/50 bg-[#FFF8E7] px-5 py-3.5 text-sm font-semibold text-[#78350F] hover:bg-[#FEF0C7] transition-colors"
              >
                <Download className="h-4 w-4 text-[#B8860B]" />
                <span>Android APK (60.9 MB)</span>
              </a>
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
                      href={appUrl}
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
                    src={appUrl}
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
                      <span>Browse 5,600+ venues &amp; 3,200+ vendors across India</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>Send enquiries and compare itemized vendor quotes</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>Pay safely via 25/50/25 milestone escrow</span>
                    </li>
                  </ul>
                </div>

                <div className="pt-6 mt-6 border-t border-slate-100">
                  <a
                    href={appUrl}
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
                      <span>Receive matched RFQs and client enquiries directly</span>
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
                    href={appUrl}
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
                      <span>Approve milestone escrow payouts transparently</span>
                    </li>
                  </ul>
                </div>

                <div className="pt-6 mt-6 border-t border-slate-100">
                  <Link
                    href="/escrow"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#18181B] hover:text-[#B8860B] transition-colors"
                  >
                    <span>Read Escrow Policy</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 4. Desktop & Mobile Access Card ───────────────────────────────── */}
        <section className="pb-20 px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl rounded-3xl border border-[#E8E2D5] bg-white p-8 sm:p-10 grid grid-cols-1 md:grid-cols-2 gap-8 items-center shadow-sm">
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest text-[#B8860B]">
                Cross-Platform Access
              </p>
              <h2 className="font-outfit text-2xl sm:text-3xl font-black text-[#18181B]">
                Use on Desktop Web or Android
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Everything syncs in real time between the browser app and the Android APK — plan on desktop, coordinate on site from your phone.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 md:justify-end">
              <a
                href={appUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#18181B] px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-slate-800 transition-colors"
              >
                <Laptop className="h-4 w-4" />
                <span>Launch Web App</span>
              </a>
              <a
                href={APK_URL}
                download="eventology-release.apk"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#FFF8E7] px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-[#78350F] hover:bg-[#FEF0C7] transition-colors"
              >
                <Smartphone className="h-4 w-4 text-[#B8860B]" />
                <span>Download APK</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
