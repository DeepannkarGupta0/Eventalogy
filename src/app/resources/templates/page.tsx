import SitemapPageShell from "@/components/SitemapPageShell";

export default function TemplatesPage() {
  return (
    <SitemapPageShell
      eyebrow="Resources • Event Templates"
      title="Ready-to-Use Event Briefs & Schedules"
      subtitle="Start faster with structured run-of-show templates, equipment checklists, and venue screening briefs."
      cards={[
        { tag: "Corporate", title: "1-Day Conference Run-of-Show", body: "Load-in, AV soundcheck, registration, keynote blocks, breakout transitions, and strike schedule." },
        { tag: "Wedding", title: "2-Day Destination Wedding Brief", body: "Airport transfers, mehendi, sangeet soundcheck, baraat logistics, and mandap lighting cues." },
        { tag: "Fest / Live", title: "Campus Fest Technical Rider", body: "Stage plot, monitor wedges, wireless RF channels, and generator distribution checklist." },
      ]}
    />
  );
}
