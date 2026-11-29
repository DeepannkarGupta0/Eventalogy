"use client";

import { useState } from "react";
import {
  FileSpreadsheet,
  Compass,
  X,
  CheckCircle2,
  ShieldCheck,
  Zap,
  Volume2,
  ArrowUpRight,
} from "lucide-react";

export default function InteractiveProofSection() {
  const [openModal, setOpenModal] = useState<"budget" | "layout" | null>(null);

  return (
    <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="text-center max-w-2xl mx-auto space-y-2.5 mb-10">
        <p className="text-[11px] font-bold uppercase tracking-widest text-[#B8860B]">
          See How It Works
        </p>
        <h2 className="font-outfit text-2xl sm:text-4xl font-black text-[#18181B]">
          From scattered quotes to an engineered plan
        </h2>
        <p className="text-sm text-slate-600">
          Preview the exact outputs our AI &amp; engineering studio generates before you even open the full web app.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Card 1: AI Budget & Quote Breakdown */}
        <div className="rounded-3xl border border-[#E8E2D5] bg-white p-6 sm:p-8 shadow-sm hover:shadow-lg transition-all flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-bold text-[#B8860B]">
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>AI Quote &amp; Escrow Breakdown</span>
              </span>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                18% Avg. Savings
              </span>
            </div>

            <h3 className="text-xl font-extrabold text-[#18181B]">
              Untangles vendor quotes into milestone escrow
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Instead of vague lump-sum PDFs, Eventalogy normalizes venue tariffs, AV/trussing, catering per-plate rates, and power backup into locked milestones.
            </p>

            {/* Mini preview table */}
            <div className="rounded-2xl border border-slate-200 bg-[#FCFCFD] p-4 space-y-2 text-xs">
              <div className="flex justify-between font-bold text-[#18181B] border-b border-slate-200 pb-2">
                <span>Corporate Summit (200 Pax)</span>
                <span className="text-[#B8860B]">₹11,40,000 Total</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Venue &amp; Ballroom Hold (Milestone 1)</span>
                <span className="font-semibold text-[#18181B]">₹4,80,000</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>LED Wall, Line-Array &amp; Truss (Milestone 2)</span>
                <span className="font-semibold text-[#18181B]">₹3,40,000</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Catering &amp; Ops Buffer (Milestone 3)</span>
                <span className="font-semibold text-[#18181B]">₹3,20,000</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOpenModal("budget")}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
          >
            <span>See Full Quote Comparison</span>
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </div>

        {/* Card 2: 2D Floor Plan & Engineering Pre-Check */}
        <div className="rounded-3xl border border-[#E8E2D5] bg-white p-6 sm:p-8 shadow-sm hover:shadow-lg transition-all flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-[11px] font-bold text-slate-700">
                <Compass className="h-3.5 w-3.5 text-[#B8860B]" />
                <span>2D Layout &amp; Physics Check</span>
              </span>
              <span className="text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-full">
                NBC 2016 Screened
              </span>
            </div>

            <h3 className="text-xl font-extrabold text-[#18181B]">
              2D floor plans with real power &amp; egress checks
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Every layout is paired with deterministic electrical load, acoustic SPL, and emergency exit clearance checks — clean architectural schematics, zero clutter.
            </p>

            {/* Clean 2D SVG schematic preview */}
            <div className="rounded-2xl border border-slate-200 bg-[#FCFCFD] p-3">
              <svg viewBox="0 0 400 130" className="w-full h-28" role="img" aria-label="2D Venue Schematic Preview">
                <rect x="8" y="8" width="384" height="114" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
                <rect x="24" y="24" width="76" height="82" rx="4" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.5" />
                <text x="62" y="68" textAnchor="middle" fontSize="10" fontWeight="700" fill="#92400E">STAGE + LED</text>
                <rect x="120" y="24" width="180" height="82" rx="4" fill="#F8FAFC" stroke="#94A3B8" strokeDasharray="4 3" />
                <text x="210" y="60" textAnchor="middle" fontSize="10" fontWeight="700" fill="#334155">200 PAX SEATING</text>
                <text x="210" y="76" textAnchor="middle" fontSize="9" fill="#64748B">2.4m Clear Center Aisle</text>
                <rect x="318" y="24" width="58" height="36" rx="4" fill="#ECFDF5" stroke="#059669" strokeWidth="1.2" />
                <text x="347" y="45" textAnchor="middle" fontSize="9" fontWeight="700" fill="#065F46">FOH / AV</text>
                <rect x="318" y="70" width="58" height="36" rx="4" fill="#EFF6FF" stroke="#2563EB" strokeWidth="1.2" />
                <text x="347" y="91" textAnchor="middle" fontSize="9" fontWeight="700" fill="#1E40AF">EXIT 2x2m</text>
              </svg>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOpenModal("layout")}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#18181B] bg-white px-5 py-3 text-xs font-bold text-[#18181B] hover:bg-slate-50 transition-colors"
          >
            <span>Inspect 2D Layout &amp; Safety Specs</span>
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Modal */}
      {openModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-3xl border border-[#E8E2D5] bg-white p-6 sm:p-8 shadow-2xl space-y-5 relative max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setOpenModal(null)}
              className="absolute top-4 right-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close preview modal"
            >
              <X className="h-5 w-5" />
            </button>

            {openModal === "budget" ? (
              <>
                <div className="space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-widest text-[#B8860B]">
                    Sample Output &bull; Quote Normalization
                  </span>
                  <h3 className="text-2xl font-black text-[#18181B]">
                    Messy Vendor PDF vs. Eventalogy Escrow Plan
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 space-y-2">
                    <p className="font-bold text-rose-800 uppercase tracking-wider text-[11px]">
                      Typical Unstructured Quote
                    </p>
                    <p className="text-slate-600">• &ldquo;AV Package: ₹4.2L lump sum&rdquo; (no wattages or speaker count)</p>
                    <p className="text-slate-600">• 100% advance demanded before load-in</p>
                    <p className="text-slate-600">• Hidden generator &amp; cabling surcharges</p>
                  </div>
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-2">
                    <p className="font-bold text-emerald-800 uppercase tracking-wider text-[11px]">
                      Eventalogy Structured BOM
                    </p>
                    <p className="text-slate-700 flex items-start gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>16x Line Array + grandMA3 itemized at ₹3.4L</span>
                    </p>
                    <p className="text-slate-700 flex items-start gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>Milestone escrow: 30% booking / 40% load-in / 30% post-show</span>
                    </p>
                    <p className="text-slate-700 flex items-start gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>Silent DG &amp; copper cabling verified upfront</span>
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-widest text-[#B8860B]">
                    Sample Output &bull; Engineering Pre-Check
                  </span>
                  <h3 className="text-2xl font-black text-[#18181B]">
                    2D Spatial Schematic &amp; Deterministic Safety Audit
                  </h3>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-[#FCFCFD] p-4">
                  <svg viewBox="0 0 400 130" className="w-full h-36" role="img" aria-label="2D Venue Schematic">
                    <rect x="8" y="8" width="384" height="114" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
                    <rect x="24" y="24" width="76" height="82" rx="4" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.5" />
                    <text x="62" y="68" textAnchor="middle" fontSize="10" fontWeight="700" fill="#92400E">STAGE + LED</text>
                    <rect x="120" y="24" width="180" height="82" rx="4" fill="#F8FAFC" stroke="#94A3B8" strokeDasharray="4 3" />
                    <text x="210" y="60" textAnchor="middle" fontSize="10" fontWeight="700" fill="#334155">200 PAX SEATING</text>
                    <text x="210" y="76" textAnchor="middle" fontSize="9" fill="#64748B">2.4m Clear Center Aisle</text>
                    <rect x="318" y="24" width="58" height="36" rx="4" fill="#ECFDF5" stroke="#059669" strokeWidth="1.2" />
                    <text x="347" y="45" textAnchor="middle" fontSize="9" fontWeight="700" fill="#065F46">FOH / AV</text>
                    <rect x="318" y="70" width="58" height="36" rx="4" fill="#EFF6FF" stroke="#2563EB" strokeWidth="1.2" />
                    <text x="347" y="91" textAnchor="middle" fontSize="9" fontWeight="700" fill="#1E40AF">EXIT 2x2m</text>
                  </svg>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-[#18181B]">
                      <Zap className="h-3.5 w-3.5 text-amber-600" />
                      <span>Electrical Load</span>
                    </div>
                    <p className="text-slate-600">68.4 kW balanced 3-phase vs. 125 kVA venue feed (PASS)</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-[#18181B]">
                      <Volume2 className="h-3.5 w-3.5 text-slate-700" />
                      <span>Acoustics</span>
                    </div>
                    <p className="text-slate-600">88.2 dBA FOH target; perimeter within curfew limits</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-[#18181B]">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Life-Safety</span>
                    </div>
                    <p className="text-slate-600">4.0m total exit width for 200 pax (NBC 2016 compliant)</p>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
