"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, MessageCircle, X } from "lucide-react";

interface PlanWithAiModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedItemName?: string;
  selectedItemType?: "venue" | "vendor" | "package";
  selectedCity?: string;
}

export default function PlanWithAiModal({
  isOpen,
  onClose,
  selectedItemName = "",
  selectedItemType = "venue",
  selectedCity = "",
}: PlanWithAiModalProps) {
  const router = useRouter();
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const selectionLabel = selectedItemName
    ? `${selectedItemName}${selectedCity ? ` (${selectedCity})` : ""}`
    : "";
  const brief = selectedItemName
    ? `Plan an event with ${selectionLabel}${note.trim() ? ` — ${note.trim()}` : ""}`
    : note.trim() || "Plan my event with Eventology";

  const handleContinue = (event: React.FormEvent) => {
    event.preventDefault();
    onClose();
    router.push(
      `/app?brief=${encodeURIComponent(brief)}&item=${encodeURIComponent(selectedItemName)}`
    );
  };

  const typeLabel =
    selectedItemType === "vendor" ? "production partner" : selectedItemType;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plan-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md space-y-5 rounded-3xl border border-borderLight bg-surface p-6 shadow-2xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-2 text-textMuted transition-colors hover:bg-surfaceElevated hover:text-textPrimary"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="space-y-2 pr-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-goldDark">
            Planning studio
          </p>
          <h2 id="plan-modal-title" className="font-playfair text-2xl font-bold text-textPrimary">
            {selectedItemName ? `Plan with ${selectedItemName}` : "Start an event plan"}
          </h2>
          <p className="text-sm leading-relaxed text-textSecondary">
            Continue to the planning studio with{" "}
            {selectedItemName
              ? `this ${typeLabel}${selectedCity ? ` in ${selectedCity}` : ""}`
              : "your brief"}{" "}
            pre-loaded. Nothing is sent to anyone until you finish the brief there.
          </p>
        </div>

        <form onSubmit={handleContinue} className="space-y-4">
          <div>
            <label
              htmlFor="plan-note"
              className="mb-1.5 block text-sm font-semibold text-textPrimary"
            >
              Anything we should know? (optional)
            </label>
            <textarea
              id="plan-note"
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="e.g. 250 guests in December, evening reception"
              className="w-full rounded-xl border border-borderLight bg-background px-3.5 py-2.5 text-sm text-textPrimary placeholder:text-textMuted focus:border-brand-gold focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-textPrimary px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-goldDark"
          >
            <span>Continue to the planning studio</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="flex items-center justify-between gap-3 border-t border-borderLight pt-4 text-xs text-textSecondary">
          <span>Prefer WhatsApp?</span>
          <a
            href={`https://wa.me/918000093812?text=${encodeURIComponent(`Hi Eventology! ${brief}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:underline"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>Chat with us</span>
          </a>
        </div>
      </div>
    </div>
  );
}
