"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { X, ArrowRight, Lock, CheckCircle2, MessageCircle } from "lucide-react";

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
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [eventNotes, setEventNotes] = useState("");
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("eventalogy_demo_lead");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.name && parsed?.phone) {
          setName(parsed.name);
          setEmail(parsed.email || "");
          setPhone(parsed.phone);
          setIsLoggedIn(true);
        }
      }
    } catch {}
  }, [isOpen]);

  if (!isOpen) return null;

  const contextBrief = selectedItemName
    ? `Plan an event with ${selectedItemName}${selectedCity ? ` (${selectedCity})` : ""}${eventNotes ? ` — ${eventNotes}` : ""}`
    : eventNotes || "Plan my event with Eventalogy";

  const handleContinueToStudio = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem(
        "eventalogy_demo_lead",
        JSON.stringify({ name: name.trim(), email: email.trim(), phone: phone.trim() })
      );
      localStorage.setItem(
        "eventalogy_pending_plan",
        JSON.stringify({
          itemName: selectedItemName,
          itemType: selectedItemType,
          city: selectedCity,
          brief: contextBrief,
        })
      );
    } catch {}

    onClose();
    router.push(`/app?brief=${encodeURIComponent(contextBrief)}&item=${encodeURIComponent(selectedItemName)}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-3xl border border-[#E8E2D5] bg-white p-6 sm:p-8 shadow-2xl space-y-5 relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close modal"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-bold text-[#B8860B]">
            {isLoggedIn ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
            <span>{isLoggedIn ? "Ready to Open Planner" : "Sign In to Start Planning"}</span>
          </div>

          <h3 className="text-xl font-extrabold text-[#18181B]">
            {selectedItemName
              ? `Plan with ${selectedItemName}`
              : "Start Your Event Plan"}
          </h3>

          <p className="text-xs text-slate-600 leading-relaxed">
            {isLoggedIn
              ? "Your selection will be pre-loaded in the Eventology Studio. Once submitted, your pre-quote is shared with you and our production desk."
              : "Enter your details once to open the Eventology Studio with this selection pre-loaded and receive your itemized pre-quote."}
          </p>
        </div>

        <form onSubmit={handleContinueToStudio} className="space-y-3.5">
          {!isLoggedIn && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rohan Sharma"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#B8860B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="rohan@company.com"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#B8860B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Phone / WhatsApp</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#B8860B] focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Event Date &amp; Guest Count (Optional)
            </label>
            <input
              type="text"
              value={eventNotes}
              onChange={(e) => setEventNotes(e.target.value)}
              placeholder="e.g. 200 guests, December 18, corporate summit"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#B8860B] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#18181B] py-3 text-sm font-bold text-white hover:bg-slate-800 transition-colors"
          >
            <span>{isLoggedIn ? "Open Studio with Selection" : "Continue to Event Studio"}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span>Prefer WhatsApp?</span>
          <a
            href={`https://wa.me/918000093812?text=${encodeURIComponent(contextBrief)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>WhatsApp 8000093812</span>
          </a>
        </div>
      </div>
    </div>
  );
}
