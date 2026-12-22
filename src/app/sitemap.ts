import type { MetadataRoute } from "next";
import { VENUES_CATALOG, VENDORS_CATALOG, PACKAGES_CATALOG } from "@/data/catalog";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://eventology.in").replace(/\/+$/, "");
  const now = new Date();

  const staticRoutes = [
    "",
    "/app",
    "/browse",
    "/services",
    "/pricing",
    "/cost-estimator",
    "/venues",
    "/vendors",
    "/escrow",
    "/about",
    "/team",
    "/careers",
    "/partner",
    "/testimonials",
    "/support",
    "/faqs",
    "/contact",
    "/technology",
    "/releases",
    "/resources/blog",
    "/resources/case-studies",
    "/resources/templates",
    "/privacy",
    "/terms",
  ];

  return [
    ...staticRoutes.map((route) => ({
      url: `${base}${route}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: route === "" ? 1 : 0.7,
    })),
    ...VENUES_CATALOG.map((venue) => ({
      url: `${base}/browse/${venue.id}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...VENDORS_CATALOG.map((vendor) => ({
      url: `${base}/browse/${vendor.id}`,
      lastModified: now,
      priority: 0.6,
    })),
    ...PACKAGES_CATALOG.map((pkg) => ({
      url: `${base}/packages/${pkg.id}`,
      lastModified: now,
      priority: 0.6,
    })),
  ];
}
