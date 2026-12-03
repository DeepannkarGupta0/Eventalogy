import SitemapPageShell from "@/components/SitemapPageShell";

export default function TeamPage() {
  return (
    <SitemapPageShell
      eyebrow="Company • Our Team"
      title="Built by Engineers & Event Directors"
      subtitle="Originated at NIT Raipur, our team unites full-stack systems engineering with real-world event production and hospitality operations."
      cards={[
        { tag: "Operations & Strategy", title: "Eventology India Directorate", body: "Leading venue partnerships, vendor KYC verification, and live celebration execution across India." },
        { tag: "Platform Engineering", title: "Multi-Agent & Spatial Systems", body: "Building deterministic safety checks, 2D schematics, and seamless cross-platform planning tools." },
        { tag: "Concierge Desk", title: "24/7 WhatsApp & Studio Support", body: "Direct human + digital coordination from initial brief through final event strike." },
      ]}
    />
  );
}
