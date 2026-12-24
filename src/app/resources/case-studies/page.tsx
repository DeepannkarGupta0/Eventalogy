import SitemapPageShell from "@/components/SitemapPageShell";

export default function CaseStudiesPage() {
  return (
    <SitemapPageShell
      eyebrow="How teams plan"
      title="Ways teams plan with Eventalogy"
      subtitle="Examples of how the workspace fits different kinds of events. We publish verified customer stories only when the customer approves them."
      cards={[
        {
          tag: "Corporate events",
          title: "Summits and launches",
          body: "Collect venue options, stage and AV quotes and a clear budget in one brief before confirming anything.",
        },
        {
          tag: "Weddings & sangeets",
          title: "Multi-day celebrations",
          body: "Keep venue, catering, decor and production quotes together, with dates and guest counts in one place.",
        },
        {
          tag: "Concerts & fests",
          title: "Stages, sound and power",
          body: "Put stage, audio, lighting and power requirements in a shared plan that vendors can quote against.",
        },
      ]}
      note="We do not publish customer names or budgets without permission. Have a story you would like to share? Message us on WhatsApp."
    />
  );
}
