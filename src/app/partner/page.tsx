import SitemapPageShell from "@/components/SitemapPageShell";

export default function PartnerPage() {
  return (
    <SitemapPageShell
      eyebrow="Company • Partner With Us"
      title="List Your Venue or Production Team on Eventalogy"
      subtitle="Connect directly with verified event budgets, structured technical briefs, and guaranteed 25/50/25 milestone escrow payouts."
      ctaLabel="Open Vendor / Venue Portal"
      ctaHref="/studio/become-vendor"
      cards={[
        { tag: "Venues", title: "Palaces, Resorts & Convention Halls", body: "Showcase your exact capacity, power feed, and spaces to high-intent corporate and wedding hosts." },
        { tag: "Vendors", title: "Audio, Lighting, Catering & Decor", body: "Receive clear itemized briefs instead of vague inquiries, with milestone-protected payouts." },
        { tag: "Fast Onboarding", title: "5-Tier KYC & Instant Listing", body: "Register directly through our Web App studio and appear in the live Eventalogy catalog." },
      ]}
    />
  );
}
