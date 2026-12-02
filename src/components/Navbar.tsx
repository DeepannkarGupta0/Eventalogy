"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X, MessageCircle, ArrowRight } from "lucide-react";

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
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
            href="/browse"
            className="rounded-lg px-3.5 py-2 hover:text-[#18181B] hover:bg-slate-100/80 transition-colors"
          >
            Browse
          </Link>
          <Link
            href="/browse?tab=venues"
            className="rounded-lg px-3.5 py-2 hover:text-[#18181B] hover:bg-slate-100/80 transition-colors"
          >
            Venues
          </Link>
          <Link
            href="/browse?tab=vendors"
            className="rounded-lg px-3.5 py-2 hover:text-[#18181B] hover:bg-slate-100/80 transition-colors"
          >
            Vendors
          </Link>
          <Link
            href="/#packages"
            className="rounded-lg px-3.5 py-2 hover:text-[#18181B] hover:bg-slate-100/80 transition-colors"
          >
            Packages
          </Link>
          <Link
            href="/escrow"
            className="rounded-lg px-3.5 py-2 hover:text-[#18181B] hover:bg-slate-100/80 transition-colors"
          >
            Escrow
          </Link>
          <Link
            href="/contact"
            className="rounded-lg px-3.5 py-2 hover:text-[#18181B] hover:bg-slate-100/80 transition-colors"
          >
            Contact
          </Link>
        </nav>

        <div className="hidden md:flex items-center gap-2.5">
          <a
            href="https://wa.me/918000093812?text=Hi%20Eventalogy!%20I%20would%20like%20to%20plan%20an%20event."
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-slate-300 transition-colors"
          >
            <MessageCircle className="h-4 w-4 text-emerald-600" />
            <span>WhatsApp</span>
          </a>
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
          <Link href="/browse" onClick={() => setMobileMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Browse
          </Link>
          <Link href="/browse?tab=venues" onClick={() => setMobileMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Venues
          </Link>
          <Link href="/browse?tab=vendors" onClick={() => setMobileMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Vendors
          </Link>
          <Link href="/#packages" onClick={() => setMobileMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Packages
          </Link>
          <Link href="/escrow" onClick={() => setMobileMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Escrow
          </Link>
          <Link href="/contact" onClick={() => setMobileMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Contact
          </Link>
          <div className="pt-2 flex gap-2">
            <a
              href="https://wa.me/918000093812?text=Hi%20Eventalogy!%20I%20would%20like%20to%20plan%20an%20event."
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-700"
            >
              <MessageCircle className="h-4 w-4 text-emerald-600" />
              <span>WhatsApp</span>
            </a>
            <Link
              href="/app"
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-[#18181B] py-2.5 text-xs font-bold text-white"
            >
              <span>Open Web App</span>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
