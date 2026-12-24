"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X, ChevronDown, ArrowRight, Sparkles } from "lucide-react";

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
    <header className="sticky top-0 z-50 w-full border-b border-ink/10 bg-[#F7F3EC]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="group flex items-center gap-2.5">
          <span className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-ink font-display text-sm font-extrabold tracking-tight text-white shadow-sm transition-transform group-hover:-rotate-3">
            E
            <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-accent" />
          </span>
          <span className="font-display text-[17px] font-extrabold tracking-[-0.03em] text-textPrimary">
            EVENTALOGY
          </span>
        </Link>

        {/* Desktop 5-Pillar Sitemap Nav */}
        <nav className="hidden items-center gap-0.5 text-[13.5px] font-medium text-textSecondary lg:flex">
          <Link
            href="/"
            className={`rounded-full px-3.5 py-2 transition-colors hover:bg-white hover:text-textPrimary ${
              pathname === "/" ? "bg-white text-textPrimary shadow-sm" : ""
            }`}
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
                className={`inline-flex items-center gap-1 rounded-full px-3.5 py-2 transition-colors hover:bg-white hover:text-textPrimary ${
                  openDropdown === group.title ? "bg-white text-textPrimary" : ""
                }`}
              >
                <span>{group.title}</span>
                <ChevronDown className="h-3.5 w-3.5 text-textMuted" />
              </button>

              {openDropdown === group.title && (
                <div className="absolute left-0 top-full z-50 w-72 pt-2">
                  <div className="rounded-2xl border border-borderLight bg-white p-2 shadow-card">
                    {group.items.map((item) => (
                      <Link
                        key={item.href + item.label}
                        href={item.href}
                        onClick={() => setOpenDropdown(null)}
                        className="block rounded-xl px-3.5 py-2.5 transition-colors hover:bg-background"
                      >
                        <p className="text-xs font-bold text-textPrimary">{item.label}</p>
                        {item.desc && (
                          <p className="mt-0.5 text-[11px] leading-snug text-textSecondary">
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
            className="rounded-full px-3.5 py-2 transition-colors hover:bg-white hover:text-textPrimary"
          >
            Releases
          </Link>
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Link
            href="/browse"
            className="rounded-full border border-ink/15 bg-white/70 px-4 py-2 text-xs font-semibold text-textPrimary transition-colors hover:border-ink/30 hover:bg-white"
          >
            Browse
          </Link>
          {isOnAppPage ? (
            <a
              href="/studio/"
              className="gradient-cta flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-white shadow-glow transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Launch Studio</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          ) : (
            <Link
              href="/app"
              className="gradient-cta flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-white shadow-glow transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Open studio</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="rounded-xl border border-ink/10 bg-white/70 p-2 text-textPrimary transition-colors hover:bg-white lg:hidden"
          aria-label="Toggle navigation menu"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="max-h-[80vh] space-y-2 overflow-y-auto border-t border-ink/10 bg-white px-4 py-4 lg:hidden">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block rounded-xl px-3 py-2 text-sm font-bold text-textPrimary hover:bg-background"
          >
            Home
          </Link>

          {NAV_GROUPS.map((group) => {
            const isOpen = mobileAccordion === group.title;
            return (
              <div key={group.title} className="border-t border-borderLight pt-2">
                <button
                  type="button"
                  onClick={() => setMobileAccordion(isOpen ? null : group.title)}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-bold text-textPrimary"
                >
                  <span>{group.title}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-textMuted transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="space-y-1 pb-2 pl-3">
                    {group.items.map((item) => (
                      <Link
                        key={item.href + item.label}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className="block rounded-lg px-3 py-1.5 text-xs font-medium text-textSecondary hover:bg-background hover:text-textPrimary"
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
            className="block rounded-xl px-3 py-2 text-sm font-bold text-textPrimary hover:bg-background"
          >
            Releases &amp; developer tools
          </Link>

          <div className="flex gap-2 border-t border-borderLight pt-3">
            <Link
              href="/browse"
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 rounded-full border border-ink/15 bg-white py-2.5 text-center text-xs font-bold text-textPrimary"
            >
              Browse
            </Link>
            <Link
              href="/app"
              onClick={() => setMobileMenuOpen(false)}
              className="gradient-cta flex-1 rounded-full py-2.5 text-center text-xs font-bold text-white"
            >
              Open studio
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
