import { Router, Request, Response } from "express";
import { verifyFirebaseToken } from "../middleware/auth";
import { createRateLimiter } from "../middleware/rateLimit";
import { db } from "../config/firebase";
import { FieldValue } from "firebase-admin/firestore";
import { AnalyticsService } from "../services/analytics_service";

export const shortlistRouter = Router();
shortlistRouter.use(verifyFirebaseToken);

const writeLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 300,
  message: "Too many shortlist changes. Try again later.",
});

const ALLOWED_TYPES = new Set(["venue", "vendor"]);

shortlistRouter.get("/", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const snap = await db
      .collection("user_shortlists")
      .where("customerId", "==", user.uid)
      .limit(100)
      .get();
    const items: any[] = [];
    snap.forEach((doc: any) => items.push({ ...doc.data(), id: doc.id }));
    items.sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")));
    res.json({ success: true, items });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Could not load shortlist." });
  }
});

shortlistRouter.post("/", writeLimiter, async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const type = String(req.body?.type || "").trim().toLowerCase();
    const itemId = String(req.body?.itemId || "").trim().slice(0, 200);
    const name = String(req.body?.name || "").trim().slice(0, 200);
    const city = String(req.body?.city || "").trim().slice(0, 120);
    if (!ALLOWED_TYPES.has(type) || !itemId) {
      res.status(400).json({ error: "type ('venue' or 'vendor') and itemId are required." });
      return;
    }
    const docId = `${user.uid}_${type}_${Buffer.from(itemId).toString("hex").slice(0, 80)}`.slice(0, 220);
    const now = new Date().toISOString();
    const record = {
      id: docId,
      customerId: user.uid,
      type,
      itemId,
      name: name || (type === "venue" ? "Venue" : "Vendor"),
      city,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection("user_shortlists").doc(docId).set(record, { merge: true });
    try {
      await AnalyticsService.record({
        name: "shortlist_added",
        surface: "backend",
        page: `/${type}s/${itemId}`,
        userId: user.uid,
        properties: { type, itemId },
      });
    } catch {
      // Analytics must never block shortlist saves.
    }
    res.status(201).json({ success: true, item: record });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Could not add to shortlist." });
  }
});

shortlistRouter.delete("/:type/:itemId", writeLimiter, async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const type = String(req.params.type || "").trim().toLowerCase();
    const itemId = String(req.params.itemId || "").trim().slice(0, 200);
    if (!ALLOWED_TYPES.has(type) || !itemId) {
      res.status(400).json({
        error: "Invalid shortlist item.",
      });
      return;
    }
    const docId = `${user.uid}_${type}_${Buffer.from(itemId).toString("hex").slice(0, 80)}`.slice(0, 220);
    await db.collection("user_shortlists").doc(docId).delete();
    res.json({ success: true, removed: true });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Could not remove from shortlist." });
  }
});
