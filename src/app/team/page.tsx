import SitemapPageShell from "@/components/SitemapPageShell";

export default function TeamPage() {
  return (
    <SitemapPageShell
      eyebrow="Company • Our Team"
      title="Built by Engineers & Event Directors"
      subtitle="Originated at NIT Raipur, our team unites full-stack systems engineering with real-world event production and hospitality operations."
      cards={[
        { tag: "Operations & Strategy", title: "Eventology India Directorate", body: "Leading venue partnerships, vendor KYC verification, and live celebration execution across India." },
        { tag: "Platform Engineering", title: "Spatial & Planning Systems", body: "Building practical safety checks, 2D floor plans, and reliable cross-platform planning tools." },
        { tag: "Concierge Desk", title: "WhatsApp & Studio Support", body: "Direct human and digital coordination from initial brief through final event wrap-up." },
      ]}
    />
  );
}
