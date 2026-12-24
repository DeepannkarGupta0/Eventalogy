"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { COMPANY_INFO } from "@/data/legacySiteData";

export default function Footer() {
  const pathname = usePathname();
  if (pathname?.startsWith("/masoom-sharma")) return null;

  return (
    <footer className="relative z-10 border-t border-[#E8E2D5] bg-[#141518] text-slate-400 py-14 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-8">
          {/* Brand */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <img src="/logo.png" alt="Eventalogy" className="h-9 w-9 rounded-lg object-contain" />
              <span className="font-outfit text-lg font-bold tracking-widest text-white uppercase">
                EVENTALOGY
              </span>
            </div>
            <p className="text-sm leading-relaxed text-slate-400 max-w-sm">
              Venues, production partners and event planning tools for weddings, corporate summits and live events across India.
            </p>
            <a
              href={COMPANY_INFO.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
            >
              <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
              <span>WhatsApp: {COMPANY_INFO.phone}</span>
            </a>
          </div>

          {/* Product */}
          <div>
            <h3 className="text-xs font-bold tracking-widest text-white uppercase mb-3">Product</h3>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li><Link href="/services" className="hover:text-white">Our Services</Link></li>
              <li><Link href="/browse" className="hover:text-white">Venues &amp; Vendors</Link></li>
              <li><Link href="/cost-estimator" className="hover:text-white">Cost Estimate</Link></li>
              <li><Link href="/app" className="hover:text-white">Create Your Event</Link></li>
              <li><Link href="/pricing" className="hover:text-white">Pricing</Link></li>
            </ul>
          </div>

          {/* Resources */}
          <div>
            <h3 className="text-xs font-bold tracking-widest text-white uppercase mb-3">Resources</h3>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li><Link href="/resources/blog" className="hover:text-white">Blog &amp; Newsroom</Link></li>
              <li><Link href="/resources/case-studies" className="hover:text-white">Case Studies</Link></li>
              <li><Link href="/resources/templates" className="hover:text-white">Event Templates</Link></li>
              <li><Link href="/escrow" className="hover:text-white">How payments work</Link></li>
              <li><Link href="/releases" className="hover:text-white">Releases &amp; developer tools</Link></li>
              <li><Link href="/app" className="hover:text-white">Download App</Link></li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <h3 className="text-xs font-bold tracking-widest text-white uppercase mb-3">Company</h3>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li><Link href="/about" className="hover:text-white">About Us</Link></li>
              <li><Link href="/team" className="hover:text-white">Our Team</Link></li>
              <li><Link href="/careers" className="hover:text-white">Careers</Link></li>
              <li><Link href="/partner" className="hover:text-white">Partner With Us</Link></li>
              <li><Link href="/testimonials" className="hover:text-white">Testimonials</Link></li>
            </ul>
          </div>

          {/* Support */}
          <div>
            <h3 className="text-xs font-bold tracking-widest text-white uppercase mb-3">Support</h3>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li><Link href="/support" className="hover:text-white">Helpdesk</Link></li>
              <li><Link href="/faqs" className="hover:text-white">FAQs</Link></li>
              <li><Link href="/privacy" className="hover:text-white">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-white">Terms of Service</Link></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>&copy; {new Date().getFullYear()} Eventalogy India. All rights reserved.</p>
          <div className="flex items-center gap-5">
            <Link href="/terms" className="hover:text-slate-300">Terms</Link>
            <Link href="/privacy" className="hover:text-slate-300">Privacy</Link>
            <Link href="/escrow" className="hover:text-slate-300">Escrow</Link>
            <Link href="/releases" className="hover:text-slate-300">Releases</Link>
            <a href="/llms.txt" className="hover:text-slate-300">llms.txt</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
