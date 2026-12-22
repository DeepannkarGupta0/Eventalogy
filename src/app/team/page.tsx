import SitemapPageShell from "@/components/SitemapPageShell";

export default function TeamPage() {
  return (
    <SitemapPageShell
      eyebrow="About the team"
      title="How Eventology is built"
      subtitle="Eventology is built by a small team at NIT Raipur, combining product engineering with event operations."
      cards={[
        {
          tag: "Product & engineering",
          title: "Planning tools and apps",
          body: "We design and build the planning studio, vendor dashboards, payment tracking and venue layout tools.",
        },
        {
          tag: "Partnerships",
          title: "Venues and production partners",
          body: "We work with venues and production teams across India to keep listings accurate and useful.",
        },
        {
          tag: "Support",
          title: "Customer help desk",
          body: "We help customers and partners over WhatsApp and email when something needs a person.",
        },
      ]}
      note="Want to work or partner with us? Message us on WhatsApp and tell us what you do."
    />
  );
}
