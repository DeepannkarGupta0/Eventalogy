import SitemapPageShell from "@/components/SitemapPageShell";

export default function CostEstimatorPage() {
  return (
    <SitemapPageShell
      eyebrow="Costs"
      title="How event budgets are built"
      subtitle="An estimate is only useful if you can see what is inside it. In Eventalogy, costs are grouped so you can compare options and adjust before booking."
      ctaLabel="Start an event plan"
      ctaHref="/app"
      cards={[
        {
          tag: "Usually the largest line",
          title: "Venue",
          body: "Rental or minimum spend for the space, based on the dates and guest count you need.",
        },
        {
          tag: "Vendor quotes",
          title: "Production & decor",
          body: "Audio, lighting, stage, rigging, power and styling, quoted by vendors against your brief.",
        },
        {
          tag: "Per guest",
          title: "Catering & hospitality",
          body: "Food and service estimates per guest, plus any venue service charges that apply.",
        },
      ]}
      note="These are planning estimates built from vendor quotes, not a fixed price list. Open a brief in the planning studio to see itemised amounts for your event."
    />
  );
}
