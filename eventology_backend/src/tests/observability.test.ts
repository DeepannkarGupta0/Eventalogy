import express from "express";
import axios from "axios";
import { Server } from "http";
import {
  observabilityMiddleware,
  renderPrometheusMetrics,
  resetObservabilityMetricsForTests,
  sendOperationalAlert,
} from "../services/observability_service";
import { observabilityRouter } from "../api/observability_routes";

describe("Observability metrics and alerts", () => {
  let server: Server;
  let baseUrl = "";

  beforeAll(async () => {
    const app = express();
    app.use(observabilityMiddleware);
    app.get("/ping", (_req, res) => res.json({ ok: true }));
    app.get("/boom", (_req, _res) => {
      throw new Error("boom");
    });
    app.use((err: any, _req: any, res: any, _next: any) => {
      res.status(500).json({ error: err.message });
    });
    app.use("/api/metrics", observabilityRouter);
    await new Promise<void>((resolve) => {
      server = app.listen(0, "127.0.0.1", () => resolve());
    });
    const addr: any = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  beforeEach(() => {
    resetObservabilityMetricsForTests();
    delete process.env.METRICS_TOKEN;
    delete process.env.ALERT_WEBHOOK_URL;
  });

  it("counts requests, errors and durations and exposes Prometheus text", async () => {
    await axios.get(`${baseUrl}/ping`);
    await axios.get(`${baseUrl}/boom`, { validateStatus: () => true });
    const metrics = await axios.get(`${baseUrl}/api/metrics`);
    expect(metrics.status).toBe(200);
    expect(metrics.headers["content-type"]).toContain("text/plain");
    expect(metrics.data).toContain("eventology_http_requests_total 2");
    expect(metrics.data).toContain("eventology_http_errors_total 1");
    expect(metrics.data).toContain('eventology_route_errors_total{route="/boom"} 1');
    expect(metrics.data).toContain('route="/ping"');
    expect(metrics.data).toContain('route="/boom"');
    expect(metrics.data).toContain('integration="razorpayx_payouts"');
    expect(renderPrometheusMetrics()).toContain("eventology_uptime_seconds");
  });

  it("requires METRICS_TOKEN when configured", async () => {
    process.env.METRICS_TOKEN = "metrics-secret-1";
    const denied = await axios.get(`${baseUrl}/api/metrics`, {
      validateStatus: () => true,
    });
    expect(denied.status).toBe(401);
    const allowed = await axios.get(`${baseUrl}/api/metrics`, {
      headers: { Authorization: "Bearer metrics-secret-1" },
    });
    expect(allowed.status).toBe(200);
    const summary = await axios.get(`${baseUrl}/api/metrics/summary`, {
      headers: { "x-metrics-token": "metrics-secret-1" },
    });
    expect(summary.data.success).toBe(true);
  });

  it("posts throttled operational alerts only when ALERT_WEBHOOK_URL is set", async () => {
    const fetchMock = jest.fn(async () => new Response("ok", { status: 200 }));
    const originalFetch = global.fetch;
    (global as any).fetch = fetchMock;
    try {
      expect(await sendOperationalAlert("No URL")).toBe(false);
      process.env.ALERT_WEBHOOK_URL = "https://alerts.example.test/hook";
      expect(await sendOperationalAlert("First alert", { status: 500 })).toBe(true);
      expect(await sendOperationalAlert("First alert", { status: 500 })).toBe(false);
      expect(await sendOperationalAlert("Different alert")).toBe(true);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
      (global as any).fetch = originalFetch;
    }
  });
});
