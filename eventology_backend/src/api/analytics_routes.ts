import { Router, Request, Response } from "express";
import { verifyFirebaseToken } from "../middleware/auth";
import { createRateLimiter } from "../middleware/rateLimit";
import { AnalyticsService } from "../services/analytics_service";

export const analyticsRouter = Router();

const ingestLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 600,
  message: "Too many analytics events. Slow down.",
});

function requireAdmin(req: Request, res: Response): boolean {
  const user = (req as any).user;
  if (!user || user.role !== "admin") {
    res.status(403).json({ error: "Admin authorization is required." });
    return false;
  }
  return true;
}

/**
 * First-party analytics ingest. Accepts a single event or a batch from the
 * website or apps after consent. No cookies or ad identifiers are stored.
 */
analyticsRouter.post("/events", ingestLimiter, async (req: Request, res: Response) => {
  try {
    const rawBody = req.body || {};
    const events = Array.isArray(rawBody.events)
      ? rawBody.events.slice(0, 25)
      : [rawBody];
    const results: string[] = [];
    for (const event of events) {
      const result = await AnalyticsService.record(event, {
        userAgent: req.headers["user-agent"]?.toString(),
      });
      results.push(result.id);
    }
    res.status(202).json({ success: true, accepted: results.length });
  } catch (err: any) {
    res.status(typeof err?.status === "number" ? err.status : 500).json({
      error: err?.message || "Could not record analytics event.",
      code: err?.code,
    });
  }
});

analyticsRouter.get("/admin/summary", verifyFirebaseToken, async (req: Request, res: Response) => {
  try {
    if (!requireAdmin(req, res)) return;
    const days = typeof req.query.days === "string" ? Number(req.query.days) : 7;
    const summary = await AnalyticsService.summary(days);
    res.json({ success: true, summary });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Could not load analytics summary." });
  }
});
