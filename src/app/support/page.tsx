import SitemapPageShell from "@/components/SitemapPageShell";

export default function SupportPage() {
  return (
    <SitemapPageShell
      eyebrow="Support"
      title="Get help from the Eventalogy team"
      subtitle="Tell us what is going on and we will help. WhatsApp is the fastest way to reach us."
      ctaLabel="Chat on WhatsApp"
      ctaHref="https://wa.me/918000093812?text=Hi%20Eventalogy!%20I%20need%20help."
      cards={[
        {
          tag: "WhatsApp",
          title: "+91 80000 93812",
          body: "For help with an event plan, a booking, or listing your business. Include your booking or event reference if you have one.",
          href: "https://wa.me/918000093812?text=Hi%20Eventalogy!%20I%20need%20help.",
          cta: "Open WhatsApp",
        },
        {
          tag: "Data & privacy",
          title: "privacy@eventology.in",
          body: "To request a copy or correction of your personal data, or for any privacy question.",
          href: "mailto:privacy@eventology.in",
          cta: "Send an email",
        },
        {
          tag: "Policies",
          title: "Privacy & terms",
          body: "Read how we handle personal data, the rules for using Eventalogy, and how payments and milestones work.",
          href: "/privacy",
          cta: "Read privacy policy",
        },
        {
          tag: "Payments",
          title: "Milestones & settlement",
          body: "Understand when a booking is marked paid, how completion is reviewed and how vendor settlements are recorded.",
          href: "/escrow",
          cta: "Read payment guide",
        },
      ]}
      note="We do not provide a 24/7 phone line. Messages sent on WhatsApp are answered in order during working hours."
    />
  );
}
