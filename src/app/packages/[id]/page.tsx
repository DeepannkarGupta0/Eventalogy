"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, MessageCircle } from "lucide-react";
import PlanWithAiModal from "@/components/PlanWithAiModal";
import { getPublicApiBase } from "@/lib/catalogApi";

interface PublicPackage {
  id: string;
  name: string;
  description: string;
  price: number | null;
  discount: number;
  servicesCount: number;
}

export default function PackageDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [planOpen, setPlanOpen] = useState(false);
  const [pkg, setPkg] = useState<PublicPackage | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setFailed(false);
      try {
        const res = await fetch(`${getPublicApiBase()}/api/public/catalog?tab=all&limit=12`);
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) throw new Error("failed");
        const found = Array.isArray(data.packages)
          ? data.packages.find((p: any) => String(p.id) === id)
          : null;
        if (!cancelled) {
          if (found) {
            setPkg({
              id: String(found.id),
              name: String(found.name || "Event package"),
              description: String(found.description || ""),
              price: typeof found.price === "number" ? found.price : null,
              discount: typeof found.discount === "number" ? found.discount : 0,
              servicesCount: typeof found.servicesCount === "number" ? found.servicesCount : 0,
            });
          } else {
            setPkg(null);
          }
        }
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center text-sm text-textSecondary">
        Loading package details...
      </div>
    );
  }

  if (failed) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center">
        <h1 className="font-playfair text-2xl font-bold text-textPrimary">
          Couldn&apos;t load this package
        </h1>
        <p className="mt-2 text-sm text-textSecondary">
          Check your connection and try again.
        </p>
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          className="mt-5 rounded-xl bg-textPrimary px-5 py-2.5 text-sm font-semibold text-white"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!pkg) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center">
        <h1 className="font-playfair text-2xl font-bold text-textPrimary">Package not found</h1>
        <p className="mt-2 text-sm text-textSecondary">
          This package may have been removed or is no longer listed.
        </p>
        <Link
          href="/pricing"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-textPrimary px-5 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to packages</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-background text-textPrimary">
      <PlanWithAiModal
        isOpen={planOpen}
        onClose={() => setPlanOpen(false)}
        selectedItemName={`${pkg.name} package`}
        selectedItemType="package"
      />
      <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
        <Link
          href="/pricing"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-textSecondary hover:text-textPrimary"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to packages</span>
        </Link>

        <div className="space-y-8 rounded-2xl border border-borderLight bg-surface p-6 shadow-sm sm:p-10">
          <div className="flex flex-col justify-between gap-4 border-b border-borderLight pb-6 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold text-brand-goldDark">
                {pkg.servicesCount > 0
                  ? `${pkg.servicesCount} ${pkg.servicesCount === 1 ? "service" : "services"} included`
                  : "Event package"}
              </p>
              <h1 className="mt-2 font-playfair text-3xl font-bold text-textPrimary sm:text-4xl">
                {pkg.name}
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-textSecondary">
                {pkg.description || "Contact the event team for the full inclusion list."}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-semibold text-textSecondary">Starting price</p>
              <p className="mt-1 text-2xl font-bold text-textPrimary">
                {pkg.price ? `₹${pkg.price.toLocaleString("en-IN")}` : "On request"}
              </p>
              {pkg.discount > 0 && (
                <p className="mt-1 text-xs font-semibold text-emerald-700">
                  {pkg.discount}% bundle discount listed
                </p>
              )}
            </div>
          </div>

          <p className="text-sm leading-relaxed text-textSecondary">
            Final inclusions, taxes and availability are confirmed by the venue or partner in a
            written quote. Nothing is charged until you accept a quote in the planning studio.
          </p>

          <div className="flex flex-wrap gap-3 border-t border-borderLight pt-6">
            <button
              type="button"
              onClick={() => setPlanOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-textPrimary px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-goldDark"
            >
              <span>Plan with this package</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <a
              href={`https://wa.me/918000093812?text=${encodeURIComponent(`Hi Eventology! I'd like details on the ${pkg.name} package.`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-borderLight bg-background px-5 py-3 text-sm font-semibold text-textPrimary hover:border-brand-gold"
            >
              <MessageCircle className="h-4 w-4 text-brand-goldDark" />
              <span>Ask on WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
