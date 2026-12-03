import SitemapPageShell from "@/components/SitemapPageShell";

export default function CostEstimatorPage() {
  return (
    <SitemapPageShell
      eyebrow="Product • Cost Estimate"
      title="Transparent Event Cost Estimation"
      subtitle="Understand how your budget splits across venue tariffs, AV & decor production, catering, and power backup before you commit."
      ctaLabel="Open Live Concierge"
      ctaHref="/#demo-planner"
      cards={[
        { tag: "45% Allocation", title: "Venue & Hospitality", body: "Hall or lawn rental, guest seating, and FSSAI-certified catering packages scaled to your headcount." },
        { tag: "35% Allocation", title: "Stage, Audio & Decor", body: "Itemized equipment BOM covering sound, lighting truss, LED screens, and floral/stage styling." },
        { tag: "20% Allocation", title: "Power, Ops & Contingency", body: "Silent DG backup, cabling, on-site crew, and a protected buffer under 25/50/25 milestone escrow." },
      ]}
    />
  );
}
