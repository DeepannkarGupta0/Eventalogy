import Link from "next/link";
import { ShieldCheck, MessageCircle, ArrowUpRight } from "lucide-react";

export default function Footer() {
  return (
    <footer className="relative z-10 border-t border-[#E8E2D5] bg-[#141518] text-slate-400 py-14 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <img src="/logo.png" alt="Eventalogy" className="h-9 w-9 rounded-lg object-contain" />
              <span className="font-outfit text-lg font-bold tracking-widest text-white uppercase">
                EVENTALOGY
              </span>
            </div>
            <p className="text-sm leading-relaxed text-slate-400 max-w-md">
              Curated luxury venues, verified production partners, and transparent 25/50/25 milestone escrow for weddings, corporate summits, and live concerts across India.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <a
                href="https://wa.me/918000093812?text=Hi%20Eventalogy!%20I%20would%20like%20to%20plan%20an%20event."
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
              >
                <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
                <span>WhatsApp: +91 80000 93812</span>
              </a>
            </div>
          </div>

          {/* Marketplace & Studio */}
          <div>
            <h3 className="text-xs font-bold tracking-widest text-white uppercase mb-4">
              Explore
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/browse?tab=venues" className="hover:text-white transition-colors">
                  Browse Venues
                </Link>
              </li>
              <li>
                <Link href="/browse?tab=vendors" className="hover:text-white transition-colors">
                  Browse Vendors
                </Link>
              </li>
              <li>
                <Link href="/#packages" className="hover:text-white transition-colors">
                  Event Packages
                </Link>
              </li>
              <li>
                <Link href="/app" className="text-[#FDE68A] font-semibold hover:underline inline-flex items-center gap-1">
                  <span>Open Web App</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </li>
            </ul>
          </div>

          {/* Terms & Policies */}
          <div>
            <h3 className="text-xs font-bold tracking-widest text-white uppercase mb-4">
              Terms &amp; Policies
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/about" className="hover:text-white transition-colors">
                  About Us &amp; Team
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white transition-colors">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/escrow" className="hover:text-white transition-colors flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Milestone Escrow Policy</span>
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white transition-colors">
                  Contact &amp; Support
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>&copy; {new Date().getFullYear()} Aavni Enterprises Pvt Ltd &amp; Eventalogy India &bull; CCC Building, NIT Raipur, GE Road, Raipur CG.</p>
          <div className="flex items-center gap-5">
            <Link href="/about" className="hover:text-slate-300">About</Link>
            <Link href="/terms" className="hover:text-slate-300">Terms</Link>
            <Link href="/privacy" className="hover:text-slate-300">Privacy</Link>
            <Link href="/escrow" className="hover:text-slate-300">Escrow</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
