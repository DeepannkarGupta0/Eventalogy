import * as express from "express";
import * as fs from "fs";
import * as path from "path";
import { db } from "../config/firebase";
import { verifyFirebaseToken } from "../middleware/auth";

export const auditRouter = express.Router();

const AUDIT_DIR = path.resolve(__dirname, "../../data_audit");
const ALLOWED_FILES = new Set([
  "audit_summary.csv",
  "audit_summary.json",
  "venues_audit.csv",
  "vendors_audit.csv",
  "locations_audit.csv",
  "services_audit.csv",
  "packages_audit.csv",
  "categories_audit.csv",
  "eventTypes_audit.csv",
]);

function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  const user: any = (req as any).user;
  if (!user || user.role !== "admin") {
    res.status(403).json({ error: "Admin access required" });
    return;
  }
  next();
}

/** GET /api/audit/summary — per-collection audit summary */
auditRouter.get("/summary", verifyFirebaseToken, requireAdmin, async (_req, res) => {
  try {
    const snap = await db.collection("data_audits").get();
    const summary: Record<string, any> = {};
    snap.docs.forEach((d) => {
      summary[d.id] = d.data();
    });
    if (Object.keys(summary).length) {
      res.json({ summary });
      return;
    }
    const file = path.join(AUDIT_DIR, "audit_summary.json");
    if (fs.existsSync(file)) {
      res.json({ summary: JSON.parse(fs.readFileSync(file, "utf8")) });
      return;
    }
    res.status(404).json({ error: "No audit report available yet" });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Failed to load audit summary" });
  }
});

/** GET /api/audit/download/:file — download audit CSV (admin only) */
auditRouter.get("/download/:file", verifyFirebaseToken, requireAdmin, (req, res) => {
  const file = String(req.params.file || "");
  if (!ALLOWED_FILES.has(file)) {
    res.status(400).json({ error: "Invalid audit file" });
    return;
  }
  const full = path.join(AUDIT_DIR, file);
  if (!fs.existsSync(full)) {
    res.status(404).json({ error: "Audit file not found. Run scripts/audit-data.js first." });
    return;
  }
  if (file.endsWith(".json")) {
    res.type("application/json").send(fs.readFileSync(full, "utf8"));
    return;
  }
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${file}"`);
  res.send(fs.readFileSync(full));
});
