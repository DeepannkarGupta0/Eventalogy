import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://eventalogy.com").replace(/\/+$/, "");
  const now = new Date();

  const staticRoutes = [
    "",
    "/app",
    "/browse",
    "/services",
    "/pricing",
    "/cost-estimator",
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

  return staticRoutes.map((route) => ({
    url: `${base}${route}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: route === "" ? 1 : 0.7,
  }));
}
