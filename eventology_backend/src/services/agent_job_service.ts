/**
 * Durable background job queue for long-running AI graph requests.
 *
 * Jobs are stored in Firestore `agent_jobs`, claimed by a worker, and updated
 * with status/result. A lightweight polling timer picks up queued jobs so the
 * process can restart without losing submitted work. No external Redis is
 * required.
 */

import { randomUUID } from "crypto";
import { db } from "../config/firebase";

const JOBS = "agent_jobs";
const RESULT_MAX_BYTES = 700 * 1024;

export type AgentJobStatus =
  | "queued"
  | "running"
  | "completed"
  | "awaiting_approval"
  | "failed";

export interface AgentJobInput {
  message: string;
  conversationId?: string;
  eventId?: string;
  initialRequirements?: Record<string, any>;
  artifactOptions?: Record<string, unknown>;
  spacePlanRequest?: Record<string, unknown>;
}

export interface AgentJobRecord {
  jobId: string;
  userId: string;
  role?: string;
  status: AgentJobStatus;
  input: AgentJobInput;
  attempts: number;
  workerId?: string;
  conversationId?: string;
  interrupted?: boolean;
  state?: Record<string, any> | null;
  stateOmittedReason?: string;
  error?: string | null;
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  finishedAt?: string;
}

export interface AgentJobExecutionResult {
  status: "completed" | "awaiting_approval";
  conversationId: string;
  interrupted?: boolean;
  state?: Record<string, any> | null;
  error?: string;
}

export type AgentJobExecutor = (
  job: AgentJobRecord
) => Promise<AgentJobExecutionResult>;

export class AgentJobService {
  private static executor: AgentJobExecutor | null = null;
  private static workerTimer: ReturnType<typeof setInterval> | null = null;
  private static readonly workerId = `worker-${process.pid}-${randomUUID().slice(0, 8)}`;
  private static active = new Set<string>();

  static setExecutor(executor: AgentJobExecutor): void {
    this.executor = executor;
  }

  static async createJob(params: {
    userId: string;
    role?: string;
    input: AgentJobInput;
  }): Promise<AgentJobRecord> {
    const ref = db.collection(JOBS).doc();
    const now = new Date().toISOString();
    const record: AgentJobRecord = {
      jobId: ref.id,
      userId: params.userId,
      ...(params.role ? { role: params.role } : {}),
      status: "queued",
      input: params.input,
      attempts: 0,
      createdAt: now,
      updatedAt: now,
    };
    await ref.set(record);
    // Start asynchronously after the HTTP response can return 202.
    setTimeout(() => {
      this.processJob(ref.id).catch(() => {});
    }, 0);
    return record;
  }

  static async processJob(jobId: string): Promise<AgentJobRecord | null> {
    if (!this.executor || this.active.has(jobId)) return null;
    this.active.add(jobId);
    const ref = db.collection(JOBS).doc(jobId);
    try {
      const snap = await ref.get();
      if (!snap.exists) return null;
      const job = snap.data() as AgentJobRecord;
      if (job.status !== "queued") return job;
      const startedAt = new Date().toISOString();
      await ref.update({
        status: "running",
        attempts: (job.attempts || 0) + 1,
        workerId: this.workerId,
        startedAt,
        updatedAt: startedAt,
      });
      const running: AgentJobRecord = {
        ...job,
        status: "running",
        attempts: (job.attempts || 0) + 1,
        workerId: this.workerId,
        startedAt,
        updatedAt: startedAt,
      };
      try {
        const result = await this.executor(running);
        const finishedAt = new Date().toISOString();
        let serialized: string | null = null;
        let omitted: string | undefined;
        try {
          serialized = result.state ? JSON.stringify(result.state) : null;
          if (serialized && Buffer.byteLength(serialized, "utf8") > RESULT_MAX_BYTES) {
            omitted = "State exceeded 700KB; fetch it from /api/agent/status/:conversationId.";
          }
        } catch {
          omitted = "State could not be serialized.";
        }
        const update: Record<string, any> = {
          status: result.status,
          conversationId: result.conversationId,
          interrupted: result.interrupted === true,
          state: omitted ? null : result.state ?? null,
          ...(omitted ? { stateOmittedReason: omitted } : {}),
          error: result.error ?? null,
          finishedAt,
          updatedAt: finishedAt,
        };
        await ref.update(update);
        return { ...running, ...update } as AgentJobRecord;
      } catch (err: any) {
        const finishedAt = new Date().toISOString();
        const error = String(err?.message || "Agent job failed.").slice(0, 500);
        await ref.update({
          status: "failed",
          error,
          finishedAt,
          updatedAt: finishedAt,
        });
        return {
          ...running,
          status: "failed",
          error,
          finishedAt,
          updatedAt: finishedAt,
        };
      }
    } finally {
      this.active.delete(jobId);
    }
  }

  static async getJob(
    jobId: string,
    user: { uid: string; role?: string }
  ): Promise<AgentJobRecord | null> {
    const snap = await db.collection(JOBS).doc(jobId).get();
    if (!snap.exists) return null;
    const job = snap.data() as AgentJobRecord;
    if (job.userId !== user.uid && user.role !== "admin") {
      const err: any = new Error("You do not have permission to view this job.");
      err.status = 403;
      err.code = "AGENT_JOB_FORBIDDEN";
      throw err;
    }
    return { ...job, jobId: snap.id || job.jobId };
  }

  static async listJobsForUser(
    userId: string,
    includeAll = false
  ): Promise<AgentJobRecord[]> {
    const snap = includeAll
      ? await db.collection(JOBS).limit(25).get()
      : await db.collection(JOBS).where("userId", "==", userId).limit(25).get();
    const jobs: AgentJobRecord[] = [];
    snap.forEach((doc: any) => {
      jobs.push({ ...(doc.data() as AgentJobRecord), jobId: doc.id });
    });
    return jobs
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, 25);
  }

  /** Poll for queued jobs; safe to run in multiple backend instances. */
  static startWorker(intervalMs = 5000): void {
    if (this.workerTimer) return;
    const timer = setInterval(() => {
      this.pollOnce().catch(() => {});
    }, intervalMs);
    if (typeof (timer as any).unref === "function") (timer as any).unref();
    this.workerTimer = timer;
  }

  static stopWorkerForTests(): void {
    if (this.workerTimer) clearInterval(this.workerTimer);
    this.workerTimer = null;
    this.active.clear();
  }

  static async pollOnce(): Promise<number> {
    if (!this.executor) return 0;
    try {
      const snap = await db
        .collection(JOBS)
        .where("status", "==", "queued")
        .limit(10)
        .get();
      let processed = 0;
      for (const doc of snap.docs) {
        const job = doc.data() as AgentJobRecord;
        if (this.active.has(doc.id)) continue;
        this.processJob(doc.id).catch(() => {});
        processed++;
      }
      return processed;
    } catch {
      return 0;
    }
  }
}
