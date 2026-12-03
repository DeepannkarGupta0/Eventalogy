import SitemapPageShell from "@/components/SitemapPageShell";

export default function CaseStudiesPage() {
  return (
    <SitemapPageShell
      eyebrow="Resources • Case Studies"
      title="Verified Events Delivered Across India"
      subtitle="See how planners, families, and corporate teams use Eventalogy to source venues, coordinate vendors, and execute without surprises."
      cards={[
        { tag: "Bengaluru • 200 Pax", title: "Corporate Tech Summit & Keynote", body: "Pillarless ballroom, 16ft LED stage, line-array audio, and itemized GST billing delivered under ₹12L." },
        { tag: "Jaipur • 650 Pax", title: "Heritage Courtyard Wedding & Sangeet", body: "Multi-day palace hospitality, custom mandap architecture, and FSSAI-certified banquet fleet." },
        { tag: "Raipur • 2,000 Pax", title: "Outdoor Live Concert & Arena Setup", body: "250A main power feed, ballasted truss rigging, and acoustic perimeter curfew compliance." },
      ]}
    />
  );
}
