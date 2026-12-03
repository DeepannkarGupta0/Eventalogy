import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PackagesSection from "@/components/PackagesSection";
import { PACKAGES_CATALOG } from "@/data/catalog";

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#18181B] font-outfit">
      <Navbar />
      <div className="bg-white border-b border-[#E8E2D5] py-12 px-4 sm:px-6 lg:px-8 text-center">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#B8860B]">
          Product &bull; Pricing Bifurcation
        </p>
        <h1 className="text-3xl sm:text-5xl font-black mt-2">
          Transparent India-First Pricing
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto mt-3">
          Start with a curated tier or build a custom itemized BOM inside the Eventalogy Web App — protected by 25/50/25 milestone escrow.
        </p>
      </div>
      <PackagesSection livePackages={PACKAGES_CATALOG} />
      <Footer />
    </div>
  );
}
