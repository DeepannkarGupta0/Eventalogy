import express from "express";
import axios from "axios";
import { Server } from "http";
import { liveOperationsRouter } from "../api/live_operations_routes";
import { LiveOperationsService } from "../services/logistics/live_operations_service";

jest.mock("../config/firebase", () => ({
  db: {
    collection: () => ({
      doc: () => ({ get: jest.fn().mockResolvedValue({ exists: false, data: () => undefined }) }),
      where: () => ({ where: () => ({ limit: () => ({ get: jest.fn().mockResolvedValue({ empty: true, docs: [] }) }) }) }),
    }),
  },
}));

describe("Live operations no-demo honesty guard", () => {
  let server: Server;
  let baseUrl = "";

  beforeAll(async () => {
    delete process.env.USE_FIREBASE_EMULATOR;
    const app = express();
    app.use(express.json());
    app.use("/api/operations", liveOperationsRouter);
    await new Promise<void>((resolve) => {
      server = app.listen(0, "127.0.0.1", () => resolve());
    });
    const addr: any = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}/api/operations`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it("returns 404 for missing session instead of fabricating demo cues", async () => {
    const eventId = "no-demo-event-404";
    const res = await axios.get(`${baseUrl}/session/${eventId}`, {
      validateStatus: () => true,
    });
    expect(res.status).toBe(404);
    expect(res.data.code).toBe("LIVE_SESSION_NOT_FOUND");
    expect(LiveOperationsService.getSession(eventId)).toBeNull();
  });

  it("returns 404 JSON for missing session stream and does not create demo data", async () => {
    const eventId = "no-demo-stream-404";
    const res = await axios.get(`${baseUrl}/session/${eventId}/stream`, {
      validateStatus: () => true,
      responseType: "json",
    });
    expect(res.status).toBe(404);
    expect(res.data.code).toBe("LIVE_SESSION_NOT_FOUND");
    expect(LiveOperationsService.getSession(eventId)).toBeNull();
  });

  it("returns a real session once the caller explicitly creates one", async () => {
    const eventId = "real-live-event-200";
    LiveOperationsService.createSession(eventId, {
      version: 1,
      title: "Explicit Real Session",
      doorsOpenTime: "18:00:00",
      eventStartTime: "19:00:00",
      curfewTime: "22:00:00",
      totalCues: 1,
      contingencyCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      cues: [
        {
          cueId: "cue-01",
          cueNumber: "CUE-01",
          act: "doors_open",
          scheduledTime: "18:00:00",
          durationSeconds: 600,
          title: "Doors Open",
          actionSummary: "Open doors",
          operator: "Stage Manager",
        },
      ],
    });
    const res = await axios.get(`${baseUrl}/session/${eventId}`, {
      validateStatus: () => true,
    });
    expect(res.status).toBe(200);
    expect(res.data.session.sessionId).toBe(`live-ros-${eventId}`);
    expect(res.data.session.cues).toHaveLength(1);
    expect(res.data.session.cues[0].title).toBe("Doors Open");
  });
});
