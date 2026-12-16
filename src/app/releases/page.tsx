import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ReleasesClientView from "@/components/ReleasesClientView";

export const metadata: Metadata = {
  title: "Releases, MCP Server & AI Skills | Eventalogy",
  description:
    "Download verified Eventalogy releases: @eventology/mcp stdio package, eventology-planner AI Skill, 7 AI client config presets, remote MCP endpoint, Web Studio, and Android APK v1.1.0.",
};

export default function ReleasesPage() {
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#18181B] font-outfit antialiased flex flex-col selection:bg-[#FDE68A] selection:text-[#78350F]">
      <Navbar />
      <ReleasesClientView />
      <Footer />
    </div>
  );
}
