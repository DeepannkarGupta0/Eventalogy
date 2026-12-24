/**
 * Event Design / 2D Space Planning API.
 *
 * Mounted at /api/design. Authenticated users can:
 * - list verified equipment library items for planning
 * - preview/generate deterministic 2D plans
 * - load, revise (drag/edit operations) and export saved designs
 *
 * Geometry is always owned by the deterministic solver; the AI/UI only sends
 * requirements and edit operations. Saved plans remain preliminary and require review.
 */

import { Router, Request, Response } from "express";
import { verifyFirebaseToken } from "../middleware/auth";
import { createRateLimiter } from "../middleware/rateLimit";
import { DesignService } from "../services/design/design_service";
import { EquipmentService } from "../services/design/equipment_service";
import { EquipmentKitService } from "../services/design/equipment_kits";
import {
  buildDesignScene3d,
  renderDesignSvg2d,
  renderDesignSvg3d,
} from "../services/design/design_renderer";
import { StoredDesign } from "../services/design/design_service";
import { vendorGearRouter } from "./vendor_gear_routes";
import {
  renderDesignDxf,
  renderDesignGlb,
  renderDesignPdf,
  renderDesignPng,
} from "../services/design/design_exporters";
import { getPlanDetails } from "../services/design/design_planning_extras";
import { generateAiDesignReview } from "../services/design/design_ai_review_service";
import {
  buildDesignLogisticsDraft,
  syncDesignTechnicalReviews,
  syncDesignOperationalLinks,
} from "../services/design/design_operations_service";
import {
  createSpacePlanDraftForUser,
  getSpacePlanSummaryForUser,
  suggestSpacePlanEditsForUser,
} from "../services/design/design_agent_tools";
import {
  DesignEvaluationService,
  runGoldenSetEvaluation,
} from "../services/design/design_evaluation_service";
import { DesignCollaborationService } from "../services/design/design_collaboration_service";
import { buildRoomDraft } from "../services/design/room_estimate_service";

export const designRouter = Router();

const previewLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 120,
  message: "Too many plan previews. Try again later.",
});
const mutationLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 240,
  message: "Too many plan edits. Try again later.",
});
const exportLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 150,
  message: "Too many export requests. Try again later.",
});
const aiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 30,
  message: "Too many AI review requests. Try again later.",
});
const feedbackLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 60,
  message: "Too many feedback submissions. Try again later.",
});
const shareLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 40,
  message: "Too many share link requests. Try again later.",
});
const sharedViewLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 300,
  message: "Too many shared plan requests. Try again later.",
});
const sharedCommentLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 60,
  message: "Too many shared plan comments. Try again later.",
});

// Public read-only shared plan endpoints (token-gated; must be registered before auth middleware).
designRouter.get("/shared/:token", sharedViewLimiter, async (req: Request, res: Response) => {
  try {
    const shared = await DesignCollaborationService.getSharedPlan(String(req.params.token || ""));
    res.json({ success: true, ...shared });
  } catch (err) {
    sendError(res, err, "Could not load the shared plan.");
  }
});

designRouter.post(
  "/shared/:token/comments",
  sharedCommentLimiter,
  async (req: Request, res: Response) => {
    try {
      const comment = await DesignCollaborationService.addSharedComment(
        String(req.params.token || ""),
        req.body ?? {}
      );
      res.status(201).json({ success: true, comment });
    } catch (err) {
      sendError(res, err, "Could not add the comment.");
    }
  }
);

designRouter.use(verifyFirebaseToken);
designRouter.use("/vendor/equipment", vendorGearRouter);

function sendError(res: Response, err: any, fallback = "Design request failed."): void {
  const status = typeof err?.status === "number" ? err.status : 500;
  res.status(status).json({
    error: status >= 500 ? fallback : err.message,
    code: err?.code,
  });
}

function canAccess(design: StoredDesign, user: any): boolean {
  return design.ownerId === user?.uid || user?.role === "admin";
}

designRouter.get("/equipment", async (req: Request, res: Response) => {
  try {
    const items = await EquipmentService.list({
      verifiedOnly: true,
      activeOnly: true,
      category: typeof req.query.category === "string" ? req.query.category : undefined,
      search: typeof req.query.search === "string" ? req.query.search : undefined,
    });
    // Only expose planning-safe fields.
    res.json({
      items: items.map((i) => ({
        equipmentId: i.equipmentId,
        name: i.name,
        category: i.category,
        categoryLabel: i.categoryLabel,
        layer: i.layer,
        footprintWidthM: i.footprintWidthM,
        footprintDepthM: i.footprintDepthM,
        heightM: i.heightM,
        clearanceM: i.clearanceM,
        riggingRequired: i.riggingRequired,
        indoorOutdoor: i.indoorOutdoor,
        unitPricePaise: i.unitPricePaise,
        vendorId: i.vendorId,
        tags: i.tags,
      })),
    });
  } catch (err) {
    sendError(res, err, "Could not load equipment catalog.");
  }
});

designRouter.get("/kits", async (_req: Request, res: Response) => {
  try {
    const kits = await EquipmentKitService.catalog();
    res.json({ kits });
  } catch (err) {
    sendError(res, err, "Could not load equipment kits.");
  }
});

designRouter.get("/venues", async (_req: Request, res: Response) => {
  try {
    const venues = await DesignService.listVenueOptions();
    res.json({ venues });
  } catch (err) {
    sendError(res, err, "Could not load venue spatial profiles.");
  }
});

designRouter.get("/events", async (req: Request, res: Response) => {
  try {
    const events = await DesignService.listEventOptions((req as any).user?.uid ?? "");
    res.json({ events });
  } catch (err) {
    sendError(res, err, "Could not load your events.");
  }
});

designRouter.post("/evaluate", async (req: Request, res: Response) => {
  try {
    if ((req as any).user?.role !== "admin") {
      res.status(403).json({ error: "Admin access required to run golden-set evaluation." });
      return;
    }
    const run = runGoldenSetEvaluation();
    const runId = await DesignEvaluationService.storeEvaluationRun(run);
    res.json({ run: { ...run, runId } });
  } catch (err) {
    sendError(res, err, "Could not run design evaluation.");
  }
});

designRouter.get("/evaluate/latest", async (req: Request, res: Response) => {
  try {
    if ((req as any).user?.role !== "admin") {
      res.status(403).json({ error: "Admin access required to view evaluation results." });
      return;
    }
    const run = await DesignEvaluationService.latestEvaluationRun();
    if (!run) {
      res.status(404).json({ error: "No evaluation run has been recorded yet." });
      return;
    }
    res.json({ run });
  } catch (err) {
    sendError(res, err, "Could not load latest evaluation.");
  }
});

designRouter.get("/feedback-summary", async (req: Request, res: Response) => {
  try {
    if ((req as any).user?.role !== "admin") {
      res.status(403).json({ error: "Admin access required to view feedback summary." });
      return;
    }
    const summary = await DesignEvaluationService.feedbackSummary();
    res.json({ summary });
  } catch (err) {
    sendError(res, err, "Could not load feedback summary.");
  }
});

designRouter.post("/preview", previewLimiter, async (req: Request, res: Response) => {
  try {
    const { plan } = await DesignService.resolveRequestAndGenerate(req.body ?? {});
    res.json({ design: plan });
  } catch (err) {
    sendError(res, err, "Could not generate design preview.");
  }
});

// Measurement-first room draft from dimensions + 2-4 room photos.
designRouter.post("/room-estimate", previewLimiter, async (req: Request, res: Response) => {
  try {
    const result = buildRoomDraft(req.body ?? {});
    if (!result.ok) {
      res.status(400).json({
        error: result.errors[0],
        errors: result.errors,
        fieldErrors: result.fieldErrors,
        code: "ROOM_DRAFT_INVALID",
      });
      return;
    }
    res.json({ success: true, draft: result.draft });
  } catch (err) {
    sendError(res, err, "Could not build the room draft.");
  }
});

designRouter.post("/generate", mutationLimiter, async (req: Request, res: Response) => {
  try {
    const result = await DesignService.generateAndSave((req as any).user.uid, req.body ?? {});
    res.status(201).json({ design: result.design, historyEntryId: result.historyEntryId });
  } catch (err) {
    sendError(res, err, "Could not generate and save design.");
  }
});

designRouter.get("/", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const all = req.query.all === "true" && user?.role === "admin";
    const designs = await DesignService.listDesigns(user.uid, all);
    res.json({ designs });
  } catch (err) {
    sendError(res, err, "Could not list designs.");
  }
});

designRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const design = await DesignService.getDesign(String(req.params.id));
    if (!design) {
      res.status(404).json({ error: "Design not found." });
      return;
    }
    if (!canAccess(design, (req as any).user)) {
      res.status(403).json({ error: "You do not have access to this design." });
      return;
    }
    res.json({ design });
  } catch (err) {
    sendError(res, err, "Could not load design.");
  }
});

designRouter.post("/:id/revision", mutationLimiter, async (req: Request, res: Response) => {
  try {
    const operations = req.body?.operations;
    if (!Array.isArray(operations) || operations.length === 0) {
      res.status(400).json({ error: "operations must be a non-empty array." });
      return;
    }
    if (operations.length > 500) {
      res.status(400).json({ error: "A single revision can contain at most 500 operations." });
      return;
    }
    const result = await DesignService.reviseDesign(
      String(req.params.id),
      (req as any).user,
      operations,
      {
        expectedVersion:
          req.body?.expectedVersion === undefined ? undefined : Number(req.body.expectedVersion),
        label: typeof req.body?.label === "string" ? req.body.label : undefined,
      }
    );
    res.json({
      design: result.design,
      historyEntryId: result.historyEntryId,
      previousEntryId: result.previousEntryId ?? null,
    });
  } catch (err) {
    sendError(res, err, "Could not save design revision.");
  }
});

designRouter.get("/:id/history", async (req: Request, res: Response) => {
  try {
    const design = await DesignService.getDesign(String(req.params.id));
    if (!design) {
      res.status(404).json({ error: "Design not found." });
      return;
    }
    if (!canAccess(design, (req as any).user)) {
      res.status(403).json({ error: "You do not have access to this design." });
      return;
    }
    const entries = await DesignService.listHistory(String(req.params.id));
    res.json({ entries });
  } catch (err) {
    sendError(res, err, "Could not load design history.");
  }
});

designRouter.get("/:id/plan-details", async (req: Request, res: Response) => {
  try {
    const design = await DesignService.getDesign(String(req.params.id));
    if (!design) {
      res.status(404).json({ error: "Design not found." });
      return;
    }
    if (!canAccess(design, (req as any).user)) {
      res.status(403).json({ error: "You do not have access to this design." });
      return;
    }
    const details = getPlanDetails(design);
    res.json({ designId: design.designId, version: design.version, revision: design.revision, ...details });
  } catch (err) {
    sendError(res, err, "Could not build plan details.");
  }
});

designRouter.post("/:id/ai-review", aiLimiter, async (req: Request, res: Response) => {
  try {
    const design = await DesignService.getDesign(String(req.params.id));
    if (!design) {
      res.status(404).json({ error: "Design not found." });
      return;
    }
    if (!canAccess(design, (req as any).user)) {
      res.status(403).json({ error: "You do not have access to this design." });
      return;
    }
    const review = await generateAiDesignReview(design);
    res.json({ review });
  } catch (err) {
    sendError(res, err, "Could not generate AI design review.");
  }
});

designRouter.post("/agent/create-draft", mutationLimiter, async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const draft = await createSpacePlanDraftForUser(user.uid, req.body ?? {});
    res.status(201).json({ draft });
  } catch (err) {
    sendError(res, err, "Could not create space plan draft.");
  }
});

designRouter.get("/agent/:id/summary", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const summary = await getSpacePlanSummaryForUser(user.uid, user.role, String(req.params.id));
    res.json({ summary });
  } catch (err) {
    sendError(res, err, "Could not get space plan summary.");
  }
});

designRouter.post("/agent/:id/suggest", aiLimiter, async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const result = await suggestSpacePlanEditsForUser(user.uid, user.role, String(req.params.id));
    res.json(result);
  } catch (err) {
    sendError(res, err, "Could not suggest space plan edits.");
  }
});

designRouter.get("/:id/logistics-draft", async (req: Request, res: Response) => {
  try {
    const design = await DesignService.getDesign(String(req.params.id));
    if (!design) {
      res.status(404).json({ error: "Design not found." });
      return;
    }
    if (!canAccess(design, (req as any).user)) {
      res.status(403).json({ error: "You do not have access to this design." });
      return;
    }
    res.json({ draft: buildDesignLogisticsDraft(design) });
  } catch (err) {
    sendError(res, err, "Could not build logistics draft.");
  }
});

designRouter.post("/:id/sync-operations", mutationLimiter, async (req: Request, res: Response) => {
  try {
    const design = await DesignService.getDesign(String(req.params.id));
    if (!design) {
      res.status(404).json({ error: "Design not found." });
      return;
    }
    if (!canAccess(design, (req as any).user)) {
      res.status(403).json({ error: "You do not have access to this design." });
      return;
    }
    const reviews = await syncDesignTechnicalReviews(design);
    const linkage = await syncDesignOperationalLinks(design);
    res.json({
      designId: design.designId,
      version: design.version,
      revision: design.revision,
      operationsNote: "Logistics draft is preliminary; confirm access windows, curfews and crew with the venue.",
      reviews,
      linkage,
    });
  } catch (err) {
    sendError(res, err, "Could not sync plan operations.");
  }
});

designRouter.post("/:id/share", shareLimiter, async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const share = await DesignCollaborationService.createShare(
      String(req.params.id),
      user,
      req.body?.permission
    );
    res.status(201).json({
      success: true,
      share,
      path: `/studio/index.html#/?sharedPlan=${encodeURIComponent(share.token)}`,
    });
  } catch (err) {
    sendError(res, err, "Could not create a share link.");
  }
});

designRouter.get("/:id/shares", async (req: Request, res: Response) => {
  try {
    const shares = await DesignCollaborationService.listShares(
      String(req.params.id),
      (req as any).user
    );
    res.json({ success: true, shares });
  } catch (err) {
    sendError(res, err, "Could not load share links.");
  }
});

designRouter.delete("/:id/shares/:token", shareLimiter, async (req: Request, res: Response) => {
  try {
    const result = await DesignCollaborationService.revokeShare(
      String(req.params.id),
      String(req.params.token),
      (req as any).user
    );
    res.json({ success: true, ...result });
  } catch (err) {
    sendError(res, err, "Could not revoke the share link.");
  }
});

designRouter.get("/:id/comments", async (req: Request, res: Response) => {
  try {
    const comments = await DesignCollaborationService.listComments(
      String(req.params.id),
      (req as any).user
    );
    res.json({ success: true, comments });
  } catch (err) {
    sendError(res, err, "Could not load plan comments.");
  }
});

designRouter.post("/:id/comments", feedbackLimiter, async (req: Request, res: Response) => {
  try {
    const comment = await DesignCollaborationService.addComment(
      String(req.params.id),
      (req as any).user,
      req.body ?? {}
    );
    res.status(201).json({ success: true, comment });
  } catch (err) {
    sendError(res, err, "Could not add the comment.");
  }
});

designRouter.post("/:id/feedback", feedbackLimiter, async (req: Request, res: Response) => {
  try {
    const design = await DesignService.getDesign(String(req.params.id));
    if (!design) {
      res.status(404).json({ error: "Design not found." });
      return;
    }
    const user = (req as any).user;
    if (!canAccess(design, user)) {
      res.status(403).json({ error: "You do not have access to this design." });
      return;
    }
    const feedback = await DesignEvaluationService.recordFeedback(design, user.uid, req.body ?? {});
    res.status(201).json({ feedback });
  } catch (err) {
    sendError(res, err, "Could not save feedback.");
  }
});

designRouter.post("/:id/restore", mutationLimiter, async (req: Request, res: Response) => {
  try {
    const entryId = typeof req.body?.entryId === "string" ? req.body.entryId.trim() : "";
    if (!entryId) {
      res.status(400).json({ error: "entryId is required to restore a revision." });
      return;
    }
    const result = await DesignService.restoreRevision(
      String(req.params.id),
      (req as any).user,
      entryId
    );
    res.json({ design: result.design, historyEntryId: result.historyEntryId });
  } catch (err) {
    sendError(res, err, "Could not restore design revision.");
  }
});

designRouter.get("/:id/export", exportLimiter, async (req: Request, res: Response) => {
  try {
    const design = await DesignService.getDesign(String(req.params.id));
    if (!design) {
      res.status(404).json({ error: "Design not found." });
      return;
    }
    if (!canAccess(design, (req as any).user)) {
      res.status(403).json({ error: "You do not have access to this design." });
      return;
    }
    const format = String(req.query.format ?? "svg").toLowerCase();
    const download = req.query.download === "1" || req.query.download === "true";
    const safeName = `event-plan-v${design.version}-r${design.revision}`;
    const ext =
      format === "scene3d" || format === "json" || format === "3d"
        ? "json"
        : format === "png" || format === "pdf" || format === "dxf" || format === "glb"
          ? format
          : "svg";
    const disposition = `${download ? "attachment" : "inline"}; filename="${safeName}.${ext}"`;
    res.setHeader("Content-Disposition", disposition);
    res.setHeader("Cache-Control", "private, max-age=0, must-revalidate");

    if (format === "svg" || format === "svg2d" || format === "2d") {
      res.type("image/svg+xml").send(renderDesignSvg2d(design));
      return;
    }
    if (format === "png") {
      const png = await renderDesignPng(design);
      res.type("image/png").send(png);
      return;
    }
    if (format === "pdf") {
      const pdf = await renderDesignPdf(design);
      res.type("application/pdf").send(pdf);
      return;
    }
    if (format === "dxf") {
      res.type("application/dxf; charset=utf-8").send(renderDesignDxf(design));
      return;
    }
    if (format === "glb") {
      res.type("model/gltf-binary").send(renderDesignGlb(design));
      return;
    }
    if (format === "svg3d" || format === "isometric") {
      res.type("image/svg+xml").send(renderDesignSvg3d(design));
      return;
    }
    if (format === "scene3d" || format === "3d") {
      res.json({ scene: buildDesignScene3d(design) });
      return;
    }
    if (format === "json") {
      res.json({ design });
      return;
    }
    res.status(400).json({ error: "Unsupported format. Use svg, svg3d, scene3d, json, png, pdf, dxf or glb." });
  } catch (err) {
    sendError(res, err, "Could not export design.");
  }
});

designRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    await DesignService.deleteDesign(String(req.params.id), (req as any).user);
    res.json({ success: true });
  } catch (err) {
    sendError(res, err, "Could not delete design.");
  }
});
