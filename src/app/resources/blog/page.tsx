import SitemapPageShell from "@/components/SitemapPageShell";

export default function BlogPage() {
  return (
    <SitemapPageShell
      eyebrow="Planning notes"
      title="Event planning notes"
      subtitle="Practical things worth checking before you book a venue, accept a vendor quote or finalise a schedule."
      cards={[
        {
          tag: "Budget",
          title: "Three questions before you accept a quote",
          body: "What is included, what is charged extra, and when is each payment due? Compare the itemised total, not just the headline price.",
        },
        {
          tag: "Venues",
          title: "Check power and access for large setups",
          body: "Ask the venue about available power load, load-in times and lift or ramp access for your audio, lighting and staging plan.",
        },
        {
          tag: "Schedule",
          title: "Build a run of show you can actually follow",
          body: "List load-in, soundcheck, doors, main programme and pack-down with times and owners, then share it with every vendor.",
        },
        {
          tag: "Content & blog",
          title: "content@eventalogy.com",
          body: "For story ideas, corrections, guest posts or editorial enquiries — or read more at blog.eventalogy.com.",
          href: "mailto:content@eventalogy.com",
          cta: "Email the content team",
        },
      ]}
      note="These notes are general guidance, not a substitute for advice from your venue or a qualified professional. For editorial enquiries, write to content@eventalogy.com."
    />
  );
}
