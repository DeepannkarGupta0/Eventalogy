"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Mail, MapPin, MessageCircle, Phone, Sparkles } from "lucide-react";

const FOOTER_LINKS = [
  {
    title: "Product",
    links: [
      { label: "Our Services", href: "/services" },
      { label: "Venues & Vendors", href: "/browse" },
      { label: "Cost Estimate", href: "/cost-estimator" },
      { label: "Create Your Event", href: "/app" },
      { label: "Pricing", href: "/pricing" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Blog & Newsroom", href: "/resources/blog" },
      { label: "Case Studies", href: "/resources/case-studies" },
      { label: "Event Templates", href: "/resources/templates" },
      { label: "How payments work", href: "/escrow" },
      { label: "Releases & developer tools", href: "/releases" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About Us", href: "/about" },
      { label: "Our Team", href: "/team" },
      { label: "Careers", href: "/careers" },
      { label: "Partner With Us", href: "/partner" },
      { label: "Testimonials", href: "/testimonials" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Helpdesk", href: "/support" },
      { label: "FAQs", href: "/faqs" },
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms of Service", href: "/terms" },
    ],
  },
];

export default function Footer() {
  const pathname = usePathname();
  if (pathname?.startsWith("/masoom-sharma")) return null;

  return (
    <footer className="relative z-10 overflow-hidden bg-ink px-4 py-16 text-slate-400 sm:px-6 lg:px-8">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent to-transparent" />
      <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-accent/20 blur-[100px]" />
      <div className="pointer-events-none absolute -right-24 bottom-0 h-72 w-72 rounded-full bg-accent-magenta/20 blur-[110px]" />

      <div className="relative mx-auto max-w-7xl space-y-12">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-12">
          {/* Brand */}
          <div className="space-y-5 lg:col-span-4">
            <Link href="/" className="flex items-center gap-3">
              <span className="relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-white font-display text-base font-extrabold text-ink">
                E
                <span className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full bg-accent" />
              </span>
              <span className="font-display text-lg font-extrabold tracking-[-0.03em] text-white">
                EVENTALOGY
              </span>
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-slate-400">
              The operating system for India&apos;s celebration &amp; experiential economy — AI
              planning, verified venues and production partners, milestone escrow and on-ground
              coordinators.
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href="https://wa.me/918000093812?text=Hi%20Eventalogy!%20I%20would%20like%20to%20plan%20an%20event."
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/10"
              >
                <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
                <span>WhatsApp</span>
              </a>
              <a
                href="mailto:info.eventalogyint@gmail.com"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/10"
              >
                <Mail className="h-3.5 w-3.5 text-accent" />
                <span>info.eventalogyint@gmail.com</span>
              </a>
            </div>
            <div className="space-y-1.5 text-xs text-slate-500">
              <p className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-slate-400" />
                +91 7217895106
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                NIT Raipur, GE Road, Raipur, Chhattisgarh
              </p>
            </div>
          </div>

          {/* Link columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:col-span-8">
            {FOOTER_LINKS.map((group) => (
              <div key={group.title}>
                <h3 className="mb-3.5 font-display text-[11px] font-bold uppercase tracking-[0.18em] text-white">
                  {group.title}
                </h3>
                <ul className="space-y-2.5 text-xs sm:text-[13px]">
                  {group.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        className="text-slate-400 transition-colors hover:text-white"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-accent" />
            <p className="text-xs text-slate-300">
              Incubated at NITRR-FIE · Supported under DST-NIDHI
            </p>
          </div>
          <Link
            href="/app"
            className="gradient-cta inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold text-white"
          >
            Open the planning studio
          </Link>
        </div>

        <div className="flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>
            &copy; {new Date().getFullYear()} Eventalogy International Pvt Ltd. All rights reserved.
            <span className="hidden sm:inline"> · CIN: U56210CT2026PTC021046</span>
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/terms" className="transition-colors hover:text-slate-300">
              Terms
            </Link>
            <Link href="/privacy" className="transition-colors hover:text-slate-300">
              Privacy
            </Link>
            <Link href="/escrow" className="transition-colors hover:text-slate-300">
              Escrow
            </Link>
            <Link href="/releases" className="transition-colors hover:text-slate-300">
              Releases
            </Link>
            <a href="/llms.txt" className="transition-colors hover:text-slate-300">
              llms.txt
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
