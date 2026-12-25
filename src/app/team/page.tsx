import SitemapPageShell from "@/components/SitemapPageShell";

export default function TeamPage() {
  return (
    <SitemapPageShell
      eyebrow="About the team"
      title="How Eventalogy is built"
      subtitle="Eventalogy is built by a small team at NIT Raipur, combining product engineering with event operations."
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
        {
          tag: "General enquiries",
          title: "info@eventalogy.com",
          body: "For general questions about Eventalogy, press or anything else — we will route it to the right person.",
          href: "mailto:info@eventalogy.com",
          cta: "Email us",
        },
      ]}
      note="Want to work or partner with us? Email info@eventalogy.com, hr@eventalogy.com for careers, partners@eventalogy.com for listings, or message us on WhatsApp and tell us what you do."
    />
  );
}
