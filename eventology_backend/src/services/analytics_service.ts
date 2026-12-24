import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { db } from "../config/firebase";

const EVENTS = "analytics_events";

export type AnalyticsSurface = "website" | "web_app" | "android" | "backend";

export interface AnalyticsEventInput {
  name: string;
  surface?: string;
  page?: string;
  sessionId?: string;
  userId?: string | null;
  properties?: Record<string, unknown>;
}

const ALLOWED_SURFACES = new Set<AnalyticsSurface>([
  "website",
  "web_app",
  "android",
  "backend",
]);

export const ANALYTICS_FUNNEL = [
  "page_view",
  "plan_started",
  "plan_generated",
  "plan_submitted",
  "plan_approved",
  "shortlist_added",
  "enquiry_sent",
  "quote_received",
  "booking_confirmed",
] as const;

function cleanName(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.:-]/g, "_")
    .slice(0, 80);
}

function cleanString(value: unknown, max = 300): string {
  return String(value ?? "").trim().slice(0, max);
}

function cleanProperties(raw: unknown): Record<string, string | number | boolean> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>).slice(0, 20)) {
    const k = cleanString(key, 40);
    if (!k) continue;
    if (typeof value === "string") out[k] = value.slice(0, 200);
    else if (typeof value === "number" && Number.isFinite(value)) out[k] = value;
    else if (typeof value === "boolean") out[k] = value;
  }
  return out;
}

export class AnalyticsService {
  static async record(
    raw: AnalyticsEventInput,
    options: { userId?: string; userAgent?: string } = {}
  ): Promise<{ id: string }> {
    const name = cleanName(raw?.name);
    if (!name) {
      const err: any = new Error("Event name is required.");
      err.status = 400;
      err.code = "ANALYTICS_EVENT_REQUIRED";
      throw err;
    }
    const surfaceRaw = cleanName(raw?.surface || "website") as AnalyticsSurface;
    const surface = ALLOWED_SURFACES.has(surfaceRaw) ? surfaceRaw : "website";
    const page = cleanString(raw?.page, 300);
    const sessionId = cleanString(raw?.sessionId, 120) || "anonymous";
    const userId = cleanString(options.userId || raw?.userId || "", 128) || null;
    const properties = cleanProperties(raw?.properties);
    const ref = db.collection(EVENTS).doc();
    await ref.set({
      eventId: ref.id,
      name,
      surface,
      page,
      sessionId,
      userId,
      properties,
      userAgent: cleanString(options.userAgent, 200),
      createdAt: FieldValue.serverTimestamp(),
    });
    return { id: ref.id };
  }

  /** First-party summary built from stored events. Admin-only via route guard. */
  static async summary(days = 7): Promise<Record<string, any>> {
    const clampedDays = Math.min(Math.max(Math.round(Number(days) || 7), 1), 90);
    const since = new Date(Date.now() - clampedDays * 24 * 60 * 60 * 1000);
    let docs: any[] = [];
    try {
      const snap = await db
        .collection(EVENTS)
        .where("createdAt", ">=", Timestamp.fromDate(since))
        .limit(5000)
        .get();
      docs = snap.docs;
    } catch {
      const snap = await db.collection(EVENTS).limit(5000).get();
      docs = snap.docs;
    }

    const sessions = new Set<string>();
    const eventCounts: Record<string, number> = {};
    const pageCounts: Record<string, number> = {};
    const surfaceCounts: Record<string, number> = {};
    const dailyCounts: Record<string, number> = {};
    let pageViews = 0;

    for (const doc of docs) {
      const e = doc.data() || {};
      const created = e.createdAt?.toDate ? e.createdAt.toDate() : null;
      if (created && created < since) continue;
      if (e.sessionId) sessions.add(String(e.sessionId));
      const name = String(e.name || "unknown");
      eventCounts[name] = (eventCounts[name] || 0) + 1;
      if (name === "page_view" || name === "screen_view") {
        pageViews += 1;
        const page = String(e.page || "/");
        pageCounts[page] = (pageCounts[page] || 0) + 1;
      }
      const surface = String(e.surface || "website");
      surfaceCounts[surface] = (surfaceCounts[surface] || 0) + 1;
      if (created) {
        const day = created.toISOString().slice(0, 10);
        dailyCounts[day] = (dailyCounts[day] || 0) + 1;
      }
    }

    const sortEntries = (obj: Record<string, number>) =>
      Object.entries(obj)
        .map(([key, count]) => ({ key, count }))
        .sort((a, b) => b.count - a.count);

    const funnel: Record<string, number> = {};
    for (const step of ANALYTICS_FUNNEL) {
      funnel[step] = eventCounts[step] || 0;
    }

    return {
      days: clampedDays,
      totalEvents: docs.length,
      uniqueSessions: sessions.size,
      pageViews,
      eventCounts,
      topPages: sortEntries(pageCounts).slice(0, 25),
      bySurface: surfaceCounts,
      daily: Object.entries(dailyCounts)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, count]) => ({ date, count })),
      topEvents: sortEntries(eventCounts).slice(0, 30),
      funnel,
      generatedAt: new Date().toISOString(),
    };
  }
}
