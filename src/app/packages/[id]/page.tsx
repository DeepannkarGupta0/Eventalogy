"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ShieldCheck, MessageCircle, PhoneCall } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PlanWithAiModal from "@/components/PlanWithAiModal";
import { PACKAGES_CATALOG, type PackageItem } from "@/data/catalog";

export default function PackageDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [callbackOpen, setCallbackOpen] = useState(false);
  const staticPkg = PACKAGES_CATALOG.find((p) => p.id === id) || null;
  const [pkg, setPkg] = useState<PackageItem | null>(staticPkg);
  const [loading, setLoading] = useState(!staticPkg);

  useEffect(() => {
    if (staticPkg) return;
    const apiBase = process.env.NEXT_PUBLIC_API_URL || "https://eventology-backend-kffn.onrender.com";
    fetch(`${apiBase}/api/public/catalog`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const found = data?.packages?.find((p: any) => p.id === id);
        if (found) {
          setPkg({
            id: found.id,
            name: String(found.name || "Event Package"),
            tierLabel: found.servicesCount ? `${found.servicesCount} Core Services Included` : "Curated Event Tier",
            theme: "ebony",
            summary: String(found.description || "End-to-end venue, production, and hospitality coordination."),
            priceLabel: found.price ? `From ₹${Number(found.price).toLocaleString("en-IN")}` : "Custom Quote",
            benefits: [
              "Verified venue & technical specification screening",
              "Dedicated on-site production coordinator",
              "25/50/25 milestone escrow payment protection",
              found.discount ? `${found.discount}% package bundle savings` : "Itemized transparent pricing",
            ],
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id, staticPkg]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] text-[#18181B] font-outfit">
        <Navbar />
        <div className="mx-auto max-w-4xl py-20 px-4 text-center text-sm text-slate-500">
          Loading package details...
        </div>
        <Footer />
      </div>
    );
  }

  if (!pkg) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] text-[#18181B] font-outfit">
        <Navbar />
        <div className="mx-auto max-w-4xl py-20 px-4 text-center space-y-4">
          <h1 className="text-2xl font-bold">Package not found</h1>
          <Link href="/#packages" className="inline-block rounded-xl bg-[#18181B] px-5 py-2.5 text-xs font-bold text-white">
            Back to Packages
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#18181B] font-outfit">
      <Navbar />
      <PlanWithAiModal
        isOpen={callbackOpen}
        onClose={() => setCallbackOpen(false)}
        selectedItemName={`${pkg.name} Package`}
        selectedItemType="package"
      />

      <div className="mx-auto max-w-4xl py-10 px-4 sm:px-6 lg:px-8 space-y-8">
        <Link
          href="/#packages"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#18181B]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Packages</span>
        </Link>

        <div className="rounded-3xl border border-[#E8E2D5] bg-white p-8 sm:p-10 shadow-sm space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-100 pb-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#B8860B]">
                {pkg.tierLabel}
              </p>
              <h1 className="text-3xl sm:text-4xl font-black text-[#18181B] mt-1">
                {pkg.name}
              </h1>
              <p className="text-sm text-slate-600 mt-2 max-w-xl leading-relaxed">
                {pkg.summary}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                Starting Investment
              </p>
              <p className="text-2xl font-black text-[#18181B]">{pkg.priceLabel}</p>
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
              What&apos;s Included
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {pkg.benefits.map((b, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 rounded-2xl bg-[#FAF8F5] border border-[#E8E2D5] p-4 text-sm text-[#18181B]"
                >
                  <CheckCircle2 className="h-4 w-4 text-[#B8860B] shrink-0 mt-0.5" />
                  <span>{b}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <ShieldCheck className="h-4 w-4" />
              <span>25/50/25 Milestone Escrow Protected</span>
            </span>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setCallbackOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
              >
                <PhoneCall className="h-4 w-4" />
                <span>Plan with This Package</span>
              </button>
              <a
                href={`https://wa.me/918000093812?text=${encodeURIComponent(`Hi Eventalogy! I want details on the ${pkg.name} package.`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs font-bold text-[#18181B] hover:border-slate-300 transition-colors"
              >
                <MessageCircle className="h-4 w-4 text-emerald-600" />
                <span>WhatsApp (8000093812)</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}
