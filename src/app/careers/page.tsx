import SitemapPageShell from "@/components/SitemapPageShell";

export default function CareersPage() {
  return (
    <SitemapPageShell
      eyebrow="Company • Careers"
      title="Build the Future of Event-Tech in India"
      subtitle="We're always looking for sharp engineers, production coordinators, and city partnerships leads."
      ctaLabel="Reach Out on WhatsApp"
      ctaHref="https://wa.me/918000093812?text=Hi%20Eventalogy!%20I%27d%20like%20to%20inquire%20about%20careers."
      cards={[
        { tag: "Engineering", title: "Full-Stack & Flutter Engineers", body: "Work on Next.js, TypeScript, LangGraph multi-agent pipelines, and Flutter cross-platform apps." },
        { tag: "Operations", title: "City Venue & Vendor Leads", body: "Onboard and verify premier venues, caterers, and AV production houses across Indian metros." },
        { tag: "Production", title: "On-Site Event Coordinators", body: "Manage load-in, soundcheck, and milestone sign-offs for flagship weddings and corporate summits." },
      ]}
    />
  );
}
