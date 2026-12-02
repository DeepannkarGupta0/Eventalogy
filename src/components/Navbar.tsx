"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X, PhoneCall, ArrowRight } from "lucide-react";
import CallbackModal from "@/components/CallbackModal";

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);

  return (
    <>
      <CallbackModal isOpen={contactOpen} onClose={() => setContactOpen(false)} />

      <header className="sticky top-0 z-50 w-full border-b border-[#E8E2D5] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5 group">
            <img
              src="/wordmark.png"
              alt="Eventalogy"
              className="h-8 w-auto object-contain"
            />
          </Link>

          <nav className="hidden md:flex items-center gap-1 text-sm font-medium text-slate-600">
            <Link
              href="/#packages"
              className="rounded-lg px-3.5 py-2 hover:text-[#18181B] hover:bg-slate-100/80 transition-colors"
            >
              Packages
            </Link>
            <Link
              href="/about"
              className="rounded-lg px-3.5 py-2 hover:text-[#18181B] hover:bg-slate-100/80 transition-colors"
            >
              About
            </Link>
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <button
              onClick={() => setContactOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#D4AF37] hover:text-[#18181B] transition-colors"
            >
              <PhoneCall className="h-3.5 w-3.5 text-[#B8860B]" />
              <span>Contact</span>
            </button>
            <Link
              href="/app"
              className="flex items-center gap-1.5 rounded-xl bg-[#18181B] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
            >
              <span>Open Web App</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden rounded-lg p-2 text-slate-700 hover:bg-slate-100"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
            <Link href="/#packages" onClick={() => setMobileMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              Packages
            </Link>
            <Link href="/about" onClick={() => setMobileMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              About
            </Link>
            <div className="pt-2 flex gap-2">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  setContactOpen(true);
                }}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-700"
              >
                <PhoneCall className="h-3.5 w-3.5 text-[#B8860B]" />
                <span>Contact</span>
              </button>
              <Link
                href="/app"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-[#18181B] py-2.5 text-xs font-bold text-white"
              >
                <span>Open Web App</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
      </header>
    </>
  );
}
