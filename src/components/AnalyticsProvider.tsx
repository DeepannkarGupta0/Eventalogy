"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import { getPublicApiBase } from "@/lib/catalogApi";

const CONSENT_KEY = "eventalogy_analytics_consent";
const SESSION_KEY = "eventalogy_analytics_session";

declare global {
  interface Window {
    _paq?: unknown[][];
    dataLayer?: unknown[];
  }
}

function matomo(args: unknown[]) {
  try {
    window._paq = window._paq || [];
    window._paq.push(args);
  } catch {
    // Analytics must never break the page.
  }
}

function gtagEvent(...args: unknown[]) {
  try {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(args);
  } catch {
    // Analytics must never break the page.
  }
}

function getSessionId(): string {
  try {
    let sid = window.localStorage.getItem(SESSION_KEY);
    if (!sid) {
      sid =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `s_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(SESSION_KEY, sid);
    }
    return sid;
  } catch {
    return `s_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function hasAnalyticsConsent(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(CONSENT_KEY) === "granted";
  } catch {
    return false;
  }
}

export function sendAnalyticsEvent(
  name: string,
  page: string,
  properties: Record<string, string | number | boolean> = {}
) {
  if (!hasAnalyticsConsent()) return;
  try {
    fetch(`${getPublicApiBase()}/api/analytics/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        name,
        surface: "website",
        page,
        sessionId: getSessionId(),
        properties,
      }),
    }).catch(() => {});
  } catch {
    // Analytics must never break the page.
  }
}

/**
 * First-party analytics with a consent banner. No event is sent until the
 * visitor accepts analytics. Events go to our own backend only.
 */
export default function AnalyticsProvider() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [consent, setConsent] = useState<"granted" | "denied" | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CONSENT_KEY);
      if (saved === "granted" || saved === "denied") {
        setConsent(saved);
        if (saved === "granted") {
          matomo(["rememberConsentGiven"]);
          gtagEvent("consent", "update", { analytics_storage: "granted" });
        }
      }
    } catch {
      // ignore storage errors
    }
    setReady(true);
  }, []);

  // Page views on every route change once consent is granted.
  useEffect(() => {
    if (consent !== "granted") return;
    const page = searchParams?.toString()
      ? `${pathname}?${searchParams.toString()}`
      : pathname || "/";
    sendAnalyticsEvent("page_view", page, {
      path: pathname || "/",
      query: searchParams?.toString() || "",
    });
    try {
      matomo(["setCustomUrl", window.location.href]);
      matomo(["setDocumentTitle", document.title]);
      matomo(["trackPageView"]);
      gtagEvent("event", "page_view", {
        page_title: document.title,
        page_location: window.location.href,
        page_path: page,
      });
    } catch {
      // ignore
    }
  }, [pathname, searchParams, consent]);

  // Interaction tracking for buttons and links (no form field values).
  useEffect(() => {
    if (consent !== "granted") return;
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const el = target?.closest("button, a") as HTMLElement | null;
      if (!el) return;
      const custom = el.getAttribute("data-analytics");
      const label = (
        custom ||
        el.getAttribute("aria-label") ||
        el.textContent ||
        ""
      )
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 80);
      if (!label) return;
      const href = el.getAttribute("href") || "";
      sendAnalyticsEvent(custom || "ui_click", pathname || "/", {
        label,
        tag: el.tagName.toLowerCase(),
        href: href.slice(0, 200),
      });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [pathname, consent]);

  const choose = (value: "granted" | "denied") => {
    try {
      window.localStorage.setItem(CONSENT_KEY, value);
    } catch {
      // ignore
    }
    matomo([value === "granted" ? "rememberConsentGiven" : "forgetConsentGiven"]);
    gtagEvent("consent", "update", {
      analytics_storage: value === "granted" ? "granted" : "denied",
    });
    setConsent(value);
  };

  return (
    <>
      {ready && consent === null && (
        <div
          role="dialog"
          aria-label="Analytics consent"
          className="fixed inset-x-3 bottom-3 z-[100] mx-auto max-w-3xl rounded-2xl border border-[#E8E2D5] bg-white p-4 shadow-2xl sm:flex sm:items-center sm:gap-4 sm:px-5"
        >
          <p className="flex-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
            We use first-party analytics to see which pages help you plan. No
            ad trackers and no form data. You can say no and still use the site.{" "}
            <Link href="/privacy" className="font-semibold text-[#B8860B] hover:underline">
              Privacy policy
            </Link>
          </p>
          <div className="mt-3 flex gap-2 sm:mt-0 sm:shrink-0">
            <button
              type="button"
              onClick={() => choose("denied")}
              className="flex-1 rounded-xl border border-[#E8E2D5] bg-[#FAF8F5] px-4 py-2 text-xs font-semibold text-[#18181B] hover:border-[#B8860B] sm:flex-none"
            >
              No thanks
            </button>
            <button
              type="button"
              onClick={() => choose("granted")}
              className="flex-1 rounded-xl bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 sm:flex-none"
            >
              Allow analytics
            </button>
          </div>
        </div>
      )}
    </>
  );
}
