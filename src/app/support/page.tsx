import SitemapPageShell from "@/components/SitemapPageShell";

export default function SupportPage() {
  return (
    <SitemapPageShell
      eyebrow="Support • Helpdesk"
      title="We Are Here to Help"
      subtitle="Reach our support and production desk directly for booking help, venue/vendor onboarding, or escrow questions."
      ctaLabel="Chat on WhatsApp (8000093812)"
      ctaHref="https://wa.me/918000093812?text=Hi%20Eventalogy%20Support!"
      cards={[
        { tag: "WhatsApp Desk", title: "+91 80000 93812", body: "Fastest response for active event planning, venue availability, and vendor onboarding." },
        { tag: "Email Support", title: "info.desienterprises@gmail.com", body: "For formal documentation, grievance redressal, or partnership inquiries (response within 15 days)." },
        { tag: "Legal & Policies", title: "Privacy, Terms & Escrow", body: "Review our Indian IT Act Privacy Policy, Terms of Service, and 25/50/25 Escrow Governance." },
      ]}
    />
  );
}
