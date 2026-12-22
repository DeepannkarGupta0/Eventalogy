import SitemapPageShell from "@/components/SitemapPageShell";

export default function AboutPage() {
  return (
    <SitemapPageShell
      eyebrow="About Eventology"
      title="Event planning without the guesswork"
      subtitle="Eventology brings venues, production partners and planning tools together so you can compare real options and keep every decision in one place."
      cards={[
        {
          tag: "For customers",
          title: "Plan and compare in one workspace",
          body: "Describe your event, review matching venues and vendor quotes, and see the itemised budget before you commit.",
        },
        {
          tag: "For venues & vendors",
          title: "Clear briefs, fewer calls",
          body: "Partners receive structured requests with dates, guest counts and requirements, and can send quotes from their dashboard.",
        },
        {
          tag: "How we work",
          title: "Plain records, no surprises",
          body: "Quotes, approvals and payment milestones are recorded on each booking so both sides know what is confirmed.",
          href: "/escrow",
          cta: "See how payments work",
        },
      ]}
      note="Eventology is based in Raipur, Chhattisgarh and works with venues and production partners across India."
    />
  );
}
