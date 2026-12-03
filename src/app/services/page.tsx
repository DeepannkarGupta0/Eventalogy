import SitemapPageShell from "@/components/SitemapPageShell";

export default function ServicesPage() {
  return (
    <SitemapPageShell
      eyebrow="Product • Our Services"
      title="Every Event Format, Engineered End-to-End"
      subtitle="From intimate birthdays and royal weddings to corporate summits and college fests, Eventalogy unifies venue sourcing, production, and milestone escrow."
      cards={[
        { tag: "Weddings & Social", title: "Royal Weddings & Sangeets", body: "Heritage palaces, mandap architecture, hospitality fleets, and full multi-day celebration management." },
        { tag: "Corporate & MICE", title: "Summits, Launches & Offsites", body: "Pillarless convention halls, 4K LED stages, breakout coordination, and GST-compliant billing." },
        { tag: "Live & Campus", title: "Concerts & College Fests", body: "Line-array audio, trussing with wind-load ballast checks, silent DG power, and crowd egress planning." },
      ]}
    />
  );
}
