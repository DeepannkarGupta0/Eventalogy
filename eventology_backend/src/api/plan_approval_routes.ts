import { Router, Request, Response } from "express";
import { verifyFirebaseToken } from "../middleware/auth";
import { createRateLimiter } from "../middleware/rateLimit";
import { PlanApprovalService } from "../services/plan_approval_service";

export const planApprovalRouter = Router();
planApprovalRouter.use(verifyFirebaseToken);

const writeLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 60,
  message: "Too many plan approval requests. Try again later.",
});

function statusFor(err: any): number {
  return typeof err?.status === "number" ? err.status : 500;
}

// Customer: submit the generated plan for the one admin approval.
planApprovalRouter.post("/", writeLimiter, async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const record = await PlanApprovalService.submitForCustomer(user.uid, {
      conversationId: req.body?.conversationId,
      eventId: req.body?.eventId,
      note: req.body?.note,
    });
    res.status(201).json({ success: true, approval: record });
  } catch (err: any) {
    res.status(statusFor(err)).json({
      error: err?.message || "Could not submit plan for approval.",
      code: err?.code,
    });
  }
});

// Customer: own approval history/status.
planApprovalRouter.get("/mine", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const approvals = await PlanApprovalService.listForCustomer(user.uid);
    res.json({ success: true, approvals });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Could not load approvals." });
  }
});

// Admin: pending/all plan approval requests.
planApprovalRouter.get("/admin", async (req: Request, res: Response) => {
  try {
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const approvals = await PlanApprovalService.listForAdmin((req as any).user, status);
    res.json({ success: true, approvals });
  } catch (err: any) {
    res.status(statusFor(err)).json({
      error: err?.message || "Could not load plan approvals.",
      code: err?.code,
    });
  }
});

// Admin: ONE approval approves both plan and inquiries, then dispatches them.
planApprovalRouter.post("/admin/:id/approve", writeLimiter, async (req: Request, res: Response) => {
  try {
    const approval = await PlanApprovalService.approveAndDispatch(
      String(req.params.id),
      (req as any).user,
      typeof req.body?.note === "string" ? req.body.note : undefined
    );
    res.json({ success: true, approval });
  } catch (err: any) {
    res.status(statusFor(err)).json({
      error: err?.message || "Could not approve and dispatch plan.",
      code: err?.code,
    });
  }
});

planApprovalRouter.post("/admin/:id/reject", writeLimiter, async (req: Request, res: Response) => {
  try {
    const approval = await PlanApprovalService.reject(
      String(req.params.id),
      (req as any).user,
      typeof req.body?.reason === "string" ? req.body.reason : undefined
    );
    res.json({ success: true, approval });
  } catch (err: any) {
    res.status(statusFor(err)).json({
      error: err?.message || "Could not reject plan.",
      code: err?.code,
    });
  }
});
