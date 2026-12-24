/**
 * Vendor equipment submissions.
 *
 * Mounted inside the authenticated design router at /api/design/vendor/equipment.
 * Vendors can submit equipment for review and manage their own unapproved drafts.
 * They can never self-verify; approval happens only through the admin equipment API.
 */

import { Router, Request, Response } from "express";
import { db } from "../config/firebase";
import { EquipmentService, equipmentTemplateList } from "../services/design/equipment_service";
import { createRateLimiter } from "../middleware/rateLimit";

export const vendorGearRouter = Router();
const vendorImportLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 30,
  message: "Too many vendor import attempts. Try again later.",
});
const vendorWriteLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 120,
  message: "Too many vendor gear changes. Try again later.",
});

async function resolveVendorId(req: Request, res: Response): Promise<string | null> {
  const user = (req as any).user;
  if (!user || (user.role !== "vendor" && user.role !== "admin")) {
    res.status(403).json({ error: "Vendor access required." });
    return null;
  }
  let vendorId: string | null =
    typeof user.vendorId === "string" && user.vendorId.trim() ? user.vendorId.trim() : null;
  if (!vendorId) {
    const uid = user.uid;
    if (!uid) {
      res.status(403).json({ error: "Vendor account could not be resolved." });
      return null;
    }
    const snap = await db.collection("vendors").where("userId", "==", uid).limit(1).get();
    snap.forEach((doc: any) => {
      if (!vendorId) vendorId = doc.id;
    });
  }
  if (!vendorId) {
    res.status(403).json({ error: "No vendor business profile is linked to this account." });
    return null;
  }
  // Never trust a vendorId claim blindly: verify the vendor profile exists and is usable.
  const vendorSnap = await db.collection("vendors").doc(vendorId).get();
  if (!vendorSnap.exists) {
    res.status(403).json({ error: "Vendor business profile was not found." });
    return null;
  }
  const vData: any = vendorSnap.data() ?? {};
  if (user.role === "vendor" && vData.userId && vData.userId !== user.uid) {
    res.status(403).json({ error: "Vendor profile does not belong to this account." });
    return null;
  }
  const status = String(vData.status ?? "").toLowerCase();
  if (["suspended", "inactive", "disabled", "rejected", "blocked"].includes(status)) {
    res.status(403).json({ error: "Your vendor account is not active. Contact Eventalogy support." });
    return null;
  }
  return vendorId;
}

function sendError(res: Response, err: any, fallback = "Vendor equipment request failed."): void {
  const status = typeof err?.status === "number" ? err.status : 500;
  res.status(status).json({
    error: status >= 500 ? fallback : err.message,
    code: err?.code,
    ...(Array.isArray(err?.errors) ? { errors: err.errors } : {}),
  });
}

vendorGearRouter.get("/templates", async (req: Request, res: Response) => {
  const vendorId = await resolveVendorId(req, res);
  if (!vendorId) return;
  res.json({ templates: equipmentTemplateList() });
});

vendorGearRouter.get("/", async (req: Request, res: Response) => {
  try {
    const vendorId = await resolveVendorId(req, res);
    if (!vendorId) return;
    const items = await EquipmentService.list({ vendorId });
    res.json({ items, count: items.length });
  } catch (err) {
    sendError(res, err, "Could not load your gear list.");
  }
});

vendorGearRouter.post("/import", vendorImportLimiter, async (req: Request, res: Response) => {
  try {
    const vendorId = await resolveVendorId(req, res);
    if (!vendorId) return;
    const csv = typeof req.body?.csv === "string" ? req.body.csv : "";
    if (!csv.trim()) {
      res.status(400).json({ error: "Request body must include csv text with a header row." });
      return;
    }
    if (Buffer.byteLength(csv, "utf8") > 1024 * 1024) {
      res.status(413).json({ error: "CSV is too large. Keep vendor imports under 1 MB per batch." });
      return;
    }
    const result = await EquipmentService.importCsv(csv, {
      isAdmin: false,
      source: "vendor",
      vendorId,
    });
    res.status(200).json({
      ...result,
      message: "Valid rows were saved as unverified drafts for admin review.",
    });
  } catch (err) {
    sendError(res, err, "Could not import your gear CSV.");
  }
});

vendorGearRouter.post("/", vendorWriteLimiter, async (req: Request, res: Response) => {
  try {
    const vendorId = await resolveVendorId(req, res);
    if (!vendorId) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const item = await EquipmentService.create(
      {
        ...body,
        vendorId,
        source: "vendor",
        verified: false,
        active: false,
      },
      { isAdmin: false, source: "vendor" }
    );
    res.status(201).json({
      item,
      message: "Submitted for admin review. It is not visible to planners until approved.",
    });
  } catch (err) {
    sendError(res, err, "Could not submit equipment for review.");
  }
});

vendorGearRouter.patch("/:id", async (req: Request, res: Response) => {
  try {
    const vendorId = await resolveVendorId(req, res);
    if (!vendorId) return;
    const id = String(req.params.id);
    const existing = await EquipmentService.get(id);
    if (!existing) {
      res.status(404).json({ error: "Equipment item not found." });
      return;
    }
    if (existing.vendorId !== vendorId) {
      res.status(403).json({ error: "You can only edit your own equipment submissions." });
      return;
    }
    if (existing.verified || existing.source !== "vendor") {
      res.status(409).json({
        error: "Approved or admin-managed equipment is locked. Contact an admin to change it.",
        code: "VENDOR_GEAR_LOCKED",
      });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const item = await EquipmentService.update(
      id,
      {
        ...body,
        vendorId,
        source: "vendor",
        verified: false,
        active: false,
      },
      { isAdmin: false }
    );
    res.json({ item });
  } catch (err) {
    sendError(res, err, "Could not update your equipment submission.");
  }
});

vendorGearRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const vendorId = await resolveVendorId(req, res);
    if (!vendorId) return;
    const id = String(req.params.id);
    const existing = await EquipmentService.get(id);
    if (!existing) {
      res.status(404).json({ error: "Equipment item not found." });
      return;
    }
    if (existing.vendorId !== vendorId) {
      res.status(403).json({ error: "You can only delete your own equipment submissions." });
      return;
    }
    if (existing.verified || existing.source !== "vendor") {
      res.status(409).json({
        error: "Approved or admin-managed equipment cannot be deleted by a vendor.",
        code: "VENDOR_GEAR_LOCKED",
      });
      return;
    }
    await EquipmentService.remove(id);
    res.json({ success: true });
  } catch (err) {
    sendError(res, err, "Could not delete your equipment submission.");
  }
});
