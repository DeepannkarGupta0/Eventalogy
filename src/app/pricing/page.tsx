"use client";

import { useCallback, useEffect, useState } from "react";
import PackagesSection, { type PublicPackageItem } from "@/components/PackagesSection";
import { getPublicApiBase } from "@/lib/catalogApi";

export default function PricingPage() {
  const [packages, setPackages] = useState<PublicPackageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadPackages = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch(`${getPublicApiBase()}/api/public/catalog?tab=all&limit=12`);
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) throw new Error("failed");
      const list: PublicPackageItem[] = Array.isArray(data.packages)
        ? data.packages.map((p: any) => ({
            id: String(p.id || ""),
            name: String(p.name || "Event package"),
            description: String(p.description || ""),
            price: typeof p.price === "number" ? p.price : null,
            discount: typeof p.discount === "number" ? p.discount : 0,
            servicesCount: typeof p.servicesCount === "number" ? p.servicesCount : 0,
          }))
        : [];
      setPackages(list.filter((p) => p.id));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPackages();
  }, [loadPackages]);

  return (
    <div className="bg-background text-textPrimary">
      <section className="border-b border-borderLight bg-surfaceWarm">
        <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <p className="text-sm font-semibold text-brand-goldDark">Packages</p>
          <h1 className="mt-3 font-playfair text-4xl font-bold tracking-tight text-textPrimary sm:text-5xl">
            Packages listed on Eventology
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-textSecondary">
            Packages are published by venues and partners. Prices, inclusions and availability are
            confirmed in a quote before you book — or start a custom brief if nothing fits.
          </p>
        </div>
      </section>
      <PackagesSection
        packages={packages}
        loading={loading}
        error={error}
        onRetry={loadPackages}
      />
    </div>
  );
}
