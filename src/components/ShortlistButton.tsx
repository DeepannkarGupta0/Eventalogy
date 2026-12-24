"use client";

import { useEffect, useState } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { isShortlisted, toggleShortlist } from "@/lib/shortlist";

interface ShortlistButtonProps {
  type: "venue" | "vendor" | "package";
  itemId: string;
  name: string;
  city?: string;
  className?: string;
}

/**
 * Saves a venue/vendor/package to the browser shortlist. It never sends an
 * enquiry: enquiries go out only after an AI plan is reviewed and approved by
 * an admin in the Eventalogy app.
 */
export default function ShortlistButton({
  type,
  itemId,
  name,
  city = "",
  className = "",
}: ShortlistButtonProps) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSaved(isShortlisted(type, itemId));
    const onChange = () => setSaved(isShortlisted(type, itemId));
    window.addEventListener("eventalogy-shortlist-updated", onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener("eventalogy-shortlist-updated", onChange);
      window.removeEventListener("storage", onChange);
    };
  }, [type, itemId]);

  const onClick = () => {
    const added = toggleShortlist({ type, itemId, name, city });
    setSaved(added);
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      title={
        saved
          ? "Remove from shortlist"
          : "Save to shortlist — no enquiry is sent"
      }
      className={
        className ||
        "inline-flex items-center justify-center gap-1.5 rounded-xl border border-borderLight bg-background px-3.5 py-2.5 text-xs font-bold text-textPrimary transition-colors hover:border-brand-gold"
      }
    >
      {saved ? (
        <BookmarkCheck className="h-3.5 w-3.5 text-brand-goldDark" />
      ) : (
        <Bookmark className="h-3.5 w-3.5" />
      )}
      <span>{saved ? "Shortlisted" : "Add to shortlist"}</span>
    </button>
  );
}
