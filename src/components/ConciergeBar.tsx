"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, MessageCircle, Sparkles } from "lucide-react";

const WHATSAPP_URL =
  "https://wa.me/918000093812?text=Hi%20Eventalogy!%20I%20would%20like%20to%20plan%20an%20event.";

export default function ConciergeBar() {
  const pathname = usePathname() || "";
  if (pathname.startsWith("/masoom-sharma")) return null;

  const hideBarOn = pathname.startsWith("/app");
  const hideFloatingOn = pathname.startsWith("/app");

  return (
    <>
      {/* Desktop floating concierge */}
      {!hideFloatingOn && (
        <a
          href={WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat with the Eventalogy concierge on WhatsApp"
          className="group fixed bottom-6 right-6 z-40 hidden items-center gap-2.5 rounded-full border border-white/10 bg-ink px-4 py-3 text-xs font-bold text-white shadow-card transition-all hover:-translate-y-0.5 hover:bg-accent-dark md:inline-flex"
        >
          <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-300">
            <MessageCircle className="h-4 w-4" />
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          <span>Chat with concierge</span>
        </a>
      )}

      {/* Mobile sticky action bar */}
      {!hideBarOn && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-white/95 px-3 pb-[calc(0.65rem+env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-10px_30px_-18px_rgba(24,24,27,0.35)] backdrop-blur-xl md:hidden">
          <div className="mx-auto flex max-w-lg items-center gap-2">
            <Link
              href="/app"
              className="gradient-cta inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold text-white shadow-sm"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Start planning</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-ink/15 bg-white px-4 py-2.5 text-xs font-bold text-textPrimary"
            >
              <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
              <span>Chat</span>
            </a>
          </div>
        </div>
      )}
    </>
  );
}
