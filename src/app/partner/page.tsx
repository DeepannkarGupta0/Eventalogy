import SitemapPageShell from "@/components/SitemapPageShell";

export default function PartnerPage() {
  return (
    <SitemapPageShell
      eyebrow="Partner with us"
      title="List your venue or production service on Eventalogy"
      subtitle="Receive structured quote requests from customers and keep your listing details accurate and up to date."
      ctaLabel="Apply as a partner"
      ctaHref="/app"
      cards={[
        {
          tag: "Venues",
          title: "Palaces, resorts, lawns & convention halls",
          body: "Add your capacity, location, amenities and pricing so customers can compare your space with others.",
        },
        {
          tag: "Production partners",
          title: "Audio, lighting, video, power, staging & catering",
          body: "Get quote requests that include the event brief, and reply with an itemised quote.",
        },
        {
          tag: "Verification",
          title: "What we ask for",
          body: "Business details and KYC documents are reviewed before an active listing is shown in the catalog.",
          href: "/contact",
          cta: "Ask a question",
        },
        {
          tag: "Venues & vendors",
          title: "partners@eventalogy.com",
          body: "For venue and vendor onboarding, listing questions and partnership enquiries.",
          href: "mailto:partners@eventalogy.com",
          cta: "Email the partner team",
        },
        {
          tag: "Sponsorships",
          title: "sponsors@eventalogy.com",
          body: "For event sponsorships, brand collaborations and community programmes.",
          href: "mailto:sponsors@eventalogy.com",
          cta: "Email the sponsorship team",
        },
      ]}
      note="Partner accounts are reviewed by the event team. Reach us at partners@eventalogy.com for venue and vendor listings, or sponsors@eventalogy.com for sponsorships. Listings show only the details you add — no placeholder capacity or pricing."
    />
  );
}
