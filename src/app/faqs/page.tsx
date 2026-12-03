import SitemapPageShell from "@/components/SitemapPageShell";

export default function FaqsPage() {
  return (
    <SitemapPageShell
      eyebrow="Support • FAQs"
      title="Frequently Asked Questions"
      subtitle="Quick answers on how Eventalogy plans events, protects payments, and verifies venues and vendors."
      cards={[
        { tag: "Planning", title: "How does Direct-to-Planner work?", body: "Pick any venue, vendor, or package, sign in once, and our planner builds your itemized pre-quote and shares it with you and our team." },
        { tag: "Payments", title: "How does 25/50/25 Milestone Escrow work?", body: "25% locks the booking, 50% releases at verified load-in & soundcheck, and 25% releases after clean strike." },
        { tag: "Partners", title: "How do I list my venue or vendor business?", body: "Go to Partner With Us (/partner) or Open Web App (/app) to submit your KYC and inventory details." },
      ]}
    />
  );
}
