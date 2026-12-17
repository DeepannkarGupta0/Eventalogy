import { Navbar } from "@/components/Navbar";
import { Hero } from "@/components/Hero";
import { WorkflowPreview } from "@/components/WorkflowPreview";
import { ConnectorsDirectory } from "@/components/ConnectorsDirectory";
import { SkillsSection } from "@/components/SkillsSection";
import { ReleasesSection } from "@/components/ReleasesSection";
import { Footer } from "@/components/Footer";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-midnight text-text-primary">
      <Navbar />
      <main className="flex-1">
        <Hero />
        <WorkflowPreview />
        <ConnectorsDirectory />
        <SkillsSection />
        <ReleasesSection />
      </main>
      <Footer />
    </div>
  );
}
