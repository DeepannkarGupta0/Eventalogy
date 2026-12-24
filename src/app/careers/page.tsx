import SitemapPageShell from "@/components/SitemapPageShell";

export default function CareersPage() {
  return (
    <SitemapPageShell
      eyebrow="Careers"
      title="Come build Eventalogy with us"
      subtitle="We are a small team building practical tools for event planners, venues and production partners across India."
      ctaLabel="Message us on WhatsApp"
      ctaHref="https://wa.me/918000093812?text=Hi%20Eventalogy!%20I%27d%20like%20to%20talk%20about%20working%20with%20you."
      cards={[
        {
          tag: "Product & engineering",
          title: "Web and Flutter apps",
          body: "We build the planning studio, vendor dashboards, payment flows and venue layout tools.",
        },
        {
          tag: "Partnerships",
          title: "Venue & vendor onboarding",
          body: "We work with venues, caterers and production teams to keep listings accurate and helpful.",
        },
        {
          tag: "Support",
          title: "Customer help desk",
          body: "We help customers and partners over WhatsApp and email when a booking or listing needs attention.",
        },
      ]}
      note="No specific roles are listed right now. If you'd like to introduce yourself, message us on WhatsApp with what you do and a link to your work."
    />
  );
}
