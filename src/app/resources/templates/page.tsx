import SitemapPageShell from "@/components/SitemapPageShell";

export default function TemplatesPage() {
  return (
    <SitemapPageShell
      eyebrow="Checklists"
      title="Checklists to use before you send a brief"
      subtitle="A few practical lists to keep in front of you while planning an event."
      cards={[
        {
          tag: "Event brief",
          title: "What to include",
          body: "Date, city, venue preference, guest count, budget range, services you need, and any must-have requirements.",
        },
        {
          tag: "Run of show",
          title: "Basic schedule blocks",
          body: "Load-in, soundcheck, guest entry, main programme, vendor meal breaks and pack-down — each with a time and a responsible person.",
        },
        {
          tag: "Quotes",
          title: "Compare like with like",
          body: "Ask every vendor the same scope questions and check what is included, what is extra and when payment is due.",
        },
      ]}
      note="There are no downloads here yet. Use these lists as a guide, or start a brief in the planning studio and the plan will fill in the structure for you."
    />
  );
}
