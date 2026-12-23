/**
 * Admin Equipment & Kits Library API.
 * Mounted at /api/admin/equipment (before the general admin router).
 * Only admins can write. All operations are validated deterministically.
 */

import { Router, Request, Response, NextFunction } from "express";
import { verifyFirebaseToken } from "../middleware/auth";
import { EquipmentService, equipmentTemplateList } from "../services/design/equipment_service";
import { EquipmentKitService } from "../services/design/equipment_kits";
import {
  buildValidatedSpecDraft,
  extractEquipmentSpecDraft,
  extractSpecWithVision,
  extractTextFromPdfBuffer,
  specFileMagicType,
} from "../services/design/equipment_spec_reader";
import { createRateLimiter } from "../middleware/rateLimit";

const uploadLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 20,
  message: "Too many equipment import/draft attempts. Try again later.",
});

export const adminEquipmentRouter = Router();

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const user = (req as any).user;
  if (!user || user.role !== "admin") {
    res.status(403).json({ error: "Admin access required." });
    return;
  }
  next();
}

function sendError(res: Response, err: any, fallback = "Equipment request failed."): void {
  const status = typeof err?.status === "number" ? err.status : 500;
  res.status(status).json({
    error: status >= 500 ? fallback : err.message,
    code: err?.code,
    ...(Array.isArray(err?.errors) ? { errors: err.errors } : {}),
  });
}

adminEquipmentRouter.use(verifyFirebaseToken, requireAdmin);

adminEquipmentRouter.get("/templates", (_req: Request, res: Response) => {
  res.json({ templates: equipmentTemplateList() });
});

adminEquipmentRouter.get("/", async (req: Request, res: Response) => {
  try {
    const verifiedOnly = req.query.verified === "true";
    const activeOnly = req.query.active === "true";
    const items = await EquipmentService.list({
      verifiedOnly,
      activeOnly,
      category: typeof req.query.category === "string" ? req.query.category : undefined,
      search: typeof req.query.search === "string" ? req.query.search : undefined,
      source: typeof req.query.source === "string" ? req.query.source : undefined,
      vendorId: typeof req.query.vendorId === "string" ? req.query.vendorId : undefined,
    });
    res.json({ items, count: items.length });
  } catch (err) {
    sendError(res, err, "Could not load equipment library.");
  }
});

adminEquipmentRouter.post("/", async (req: Request, res: Response) => {
  try {
    const item = await EquipmentService.create(req.body ?? {}, { isAdmin: true });
    res.status(201).json({ item });
  } catch (err) {
    sendError(res, err, "Could not save equipment item.");
  }
});

adminEquipmentRouter.post("/import", uploadLimiter, async (req: Request, res: Response) => {
  try {
    const csv = typeof req.body?.csv === "string" ? req.body.csv : "";
    if (!csv.trim()) {
      res.status(400).json({ error: "Request body must include csv (text with a header row)." });
      return;
    }
    if (Buffer.byteLength(csv, "utf8") > 2 * 1024 * 1024) {
      res.status(413).json({ error: "CSV is too large. Keep imports under 2 MB per batch." });
      return;
    }
    const result = await EquipmentService.importCsv(csv);
    res.status(200).json(result);
  } catch (err) {
    sendError(res, err, "Could not import equipment CSV.");
  }
});

adminEquipmentRouter.post("/spec-draft", uploadLimiter, async (req: Request, res: Response) => {
  try {
    const rawText = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (!rawText) {
      res.status(400).json({ error: "Paste spec-sheet text to extract a draft." });
      return;
    }
    if (rawText.length > 20000) {
      res.status(413).json({ error: "Spec text is too large. Keep it under 20,000 characters." });
      return;
    }
    const draft = extractEquipmentSpecDraft(rawText);
    const checked = buildValidatedSpecDraft(draft);
    if (!checked.valid || !checked.payload) {
      res.status(422).json({
        error: checked.errors.join(" "),
        missingFields: checked.missingFields,
        errors: checked.errors,
        draft,
      });
      return;
    }
    const item = await EquipmentService.create(
      {
        ...checked.payload,
        source: "ai_draft",
        verified: false,
        active: false,
      },
      { isAdmin: false, source: "ai_draft" }
    );
    res.status(201).json({
      item,
      draft,
      missingFields: [],
      message: "Draft created. Review, verify and activate it before planning use.",
    });
  } catch (err) {
    sendError(res, err, "Could not extract a draft from the spec text.");
  }
});

adminEquipmentRouter.post("/spec-file-draft", uploadLimiter, async (req: Request, res: Response) => {
  try {
    const rawBase64 = typeof req.body?.dataBase64 === "string" ? req.body.dataBase64 : "";
    if (!rawBase64.trim()) {
      res.status(400).json({ error: "dataBase64 is required." });
      return;
    }
    const cleanedBase64 = rawBase64.replace(/^data:[^;]+;base64,/i, "").replace(/\s+/g, "");
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(cleanedBase64)) {
      res.status(400).json({ error: "dataBase64 is not valid base64." });
      return;
    }
    const buffer = Buffer.from(cleanedBase64, "base64");
    if (buffer.length === 0) {
      res.status(400).json({ error: "Uploaded file is empty." });
      return;
    }
    if (buffer.length > 5 * 1024 * 1024) {
      res.status(413).json({ error: "Spec file is too large. Limit is 5 MB." });
      return;
    }
    const magic = specFileMagicType(buffer);
    if (!magic) {
      res.status(400).json({
        error: "Unsupported file. Upload a PDF, PNG, JPEG or WebP spec sheet.",
        code: "UNSUPPORTED_FILE",
      });
      return;
    }
    const fileName = typeof req.body?.fileName === "string" ? req.body.fileName.replace(/[\\/]/g, "_").slice(0, 120) : "spec";
    let draft;
    if (magic === "pdf") {
      const text = extractTextFromPdfBuffer(buffer);
      if (text.trim().length < 8) {
        res.status(422).json({
          error: "No readable text found in this PDF. Upload a clear image/scan or paste the spec text.",
          code: "PDF_NO_TEXT",
          missingFields: ["name", "category", "footprintWidthM", "footprintDepthM", "heightM"],
        });
        return;
      }
      draft = extractEquipmentSpecDraft(text);
    } else {
      const mime = magic === "png" ? "image/png" : magic === "webp" ? "image/webp" : "image/jpeg";
      const vision = await extractSpecWithVision({ mimeType: mime, base64: cleanedBase64 });
      if (vision.error) {
        res.status(422).json({
          error: vision.error,
          code: "VISION_UNAVAILABLE",
          missingFields: [],
          draft: vision.draft,
        });
        return;
      }
      draft = vision.draft;
    }
    const checked = buildValidatedSpecDraft(draft);
    if (!checked.valid || !checked.payload) {
      res.status(422).json({
        error: checked.errors.join(" "),
        missingFields: checked.missingFields,
        errors: checked.errors,
        draft,
      });
      return;
    }
    const item = await EquipmentService.create(
      {
        ...checked.payload,
        source: "ai_draft",
        verified: false,
        active: false,
        notes: `Draft extracted from ${fileName} (${magic}) — verify all fields before approving.`,
      },
      { isAdmin: false, source: "ai_draft" }
    );
    res.status(201).json({
      item,
      draft,
      missingFields: [],
      message: "Draft created from file. Review, verify and activate it before planning use.",
    });
  } catch (err) {
    sendError(res, err, "Could not extract a draft from the spec file.");
  }
});

adminEquipmentRouter.get("/kits", async (_req: Request, res: Response) => {
  try {
    const kits = await EquipmentKitService.list();
    res.json({ kits, count: kits.length });
  } catch (err) {
    sendError(res, err, "Could not load equipment kits.");
  }
});

adminEquipmentRouter.post("/kits", async (req: Request, res: Response) => {
  try {
    const kit = await EquipmentKitService.create(req.body ?? {}, { isAdmin: true });
    res.status(201).json({ kit });
  } catch (err) {
    sendError(res, err, "Could not save equipment kit.");
  }
});

adminEquipmentRouter.patch("/kits/:kitId", async (req: Request, res: Response) => {
  try {
    const kit = await EquipmentKitService.update(String(req.params.kitId), req.body ?? {}, {
      isAdmin: true,
    });
    if (!kit) {
      res.status(404).json({ error: "Equipment kit not found." });
      return;
    }
    res.json({ kit });
  } catch (err) {
    sendError(res, err, "Could not update equipment kit.");
  }
});

adminEquipmentRouter.delete("/kits/:kitId", async (req: Request, res: Response) => {
  try {
    const removed = await EquipmentKitService.remove(String(req.params.kitId));
    if (!removed) {
      res.status(404).json({ error: "Equipment kit not found." });
      return;
    }
    res.json({ success: true });
  } catch (err) {
    sendError(res, err, "Could not delete equipment kit.");
  }
});

adminEquipmentRouter.patch("/:id", async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const item = await EquipmentService.update(id, req.body ?? {}, { isAdmin: true });
    if (!item) {
      res.status(404).json({ error: "Equipment item not found." });
      return;
    }
    res.json({ item });
  } catch (err) {
    sendError(res, err, "Could not update equipment item.");
  }
});

adminEquipmentRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const removed = await EquipmentService.remove(String(req.params.id));
    if (!removed) {
      res.status(404).json({ error: "Equipment item not found." });
      return;
    }
    res.json({ success: true });
  } catch (err) {
    sendError(res, err, "Could not delete equipment item.");
  }
});
