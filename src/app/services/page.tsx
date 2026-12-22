import SitemapPageShell from "@/components/SitemapPageShell";

export default function ServicesPage() {
  return (
    <SitemapPageShell
      eyebrow="What you can plan"
      title="Plan the whole event, or just the part you need quotes for"
      subtitle="Eventology is built around real venue and vendor listings and quotes. Start with a short brief and add to it as you go."
      cards={[
        {
          tag: "Weddings & celebrations",
          title: "Venues, catering, decor & production",
          body: "Plan venues, catering, decor, photography and production for weddings, sangeets and receptions.",
          href: "/browse?tab=venues",
          cta: "Browse venues",
        },
        {
          tag: "Corporate events",
          title: "Summits, launches & award nights",
          body: "Find convention halls and production teams and compare their quotes against the same brief.",
          href: "/browse?tab=vendors",
          cta: "Browse vendors",
        },
        {
          tag: "Concerts & shows",
          title: "Stage, audio, lighting & power",
          body: "Put stage, audio, lighting and power requirements in one brief so vendors quote on the same scope.",
          href: "/app",
          cta: "Start a plan",
        },
      ]}
    />
  );
}
