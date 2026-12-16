import SitemapPageShell from "@/components/SitemapPageShell";

export default function AboutPage() {
  return (
    <SitemapPageShell
      eyebrow="Company • About Us"
      title="Bringing Engineering Rigor to Indian Events"
      subtitle="Eventology India combines curated venue and vendor discovery with thorough safety screening and milestone escrow so every celebration runs smoothly."
      cards={[
        { tag: "Curated Venues", title: "Verified Space Inventory", body: "From heritage palaces and resorts to pillarless convention halls across major Indian cities." },
        { tag: "Vetted Partners", title: "KYC-Verified Production", body: "Audio, lighting, trussing, catering, and power teams verified for reliability and compliance." },
        { tag: "Zero Hidden Risk", title: "25/50/25 Milestone Escrow", body: "Funds are held securely and released only as booking, load-in, and strike milestones are met." },
      ]}
    />
  );
}
