"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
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
      { label: "Our Services", href: "/services", desc: "Plan weddings, corporate events & shows" },
      { label: "Venues & Vendors", href: "/browse", desc: "Compare venues and production partners" },
      { label: "Shortlist", href: "/shortlist", desc: "Venues, vendors and packages saved in this browser" },
      { label: "Cost Estimate", href: "/cost-estimator", desc: "How event budgets are built" },
      { label: "Create Your Event", href: "/app", desc: "Open the Eventalogy planning studio" },
      { label: "Pricing", href: "/pricing", desc: "Packages listed by venues and partners" },
    ],
  },
  {
    title: "Resources",
    items: [
      { label: "Planning notes", href: "/resources/blog", desc: "Practical notes for planning events" },
      { label: "How teams plan", href: "/resources/case-studies", desc: "Ways teams use Eventalogy" },
      { label: "Checklists", href: "/resources/templates", desc: "What to include in a brief or schedule" },
      { label: "How payments work", href: "/escrow", desc: "Milestone payments and settlements" },
      { label: "Releases & developer tools", href: "/releases", desc: "Release notes, app downloads and dev tools" },
      { label: "Download the app", href: "/app", desc: "Web studio and Android app" },
    ],
  },
  {
    title: "Company",
    items: [
      { label: "About Us", href: "/about", desc: "What Eventalogy does and how it works" },
      { label: "Our Team", href: "/team", desc: "How Eventalogy is built" },
      { label: "Careers", href: "/careers", desc: "Work with Eventalogy" },
      { label: "Partner With Us", href: "/partner", desc: "Onboard your venue or vendor team" },
      { label: "Reviews", href: "/testimonials", desc: "Verified reviews from completed bookings" },
    ],
  },
  {
    title: "Support",
    items: [
      { label: "Helpdesk", href: "/support", desc: "WhatsApp support and help" },
      { label: "FAQs", href: "/faqs", desc: "Answers on planning, quotes and payments" },
      { label: "Privacy Policy", href: "/privacy", desc: "How we handle your data" },
      { label: "Terms of Service", href: "/terms", desc: "Rules for using Eventalogy" },
    ],
  },
];

export default function Navbar() {
  const pathname = usePathname();
  const isOnAppPage = pathname === "/app";
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [mobileAccordion, setMobileAccordion] = useState<string | null>("Product");

  useEffect(() => {
    setMobileMenuOpen(false);
    setOpenDropdown(null);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenDropdown(null);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (pathname?.startsWith("/masoom-sharma")) return null;

  return (
    <header className="sticky top-0 z-50 w-full border-b border-borderLight bg-surface/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 group">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#18181B] text-brand-goldBright font-outfit text-sm font-black tracking-tight shadow-sm group-hover:bg-textSecondary transition-colors">
            E
          </span>
          <span className="font-outfit text-lg font-black tracking-[0.14em] text-textPrimary uppercase">
            Eventalogy
          </span>
        </Link>

        {/* Desktop 5-Pillar Sitemap Nav */}
        <nav className="hidden lg:flex items-center gap-1 text-sm font-medium text-slate-700">
          <Link
            href="/"
            className="rounded-lg px-3.5 py-2 hover:text-textPrimary hover:bg-slate-100/80 transition-colors"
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
                className="inline-flex items-center gap-1 rounded-lg px-3.5 py-2 hover:text-textPrimary hover:bg-slate-100/80 transition-colors"
              >
                <span>{group.title}</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {openDropdown === group.title && (
                <div className="absolute left-0 top-full pt-1.5 w-72 z-50">
                  <div className="rounded-2xl border border-borderLight bg-surface p-2 shadow-xl">
                    {group.items.map((item) => (
                      <Link
                        key={item.href + item.label}
                        href={item.href}
                        onClick={() => setOpenDropdown(null)}
                        className="block rounded-xl px-3.5 py-2.5 hover:bg-background transition-colors"
                      >
                        <p className="text-xs font-bold text-textPrimary">{item.label}</p>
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
            className="rounded-lg px-3.5 py-2 hover:text-textPrimary hover:bg-slate-100/80 transition-colors"
          >
            Releases
          </Link>
        </nav>

        <div className="hidden lg:flex items-center gap-2.5">
          <Link
            href="/browse"
            className="rounded-xl border border-slate-200 bg-surface px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-slate-300 transition-colors"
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
              <span>Open studio</span>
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
        <div className="lg:hidden border-t border-slate-200 bg-surface px-4 py-4 space-y-2 max-h-[80vh] overflow-y-auto">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block rounded-lg px-3 py-2 text-sm font-bold text-textPrimary hover:bg-slate-50"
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
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-bold text-textPrimary"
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
                        className="block rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-background hover:text-textPrimary"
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
            className="block rounded-lg px-3 py-2 text-sm font-bold text-textPrimary hover:bg-slate-50"
          >
            Releases &amp; developer tools
          </Link>

          <div className="pt-3 flex gap-2 border-t border-slate-100">
            <Link
              href="/browse"
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 text-center rounded-xl border border-slate-200 bg-surface py-2.5 text-xs font-bold text-slate-700"
            >
              Browse
            </Link>
            <Link
              href="/app"
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 text-center rounded-xl bg-[#18181B] py-2.5 text-xs font-bold text-white"
            >
              Open studio
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
