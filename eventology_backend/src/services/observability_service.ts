/**
 * Lightweight operational observability for Eventalogy backend.
 * No external service is required: exposes Prometheus-style counters and
 * optional webhook alerts when ALERT_WEBHOOK_URL is configured.
 */
import { NextFunction, Request, Response } from "express";
import { paymentProviderService } from "./payment_provider_service";

interface RouteMetric {
  count: number;
  errorCount: number;
  totalMs: number;
  maxMs: number;
}

const startedAtMs = Date.now();
const metrics = new Map<string, RouteMetric>();
let totalRequests = 0;
let totalErrors = 0;
let inFlight = 0;

const alertThrottle = new Map<string, number>();
const ALERT_THROTTLE_MS = 60_000;

function routeLabel(req: Request): string {
  const routePath =
    (req.route && typeof (req.route as any).path === "string" && (req.route as any).path) ||
    req.path ||
    "/";
  const full = `${req.baseUrl || ""}${routePath}`.replace(/\/+/g, "/");
  return full
    .replace(/\/[a-f0-9]{16,}/gi, "/:id")
    .replace(/\/\d+/g, "/:n")
    .slice(0, 120);
}

export async function sendOperationalAlert(
  message: string,
  details: Record<string, unknown> = {}
): Promise<boolean> {
  const url = (process.env.ALERT_WEBHOOK_URL || "").trim();
  if (!url) return false;
  const key = message.slice(0, 80);
  const now = Date.now();
  const last = alertThrottle.get(key) ?? 0;
  if (now - last < ALERT_THROTTLE_MS) return false;
  alertThrottle.set(key, now);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: `[Eventalogy backend] ${message}`,
        service: "eventology-agent-runtime",
        timestamp: new Date().toISOString(),
        details,
      }),
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function observabilityMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const start = process.hrtime.bigint();
  inFlight++;
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    inFlight = Math.max(0, inFlight - 1);
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    const status = res.statusCode;
    totalRequests++;
    if (status >= 400) totalErrors++;
    const label = routeLabel(req);
    const current = metrics.get(label) ?? {
      count: 0,
      errorCount: 0,
      totalMs: 0,
      maxMs: 0,
    };
    current.count++;
    if (status >= 500) current.errorCount++;
    current.totalMs += ms;
    current.maxMs = Math.max(current.maxMs, ms);
    metrics.set(label, current);
    if (status >= 500) {
      sendOperationalAlert(`HTTP ${status} on ${req.method} ${label}`, {
        status,
        path: req.originalUrl?.split("?")[0],
        durationMs: Math.round(ms),
      }).catch(() => {});
    }
  };
  res.on("finish", finish);
  res.on("close", finish);
  next();
}

function escapeLabel(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n");
}

export function renderPrometheusMetrics(): string {
  const lines: string[] = [];
  lines.push("# HELP eventology_uptime_seconds Process uptime in seconds.");
  lines.push("# TYPE eventology_uptime_seconds gauge");
  lines.push(
    `eventology_uptime_seconds ${((Date.now() - startedAtMs) / 1000).toFixed(1)}`
  );
  lines.push("# HELP eventology_http_requests_total Total HTTP requests.");
  lines.push("# TYPE eventology_http_requests_total counter");
  lines.push(`eventology_http_requests_total ${totalRequests}`);
  lines.push("# HELP eventology_http_errors_total Total HTTP 4xx/5xx responses.");
  lines.push("# TYPE eventology_http_errors_total counter");
  lines.push(`eventology_http_errors_total ${totalErrors}`);
  lines.push("# HELP eventology_http_in_flight_requests Current active requests.");
  lines.push("# TYPE eventology_http_in_flight_requests gauge");
  lines.push(`eventology_http_in_flight_requests ${inFlight}`);

  lines.push("# HELP eventology_route_requests_total Requests by route.");
  lines.push("# TYPE eventology_route_requests_total counter");
  for (const [route, m] of metrics.entries()) {
    lines.push(
      `eventology_route_requests_total{route="${escapeLabel(route)}"} ${m.count}`
    );
  }
  lines.push("# HELP eventology_route_errors_total 5xx responses by route.");
  lines.push("# TYPE eventology_route_errors_total counter");
  for (const [route, m] of metrics.entries()) {
    if (m.errorCount > 0) {
      lines.push(
        `eventology_route_errors_total{route="${escapeLabel(route)}"} ${m.errorCount}`
      );
    }
  }
  lines.push("# HELP eventology_route_duration_ms_sum Sum of request durations.");
  lines.push("# TYPE eventology_route_duration_ms_sum counter");
  for (const [route, m] of metrics.entries()) {
    lines.push(
      `eventology_route_duration_ms_sum{route="${escapeLabel(route)}"} ${m.totalMs.toFixed(1)}`
    );
  }
  lines.push("# HELP eventology_route_duration_ms_max Max request duration.");
  lines.push("# TYPE eventology_route_duration_ms_max gauge");
  for (const [route, m] of metrics.entries()) {
    lines.push(
      `eventology_route_duration_ms_max{route="${escapeLabel(route)}"} ${m.maxMs.toFixed(1)}`
    );
  }

  lines.push("# HELP eventology_integration_configured 1 when provider credentials are configured.");
  lines.push("# TYPE eventology_integration_configured gauge");
  const flags: Array<[string, boolean]> = [
    ["razorpayx_payouts", paymentProviderService.isPayoutConfigured()],
    ["razorpay_refunds", paymentProviderService.isRefundConfigured()],
    ["alert_webhook", Boolean((process.env.ALERT_WEBHOOK_URL || "").trim())],
    ["llm_openrouter", Boolean((process.env.OPENROUTER_API_KEY || "").trim())],
    ["llm_gemini", Boolean((process.env.GEMINI_API_KEY || "").trim())],
    ["whatsapp", Boolean((process.env.WHATSAPP_ACCESS_TOKEN || "").trim())],
    ["instagram", Boolean((process.env.INSTAGRAM_PAGE_ACCESS_TOKEN || "").trim())],
  ];
  for (const [name, configured] of flags) {
    lines.push(
      `eventology_integration_configured{integration="${name}"} ${configured ? 1 : 0}`
    );
  }
  return lines.join("\n") + "\n";
}

export function resetObservabilityMetricsForTests(): void {
  metrics.clear();
  totalRequests = 0;
  totalErrors = 0;
  inFlight = 0;
  alertThrottle.clear();
}

export function getObservabilitySnapshot() {
  return {
    totalRequests,
    totalErrors,
    inFlight,
    routes: metrics.size,
    uptimeSeconds: Math.round((Date.now() - startedAtMs) / 1000),
  };
}
