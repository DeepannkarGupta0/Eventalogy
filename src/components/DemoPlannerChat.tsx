"use client";

import { useState, useRef, useEffect } from "react";
import {
  Send,
  Lock,
  CheckCircle2,
  X,
  MessageCircle,
  ArrowRight,
  UserCheck,
  Calendar,
} from "lucide-react";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  highlights?: string[];
}

interface LeadUser {
  name: string;
  email: string;
  phone: string;
}

const QUICK_PROMPTS = [
  "Plan a 200-guest corporate tech summit in Bengaluru with ₹12L budget",
  "Royal destination wedding in Jaipur for 500 guests with mandap & catering",
  "Outdoor concert in Raipur for 2,000 pax with line-array audio & trussing",
];

function generateDemoReply(prompt: string, turnNumber: number, userName?: string): { content: string; highlights: string[] } {
  const lower = prompt.toLowerCase();
  const greeting = userName ? `${userName}, ` : "";

  if (turnNumber === 1) {
    if (lower.includes("wedding") || lower.includes("jaipur") || lower.includes("mandap")) {
      return {
        content: `${greeting}I've drafted an initial production brief for your wedding celebration. Based on your scale, I recommend pairing a verified heritage courtyard with FSSAI-certified banquet catering and custom floral stage architecture.`,
        highlights: [
          "Recommended Venue Tier: Heritage Palace (650–1,200 pax capacity)",
          "Core Production: Mandap & Floral Architecture + Royal Catering + Silent DG",
          "Safety & Escrow: NBC egress check + 100% milestone escrow protection",
        ],
      };
    }
    if (lower.includes("concert") || lower.includes("stage") || lower.includes("audio")) {
      return {
        content: `${greeting}Here is your preliminary live-production breakdown. For high-SPL outdoor concerts, our engineering agents pair line-array audio with wind-load ballasted trussing and municipal curfew compliance.`,
        highlights: [
          "Venue Match: Open Arena / Amphitheatre (250A+ 3-Phase Feed)",
          "Technical Rig: JBL VTX Line Array + Eurotruss FD34 + 250 kVA Silent DG",
          "Compliance: Acoustic perimeter modeling + structural ballast verification",
        ],
      };
    }
    return {
      content: `${greeting}I've structured an initial corporate event plan for you. Our multi-agent planner has mapped venue capacity, AV stage production, catering, and budget allocation.`,
      highlights: [
        "Venue Tier: Pillarless Ballroom / Convention Hall with integrated AV",
        "Budget Split: ~42% Venue & F&B • ~30% Stage/LED/AV • ~18% Ops & Power • ~10% Contingency",
        "Next Step: Tell me your target city, date, or preferred vibe to shortlist exact venues",
      ],
    };
  }

  return {
    content: `${greeting}Got it — I've updated your brief with "${prompt.slice(0, 80)}${prompt.length > 80 ? "..." : ""}". Your shortlist is ready: you can inspect matching Venues & Vendors in /browse or send this brief straight to our production desk on WhatsApp.`,
    highlights: [
      "Shortlist Prepared: 3 verified venues & 4 KYC-verified production vendors",
      "Engineering Pre-Check: Power load, egress width & acoustics queued",
      "Direct Concierge: Instant quote & date-hold available via WhatsApp (8000093812)",
    ],
  };
}

export default function DemoPlannerChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Share your event type, city, guest count, and approximate budget — our concierge desk will prepare an instant venue & production shortlist.",
    },
  ]);
  const [input, setInput] = useState("");
  const [userMessageCount, setUserMessageCount] = useState(0);
  const [loggedInUser, setLoggedInUser] = useState<LeadUser | null>(null);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);
  const [isTyping, setIsTyping] = useState(false);

  // Login modal form state
  const [leadName, setLeadName] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [formError, setFormError] = useState("");

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("eventalogy_demo_lead");
      if (saved) {
        setLoggedInUser(JSON.parse(saved));
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const processUserMessage = async (text: string, nextCount: number, user?: LeadUser | null) => {
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
    };
    setMessages((prev) => [...prev, userMsg]);
    setUserMessageCount(nextCount);
    setIsTyping(true);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || "https://eventology-backend-kffn.onrender.com";
      const resp = await fetch(`${apiBase}/api/public/demo-chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data?.success && data?.reply) {
          setMessages((prev) => [
            ...prev,
            {
              id: `a-${Date.now()}`,
              role: "assistant",
              content: data.reply,
              highlights: data.counts
                ? [
                    `${Number(data.counts.venues || 5600).toLocaleString("en-IN")} verified venues & ${Number(data.counts.vendors || 3248).toLocaleString("en-IN")} production vendors available`,
                    "Continue inside the full Web App for floor plans, BOM & booking",
                  ]
                : undefined,
            },
          ]);
          setIsTyping(false);
          return;
        }
      }
    } catch {}

    const reply = generateDemoReply(text, nextCount, user?.name);
    setMessages((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: reply.content,
        highlights: reply.highlights,
      },
    ]);
    setIsTyping(false);
  };

  const handleSend = (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || isTyping) return;

    const nextCount = userMessageCount + 1;

    // Gate on the 2nd message if user has not logged in yet
    if (nextCount >= 2 && !loggedInUser) {
      setPendingMessage(text);
      setShowLoginModal(true);
      return;
    }

    if (!rawText) setInput("");
    processUserMessage(text, nextCount, loggedInUser);
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadName.trim() || !leadEmail.trim() || leadPhone.trim().length < 8) {
      setFormError("Please enter your name, email, and a valid phone/WhatsApp number.");
      return;
    }

    const user: LeadUser = {
      name: leadName.trim(),
      email: leadEmail.trim(),
      phone: leadPhone.trim(),
    };
    setLoggedInUser(user);
    try {
      localStorage.setItem("eventalogy_demo_lead", JSON.stringify(user));
    } catch {}

    setFormError("");
    setShowLoginModal(false);

    if (pendingMessage) {
      const msg = pendingMessage;
      setPendingMessage(null);
      setInput("");
      processUserMessage(msg, userMessageCount + 1, user);
    }
  };

  return (
    <div id="demo-planner" className="relative rounded-3xl border border-[#E8E2D5] bg-white shadow-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 bg-[#FCFCFD] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#18181B] text-white">
            <Calendar className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#18181B] leading-tight">
              Event Concierge
            </p>
            <p className="text-[11px] text-slate-500">
              Start your event brief &bull; Instant shortlist
            </p>
          </div>
        </div>

        {loggedInUser ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-bold text-emerald-700">
            <UserCheck className="h-3.5 w-3.5" />
            <span>{loggedInUser.name}</span>
          </span>
        ) : (
          <span className="text-[11px] font-semibold text-slate-400">
            Direct Desk
          </span>
        )}
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="min-h-[130px] max-h-[300px] overflow-y-auto p-5 space-y-4 bg-[#FCFCFD]">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                m.role === "user"
                  ? "bg-[#18181B] text-white rounded-br-sm"
                  : "bg-white border border-slate-200 text-slate-700 rounded-bl-sm shadow-sm"
              }`}
            >
              <p>{m.content}</p>
              {m.highlights && m.highlights.length > 0 && (
                <ul className="mt-2.5 space-y-1.5 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                  {m.highlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="flex justify-start">
            <div className="rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-500 shadow-sm">
              Drafting your event plan &amp; shortlist...
            </div>
          </div>
        )}
      </div>

      {/* Quick Prompts */}
      {userMessageCount === 0 && (
        <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-2.5 flex flex-wrap gap-1.5">
          {QUICK_PROMPTS.map((q, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSend(q)}
              className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-600 hover:border-[#B8860B] hover:text-[#18181B] transition-colors text-left"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="flex items-center gap-2 border-t border-slate-200 bg-white p-3.5"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Describe your event (e.g., 250 guests in Bengaluru, ₹10L budget)..."
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-[#18181B] placeholder:text-slate-400 focus:border-[#B8860B] focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={!input.trim() || isTyping}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-40 transition-colors"
        >
          <span>Send</span>
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>

      {/* Post-2nd-Message Login Gate Modal */}
      {showLoginModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl border border-[#E8E2D5] bg-white p-6 sm:p-8 shadow-2xl space-y-5 relative">
            <button
              type="button"
              onClick={() => setShowLoginModal(false)}
              className="absolute top-4 right-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close login modal"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-bold text-[#B8860B]">
                <Lock className="h-3.5 w-3.5" />
                <span>Sign In to Continue Planning</span>
              </div>
              <h3 className="text-xl font-extrabold text-[#18181B]">
                Save your event brief &amp; unlock full AI planning
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Enter your details once so we can save your shortlist, unlock unlimited AI planning messages, and share venue quotes with you.
              </p>
            </div>

            <form onSubmit={handleLoginSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={leadName}
                  onChange={(e) => setLeadName(e.target.value)}
                  placeholder="e.g. Rohan Sharma"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#B8860B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Work / Personal Email</label>
                <input
                  type="email"
                  required
                  value={leadEmail}
                  onChange={(e) => setLeadEmail(e.target.value)}
                  placeholder="rohan@company.com"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#B8860B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Phone / WhatsApp Number</label>
                <input
                  type="tel"
                  required
                  value={leadPhone}
                  onChange={(e) => setLeadPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#B8860B] focus:outline-none"
                />
              </div>

              {formError && <p className="text-xs font-semibold text-rose-600">{formError}</p>}

              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#18181B] py-3 text-sm font-bold text-white hover:bg-slate-800 transition-colors"
              >
                <span>Continue Planning</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <span>Need instant human help?</span>
              <a
                href="https://wa.me/918000093812?text=Hi%20Eventalogy!%20I%20would%20like%20help%20planning%20my%20event."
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
      )}
    </div>
  );
}
