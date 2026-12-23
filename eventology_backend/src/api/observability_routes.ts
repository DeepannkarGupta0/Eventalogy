import { Router, Request, Response } from "express";
import {
  getObservabilitySnapshot,
  renderPrometheusMetrics,
} from "../services/observability_service";

export const observabilityRouter = Router();

/**
 * GET /api/metrics
 * Prometheus text exposition. If METRICS_TOKEN is configured, callers must
 * send `Authorization: Bearer <METRICS_TOKEN>` or `x-metrics-token`.
 */
observabilityRouter.get("/", (req: Request, res: Response) => {
  const token = (process.env.METRICS_TOKEN || "").trim();
  if (token) {
    const auth = String(req.headers.authorization || "");
    const headerToken = String(req.headers["x-metrics-token"] || "");
    const bearer = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (bearer !== token && headerToken !== token) {
      res.status(401).json({ error: "Metrics token required." });
      return;
    }
  }
  res.setHeader("Content-Type", "text/plain; version=0.0.4; charset=utf-8");
  res.status(200).send(renderPrometheusMetrics());
});

observabilityRouter.get("/summary", (req: Request, res: Response) => {
  const token = (process.env.METRICS_TOKEN || "").trim();
  if (token) {
    const auth = String(req.headers.authorization || "");
    const headerToken = String(req.headers["x-metrics-token"] || "");
    const bearer = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (bearer !== token && headerToken !== token) {
      res.status(401).json({ error: "Metrics token required." });
      return;
    }
  }
  res.json({ success: true, ...getObservabilitySnapshot() });
});
