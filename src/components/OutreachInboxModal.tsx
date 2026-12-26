"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Mail, Send, X } from "lucide-react";

const THREADS = [
  {
    id: "venue",
    subject: "Venue availability & lawn capacity — Dec 2026",
    partner: "Sample Heritage Banquet & Lawn · Raipur",
    tag: "Venue check",
    status: "Verified quote received",
    messages: [
      {
        from: "Eventalogy Operations",
        role: "Outbound RFP",
        body: "Sharing a brief for a 450-guest wedding in December 2026. Please confirm lawn + indoor hall availability, parking capacity, generator backup, exit access, and GST-inclusive tariff.",
      },
      {
        from: "Venue Desk (sample reply)",
        role: "Response received",
        body: "Dates are open. Lawn fits 600 floating / 400 seated with 2 main exits and 80-car parking. Itemised hall + DG + GST sheet attached for your review.",
      },
    ],
  },
  {
    id: "av",
    subject: "Stage truss, sound rider & lighting crew quote",
    partner: "Sample Production Crew · Sound & Lighting",
    tag: "Production RFP",
    status: "Specs aligned",
    messages: [
      {
        from: "Eventalogy Operations",
        role: "Technical rider",
        body: "Requesting an itemised quote for a 32×20 ft stage, line-array audio for 450 guests, warm uplighting, technician crew, load-in schedule, and backup power requirements.",
      },
      {
        from: "Production Lead (sample reply)",
        role: "Itemised reply",
        body: "Line-item quote ready covering truss, audio, lighting, cabling and 4-person crew. Setup requires a 6-hour load-in window prior to sound check.",
      },
    ],
  },
  {
    id: "terms",
    subject: "Consolidated scope & 25/50/25 milestone schedule",
    partner: "Verified Partner Onboarding · GST & Terms",
    tag: "Escrow & terms",
    status: "Ready for approval",
    messages: [
      {
        from: "Eventalogy Operations",
        role: "Approval gate",
        body: "Confirming GST invoice format, cancellation terms, and 25% booking / 50% production / 25% event-day release schedule before sharing the approved plan with the host.",
      },
      {
        from: "Partner Team (sample reply)",
        role: "Confirmed",
        body: "Agreed to itemised milestones and on-day coordinator check-in at 08:00 AM. Ready to lock date once host approves inside Studio.",
      },
    ],
  },
];

export default function OutreachInboxModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [threadId, setThreadId] = useState(THREADS[0].id);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const active = THREADS.find((t) => t.id === threadId) || THREADS[0];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="relative max-h-[88vh] w-full max-w-4xl overflow-y-auto rounded-[1.8rem] border border-ink/10 bg-white shadow-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-borderLight bg-background px-6 py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink text-accent">
                  <Mail className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-textPrimary">
                    Sample Vendor Outreach Inbox
                  </h3>
                  <p className="text-[11px] text-textMuted">
                    Illustrative sample threads — see how briefs &amp; quotes stay structured
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close outreach preview"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-borderLight bg-white text-textSecondary transition hover:border-ink/30 hover:text-textPrimary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12">
              {/* Mobile horizontal thread pills; desktop vertical inbox list */}
              <div className="flex gap-2 overflow-x-auto border-b border-borderLight bg-background/50 p-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:col-span-5 md:block md:divide-y md:divide-borderLight md:border-b-0 md:border-r md:bg-white md:p-0">
                {THREADS.map((t) => {
                  const selected = t.id === threadId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setThreadId(t.id)}
                      className={`min-w-[160px] shrink-0 rounded-xl border px-3.5 py-2.5 text-left transition md:min-w-0 md:w-full md:rounded-none md:border-0 md:px-5 md:py-4 ${
                        selected
                          ? "border-accent bg-brand-goldLight/70 md:bg-brand-goldLight/60"
                          : "border-borderLight bg-white hover:bg-background"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-ink/5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent-dark">
                          {t.tag}
                        </span>
                        <span className="hidden items-center gap-1 text-[10px] font-semibold text-emerald-700 md:inline-flex">
                          <CheckCircle2 className="h-3 w-3" /> {t.status}
                        </span>
                      </div>
                      <p className="mt-1.5 line-clamp-1 text-xs font-bold leading-snug text-textPrimary md:mt-2 md:line-clamp-none">
                        {t.subject}
                      </p>
                      <p className="mt-0.5 hidden truncate text-[11px] text-textMuted md:block">{t.partner}</p>
                    </button>
                  );
                })}
              </div>

              {/* Right active message thread */}
              <div className="flex flex-col justify-between p-5 sm:p-6 md:col-span-7">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-accent-dark">
                    {active.tag} · Illustrative sample
                  </p>
                  <h4 className="mt-1 font-display text-lg font-bold text-textPrimary">
                    {active.subject}
                  </h4>
                  <p className="mt-0.5 text-xs text-textMuted">{active.partner}</p>

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={active.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.24 }}
                      className="mt-5 space-y-3"
                    >
                      {active.messages.map((m, idx) => (
                        <div
                          key={m.from}
                          className={`rounded-2xl border p-4 text-xs leading-relaxed ${
                            idx === 0
                              ? "border-ink/10 bg-ink text-white"
                              : "border-borderLight bg-background text-textSecondary"
                          }`}
                        >
                          <div className="mb-1.5 flex items-center justify-between">
                            <span
                              className={`inline-flex items-center gap-1.5 font-bold ${
                                idx === 0 ? "text-accent" : "text-textPrimary"
                              }`}
                            >
                              {idx === 0 && <Send className="h-3 w-3" />}
                              {m.from}
                            </span>
                            <span
                              className={`text-[10px] font-semibold ${
                                idx === 0 ? "text-white/50" : "text-textMuted"
                              }`}
                            >
                              {m.role}
                            </span>
                          </div>
                          <p className={idx === 0 ? "text-white/85" : "text-textSecondary"}>
                            {m.body}
                          </p>
                        </div>
                      ))}
                    </motion.div>
                  </AnimatePresence>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-borderLight pt-4">
                  <span className="text-[11px] text-textMuted">
                    Outreach starts only after your plan passes review.
                  </span>
                  <Link
                    href="/app"
                    onClick={onClose}
                    className="gradient-cta inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-white"
                  >
                    Start your brief <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
