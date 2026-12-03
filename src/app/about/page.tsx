import SitemapPageShell from "@/components/SitemapPageShell";

export default function AboutPage() {
  return (
    <SitemapPageShell
      eyebrow="Company • About Us"
      title="Bringing Engineering Rigor to Indian Events"
      subtitle="Eventology India combines curated venue & vendor discovery with deterministic safety screening and milestone escrow so every celebration runs without chaos."
      cards={[
        { tag: "5,600+ Venues", title: "Verified Space Inventory", body: "From heritage palaces and resorts to pillarless convention halls across 698 Indian locations." },
        { tag: "3,248+ Partners", title: "KYC-Vetted Production", body: "Audio, lighting, trussing, catering, and power teams verified for reliability and compliance." },
        { tag: "Zero Hidden Risk", title: "25/50/25 Milestone Escrow", body: "Funds are held securely and released only as booking, load-in, and strike milestones are met." },
      ]}
    />
  );
}
