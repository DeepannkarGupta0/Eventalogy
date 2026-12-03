import SitemapPageShell from "@/components/SitemapPageShell";

export default function BlogPage() {
  return (
    <SitemapPageShell
      eyebrow="Resources • Blog & Newsroom"
      title="Event Engineering Guides & Insights"
      subtitle="Practical playbooks on venue power checks, NBC 2016 crowd safety, acoustic curfews, and transparent event budgeting across India."
      cards={[
        { tag: "Technical Guide", title: "How to Check Venue 3-Phase Power Before Booking", body: "Avoid last-minute generator surprises by verifying kVA capacity and ATS changeover specs upfront." },
        { tag: "Safety", title: "NBC 2016 Egress Rules for 500+ Guest Events", body: "Why clear aisle widths and dual emergency exits matter for every indoor convention and banquet." },
        { tag: "Finance", title: "Why 25/50/25 Milestone Escrow Beats Cash Advances", body: "Protect your event budget with verified delivery gates at booking, load-in, and clean strike." },
      ]}
    />
  );
}
