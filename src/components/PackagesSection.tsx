"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PACKAGES_CATALOG, type PackageItem } from "@/data/catalog";

interface PackagesSectionProps {
  livePackages?: PackageItem[];
}

export default function PackagesSection({ livePackages }: PackagesSectionProps) {
  const packages = livePackages && livePackages.length > 0 ? livePackages.slice(0, 3) : PACKAGES_CATALOG;

  const getThemeClasses = (theme: PackageItem["theme"], idx: number) => {
    const resolved = theme || (idx === 0 ? "ebony" : idx === 1 ? "ivory" : "jade");
    if (resolved === "ebony") {
      return "bg-[#111215] text-white border-[#27272A]";
    }
    if (resolved === "jade") {
      return "bg-[#133C38] text-white border-[#1E524D]";
    }
    return "bg-[#F4EFE6] text-[#18181B] border-[#E5DEC9]";
  };

  return (
    <section id="packages" className="relative z-10 bg-white py-16 lg:py-20 px-4 sm:px-6 lg:px-8 border-b border-[#E8E2D5]">
      <div className="mx-auto max-w-6xl space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="font-outfit text-2xl sm:text-4xl font-bold tracking-tight text-[#18181B]">
            Your Key to Seamless Celebrations
          </h2>
          <p className="text-sm text-slate-600">
            Select a curated production tier to inspect full inclusions, deliverables, and pricing.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {packages.map((pkg, idx) => {
            const isLight = (pkg.theme || (idx === 1 ? "ivory" : "ebony")) === "ivory";
            return (
              <Link
                key={pkg.id}
                href={`/packages/${pkg.id}`}
                style={{
                  boxShadow:
                    idx === 1
                      ? "0 4px 12px rgba(24,24,27,0.06), 0 24px 50px -20px rgba(184,134,11,0.22)"
                      : "0 2px 6px rgba(24,24,27,0.06), 0 20px 44px -20px rgba(24,24,27,0.18)",
                }}
                className={`relative group rounded-2xl border p-7 flex flex-col justify-between transition-all duration-300 hover:-translate-y-1.5 ${getThemeClasses(
                  pkg.theme,
                  idx
                )}`}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-[#D4AF37]/75 to-transparent"
                />
                <div className="space-y-5">
                  <div className="border-b border-current/15 pb-4">
                    <p className="text-xl font-bold tracking-wide uppercase">
                      {pkg.name}
                    </p>
                    <p className={`text-xs mt-1 ${isLight ? "text-slate-600" : "text-white/70"}`}>
                      {pkg.tierLabel}
                    </p>
                  </div>

                  <p className={`text-sm leading-relaxed ${isLight ? "text-slate-700" : "text-white/85"}`}>
                    {pkg.summary}
                  </p>

                  <div className="space-y-2">
                    <p className={`text-xs font-bold uppercase tracking-wider ${isLight ? "text-slate-500" : "text-white/60"}`}>
                      Includes:
                    </p>
                    <ul className={`space-y-1.5 text-xs leading-relaxed ${isLight ? "text-slate-700" : "text-white/85"}`}>
                      {pkg.benefits.slice(0, 4).map((b, i) => (
                        <li key={i}>• {b}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-6 mt-6 border-t border-current/15 flex items-center justify-between">
                  <span className="text-sm font-bold">{pkg.priceLabel}</span>
                  <span className="inline-flex items-center gap-1 text-xs font-bold group-hover:translate-x-0.5 transition-transform">
                    <span>View Details</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
