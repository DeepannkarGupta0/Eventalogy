"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, ChevronDown, ArrowRight } from "lucide-react";

interface NavItem {
  label: string;
  href: string;
  desc?: string;
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Product",
    items: [
      { label: "Our Services", href: "/services", desc: "Weddings, corporate summits, concerts & fests" },
      { label: "Venues & Vendors", href: "/browse", desc: "5,600+ venues & 3,248+ vetted partners" },
      { label: "Cost Estimate", href: "/cost-estimator", desc: "Instant budget split & cost planning" },
      { label: "Create Your Event", href: "/app", desc: "Launch the full Eventology planning studio" },
      { label: "Pricing", href: "/pricing", desc: "Transparent packages & milestone structure" },
    ],
  },
  {
    title: "Resources",
    items: [
      { label: "Blog / Newsroom", href: "/resources/blog", desc: "Guides, checklists & industry updates" },
      { label: "Case Studies", href: "/resources/case-studies", desc: "Real events delivered across India" },
      { label: "Event Templates", href: "/resources/templates", desc: "Ready-to-use run-of-show & briefs" },
      { label: "Escrow Info", href: "/escrow", desc: "25/50/25 milestone payment protection" },
      { label: "Releases & MCP", href: "/releases", desc: "MCP packages, AI skills, client configs & APK" },
      { label: "Download Our App", href: "/app", desc: "Web Studio & Android beta APK" },
    ],
  },
  {
    title: "Company",
    items: [
      { label: "About Us", href: "/about", desc: "Our mission & event-tech architecture" },
      { label: "Our Team", href: "/team", desc: "The engineering & production leadership" },
      { label: "Careers", href: "/careers", desc: "Join Eventology India" },
      { label: "Partner With Us", href: "/partner", desc: "Onboard your venue or vendor team" },
      { label: "Testimonials", href: "/testimonials", desc: "What hosts & planners say" },
    ],
  },
  {
    title: "Support",
    items: [
      { label: "Helpdesk", href: "/support", desc: "Direct support & WhatsApp concierge" },
      { label: "FAQs", href: "/faqs", desc: "Answers on bookings, escrow & safety" },
      { label: "Privacy Policy", href: "/privacy", desc: "Indian IT Act & data governance" },
      { label: "Terms of Service", href: "/terms", desc: "Platform & escrow terms" },
    ],
  },
];

export default function Navbar() {
  const pathname = usePathname();
  const isOnAppPage = pathname === "/app";
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [mobileAccordion, setMobileAccordion] = useState<string | null>("Product");

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#E8E2D5] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 group">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#18181B] text-[#D4AF37] font-outfit text-sm font-black tracking-tight shadow-sm group-hover:bg-[#27272A] transition-colors">
            E
          </span>
          <span className="font-outfit text-lg font-black tracking-[0.14em] text-[#18181B] uppercase">
            Eventology
          </span>
        </Link>

        {/* Desktop 5-Pillar Sitemap Nav */}
        <nav className="hidden lg:flex items-center gap-1 text-sm font-medium text-slate-700">
          <Link
            href="/"
            className="rounded-lg px-3.5 py-2 hover:text-[#18181B] hover:bg-slate-100/80 transition-colors"
          >
            Home
          </Link>

          {NAV_GROUPS.map((group) => (
            <div
              key={group.title}
              className="relative"
              onMouseEnter={() => setOpenDropdown(group.title)}
              onMouseLeave={() => setOpenDropdown(null)}
            >
              <button
                type="button"
                onClick={() =>
                  setOpenDropdown((prev) => (prev === group.title ? null : group.title))
                }
                className="inline-flex items-center gap-1 rounded-lg px-3.5 py-2 hover:text-[#18181B] hover:bg-slate-100/80 transition-colors"
              >
                <span>{group.title}</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {openDropdown === group.title && (
                <div className="absolute left-0 top-full pt-1.5 w-72 z-50">
                  <div className="rounded-2xl border border-[#E8E2D5] bg-white p-2 shadow-xl">
                    {group.items.map((item) => (
                      <Link
                        key={item.href + item.label}
                        href={item.href}
                        onClick={() => setOpenDropdown(null)}
                        className="block rounded-xl px-3.5 py-2.5 hover:bg-[#FAF8F5] transition-colors"
                      >
                        <p className="text-xs font-bold text-[#18181B]">{item.label}</p>
                        {item.desc && (
                          <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                            {item.desc}
                          </p>
                        )}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
          <Link
            href="/releases"
            className="rounded-lg px-3.5 py-2 hover:text-[#18181B] hover:bg-slate-100/80 transition-colors"
          >
            Releases
          </Link>
        </nav>

        <div className="hidden lg:flex items-center gap-2.5">
          <Link
            href="/browse"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-slate-300 transition-colors"
          >
            Browse
          </Link>
          {isOnAppPage ? (
            <a
              href="/studio/"
              className="flex items-center gap-1.5 rounded-xl bg-[#18181B] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
            >
              <span>Launch Studio</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          ) : (
            <Link
              href="/app"
              className="flex items-center gap-1.5 rounded-xl bg-[#18181B] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
            >
              <span>Open Web App</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="lg:hidden rounded-lg p-2 text-slate-700 hover:bg-slate-100"
          aria-label="Toggle navigation menu"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2 max-h-[80vh] overflow-y-auto">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block rounded-lg px-3 py-2 text-sm font-bold text-[#18181B] hover:bg-slate-50"
          >
            Home
          </Link>

          {NAV_GROUPS.map((group) => {
            const isOpen = mobileAccordion === group.title;
            return (
              <div key={group.title} className="border-t border-slate-100 pt-2">
                <button
                  type="button"
                  onClick={() => setMobileAccordion(isOpen ? null : group.title)}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-bold text-[#18181B]"
                >
                  <span>{group.title}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="pl-3 space-y-1 pb-2">
                    {group.items.map((item) => (
                      <Link
                        key={item.href + item.label}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className="block rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-[#FAF8F5] hover:text-[#18181B]"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          <Link
            href="/releases"
            onClick={() => setMobileMenuOpen(false)}
            className="block rounded-lg px-3 py-2 text-sm font-bold text-[#18181B] hover:bg-slate-50"
          >
            Releases &amp; MCP
          </Link>

          <div className="pt-3 flex gap-2 border-t border-slate-100">
            <Link
              href="/browse"
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 text-center rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-700"
            >
              Browse
            </Link>
            <Link
              href="/app"
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 text-center rounded-xl bg-[#18181B] py-2.5 text-xs font-bold text-white"
            >
              Open Web App
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
