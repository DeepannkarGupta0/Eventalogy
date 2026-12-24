import SitemapPageShell from "@/components/SitemapPageShell";

export default function FaqsPage() {
  return (
    <SitemapPageShell
      eyebrow="FAQs"
      title="Frequently asked questions"
      subtitle="Short answers on planning, quotes, payments and listings. Can't find what you need? Message us on WhatsApp."
      cards={[
        {
          tag: "Planning",
          title: "How do I start an event plan?",
          body: "Open the planning studio and share the date, city, guest count, budget and services you need. You can review and change the plan as you go.",
          href: "/app",
          cta: "Open the planning studio",
        },
        {
          tag: "Quotes",
          title: "How do vendor quotes work?",
          body: "Vendors reply with itemised quotes. Compare them and accept the ones you want; accepting a quote records a payment milestone for that booking.",
          href: "/browse?tab=vendors",
          cta: "Browse vendors",
        },
        {
          tag: "Payments",
          title: "When is a booking marked paid?",
          body: "Only after the payment is verified on our server. Until then the booking shows as payment due.",
          href: "/escrow",
          cta: "See how payments work",
        },
        {
          tag: "Listings",
          title: "How do I list my venue or business?",
          body: "Create a partner account and submit your business details for review. Approved listings appear in the public catalog.",
          href: "/partner",
          cta: "Partner with Eventalogy",
        },
        {
          tag: "Safety checks",
          title: "Are floorplans a safety certificate?",
          body: "No. Floorplan checks are planning aids that flag possible issues like narrow exits. Always confirm final layouts with the venue and qualified professionals.",
          href: "/terms",
          cta: "Read the terms",
        },
        {
          tag: "Support",
          title: "How do I reach a person?",
          body: "Message us on WhatsApp with your booking or event reference. We reply there.",
          href: "/support",
          cta: "Contact support",
        },
      ]}
    />
  );
}
