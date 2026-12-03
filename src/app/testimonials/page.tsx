import SitemapPageShell from "@/components/SitemapPageShell";

export default function TestimonialsPage() {
  return (
    <SitemapPageShell
      eyebrow="Company • Testimonials"
      title="Trusted by Hosts, Corporates & Planners"
      subtitle="Why families, college fest committees, and corporate teams choose Eventalogy over fragmented local directories."
      cards={[
        { tag: "Corporate Summit • Bengaluru", title: "Zero Surprises on AV & Power", body: "Having the hall power feed, LED specs, and itemized BOM verified before paying saved us days of back-and-forth." },
        { tag: "Destination Wedding • Jaipur", title: "Milestone Escrow Peace of Mind", body: "Knowing payouts only released on confirmed load-in and setup made coordinating multiple vendors stress-free." },
        { tag: "Annual Fest • Raipur", title: "One Desk for Everything", body: "From stage trussing and line-array sound to permissions and scheduling, everything stayed in one clean plan." },
      ]}
    />
  );
}
