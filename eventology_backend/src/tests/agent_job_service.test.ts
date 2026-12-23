const jobStore: Record<string, any> = {};

jest.mock("../config/firebase", () => ({
  db: {
    collection: (col: string) => ({
      doc: (id?: string) => {
        const docId = id || `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const key = `${col}/${docId}`;
        return {
          id: docId,
          get: jest.fn(async () => ({
            id: docId,
            exists: Boolean(jobStore[key]),
            data: () => (jobStore[key] ? { ...jobStore[key] } : undefined),
          })),
          set: jest.fn(async (data: any) => {
            jobStore[key] = { ...data };
          }),
          update: jest.fn(async (data: any) => {
            if (!jobStore[key]) throw new Error("not found");
            jobStore[key] = { ...jobStore[key], ...data };
          }),
        };
      },
      where: (field: string, _op: string, value: any) => ({
        limit: () => ({
          get: jest.fn(async () => ({
            docs: Object.entries(jobStore)
              .filter(([k]) => k.startsWith(`${col}/`))
              .filter(([, v]) => v[field] === value)
              .map(([k, v]) => ({ id: k.split("/")[1], data: () => ({ ...v }) })),
          })),
        }),
      }),
      limit: () => ({
        get: jest.fn(async () => ({
          docs: Object.entries(jobStore)
            .filter(([k]) => k.startsWith(`${col}/`))
            .map(([k, v]) => ({ id: k.split("/")[1], data: () => ({ ...v }) })),
        })),
      }),
    }),
  },
}));

import { AgentJobService } from "../services/agent_job_service";

describe("AgentJobService durable background queue", () => {
  beforeEach(() => {
    for (const key of Object.keys(jobStore)) delete jobStore[key];
    AgentJobService.stopWorkerForTests();
  });

  afterEach(() => {
    AgentJobService.stopWorkerForTests();
    (AgentJobService as any).executor = null;
  });

  it("runs a queued job asynchronously and stores completed state", async () => {
    AgentJobService.setExecutor(async (job) => ({
      status: "completed",
      conversationId: "wf-job-1",
      interrupted: false,
      state: { workflowId: "wf-job-1", message: job.input.message, ok: true },
    }));

    const job = await AgentJobService.createJob({
      userId: "user-1",
      input: { message: "Plan a wedding", eventId: "evt-1" },
    });
    expect(job.status).toBe("queued");

    // Manual processing is idempotent with the scheduled run.
    await AgentJobService.processJob(job.jobId);
    await new Promise((r) => setTimeout(r, 15));

    const stored = await AgentJobService.getJob(job.jobId, { uid: "user-1" });
    expect(stored?.status).toBe("completed");
    expect(stored?.conversationId).toBe("wf-job-1");
    expect(stored?.state?.ok).toBe(true);
    expect(stored?.attempts).toBe(1);
  });

  it("marks failed jobs with a bounded error and enforces owner access", async () => {
    AgentJobService.setExecutor(async () => {
      throw new Error("model provider offline");
    });
    const job = await AgentJobService.createJob({
      userId: "user-2",
      input: { message: "Plan a conference" },
    });
    await AgentJobService.processJob(job.jobId);
    await new Promise((r) => setTimeout(r, 15));
    const stored = await AgentJobService.getJob(job.jobId, { uid: "user-2" });
    expect(stored?.status).toBe("failed");
    expect(stored?.error).toContain("model provider offline");

    await expect(
      AgentJobService.getJob(job.jobId, { uid: "other-user" })
    ).rejects.toMatchObject({ status: 403, code: "AGENT_JOB_FORBIDDEN" });
    const adminView = await AgentJobService.getJob(job.jobId, {
      uid: "admin",
      role: "admin",
    });
    expect(adminView?.jobId).toBe(job.jobId);
  });

  it("polls queued jobs from storage (restart recovery path)", async () => {
    AgentJobService.setExecutor(async () => ({
      status: "awaiting_approval",
      conversationId: "wf-job-approval",
      interrupted: true,
      state: null,
    }));
    await AgentJobService.createJob({
      userId: "user-3",
      input: { message: "Needs approval" },
    });
    // Let the scheduled immediate run settle before polling.
    await new Promise((r) => setTimeout(r, 15));
    jobStore[`agent_jobs/recovered_job`] = {
      jobId: "recovered_job",
      userId: "user-3",
      status: "queued",
      input: { message: "Recovered after restart" },
      attempts: 0,
      createdAt: "2026-12-23T00:00:00.000Z",
      updatedAt: "2026-12-23T00:00:00.000Z",
    };
    const count = await AgentJobService.pollOnce();
    expect(count).toBeGreaterThanOrEqual(1);
    for (let i = 0; i < 10; i++) {
      const doc = await AgentJobService.getJob("recovered_job", { uid: "user-3" });
      if (doc?.status === "awaiting_approval") break;
      await new Promise((r) => setTimeout(r, 15));
    }
    const recovered = await AgentJobService.getJob("recovered_job", { uid: "user-3" });
    expect(recovered?.status).toBe("awaiting_approval");
    expect(recovered?.interrupted).toBe(true);
  });
});
