"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bookmark, Building2, Trash2 } from "lucide-react";
import {
  readShortlist,
  removeFromShortlist,
  type ShortlistEntry,
} from "@/lib/shortlist";

export default function ShortlistPage() {
  const [items, setItems] = useState<ShortlistEntry[]>([]);

  const load = () => setItems(readShortlist());

  useEffect(() => {
    load();
    window.addEventListener("eventalogy-shortlist-updated", load);
    return () => window.removeEventListener("eventalogy-shortlist-updated", load);
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-goldDark">
          Saved for later
        </p>
        <h1 className="mt-2 font-playfair text-3xl font-bold text-textPrimary sm:text-4xl">
          Your shortlist
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-textSecondary">
          Shortlisted venues, vendors and packages are saved in this browser.
          Adding an item does not send an enquiry. Start an AI plan in the
          planning studio, review it, and enquiries are sent only after admin
          approval.
        </p>

        <div className="mt-8 space-y-3">
          {items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-borderLight bg-surface p-8 text-center">
              <Bookmark className="mx-auto h-6 w-6 text-textMuted" />
              <p className="mt-3 text-sm text-textSecondary">
                Nothing saved yet. Use &ldquo;Add to shortlist&rdquo; on any venue,
                vendor or package.
              </p>
              <Link
                href="/browse"
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-textPrimary px-5 py-2.5 text-xs font-semibold text-white hover:bg-brand-goldDark"
              >
                <span>Browse venues and vendors</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={`${item.type}-${item.itemId}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-borderLight bg-surface p-4"
              >
                <div className="flex items-center gap-3">
                  <Building2 className="h-5 w-5 text-brand-goldDark" />
                  <div>
                    <p className="text-sm font-semibold text-textPrimary">
                      {item.name}
                    </p>
                    <p className="text-xs text-textSecondary">
                      {item.type}
                      {item.city ? ` � ${item.city}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/browse/${encodeURIComponent(item.itemId)}`}
                    className="rounded-lg border border-borderLight px-3 py-1.5 text-xs font-semibold text-textPrimary hover:border-brand-gold"
                  >
                    View
                  </Link>
                  <button
                    type="button"
                    aria-label={`Remove ${item.name} from shortlist`}
                    onClick={() => {
                      removeFromShortlist(item.type, item.itemId);
                      load();
                    }}
                    className="rounded-lg border border-borderLight p-2 text-textSecondary hover:border-red-300 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
