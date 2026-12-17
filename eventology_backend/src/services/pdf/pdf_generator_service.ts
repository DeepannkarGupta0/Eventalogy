import PDFDocument from "pdfkit";
import { createHash } from "crypto";
import type { ProductionArtifact } from "../../graph/state";

export interface PdfGenerationResult {
  buffer: Buffer;
  pageCount: number;
  sha256Hash: string;
  byteSize: number;
}

export interface PdfComplianceCheckRow {
  discipline: string;
  specification: string;
  standard: string;
  result: string;
  status?: "pass" | "pending" | "fail";
}

export interface PdfGenerationContext {
  eventName?: string;
  workflowId?: string;
  guestCount?: number;
  venueName?: string;
  peReviewerName?: string;
  peLicenseNumber?: string;
  peSignedAt?: string;
  complianceChecks?: PdfComplianceCheckRow[];
  bomItems?: any[];
  cpmTasks?: any[];
  cues?: any[];
}

export class PdfGeneratorService {
  /**
   * Deterministically renders a production-grade PDF document for any event deliverable:
   * 1. Event Technical Specification Brief (cover, executive summary, dynamic compliance matrix, PE seal)
   * 2. Equipment Bill of Materials (dynamic cost breakdowns, quantities, totals)
   * 3. Run-of-Show & Logistics Cue Sheet (dynamic CPM timeline and ROS cue sheet)
   */
  public static async generateArtifactPdf(
    artifact: ProductionArtifact,
    context?: PdfGenerationContext
  ): Promise<PdfGenerationResult> {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({
          size: "A4",
          margins: { top: 40, bottom: 40, left: 45, right: 45 },
          bufferPages: true,
          info: {
            Title: artifact.title,
            Author: "Eventology Autonomous Engineering System",
            Subject: `Official Production Deliverable: ${artifact.type}`,
            Keywords: "Eventology, Production Specification, PE Verification, Run-of-Show, BOM",
            CreationDate: new Date(),
          },
        });

        let totalPageCount = 1;
        const chunks: Buffer[] = [];
        doc.on("data", (chunk: Buffer) => chunks.push(chunk));
        doc.on("error", (err: Error) => reject(err));
        doc.on("end", () => {
          const buffer = Buffer.concat(chunks);
          const sha256Hash = createHash("sha256").update(buffer).digest("hex");
          resolve({
            buffer,
            pageCount: totalPageCount,
            sha256Hash,
            byteSize: buffer.length,
          });
        });

        // ─── 1. Header & Corporate Branding ──────────────────────────────────
        this.renderHeader(doc, artifact, context);

        // ─── 2. Executive Metadata Box ───────────────────────────────────────
        this.renderMetadataBox(doc, artifact, context);

        // ─── 3. Content Body (Discipline-Specific Layouts) ────────────────────
        if (artifact.type === "equipment_bom" || artifact.artifactId.includes("bom")) {
          this.renderBOMContent(doc, artifact, context);
        } else if (artifact.type === "schedule" || artifact.artifactId.includes("schedule") || artifact.artifactId.includes("ros")) {
          this.renderScheduleContent(doc, artifact, context);
        } else {
          this.renderTechnicalBriefContent(doc, artifact, context);
        }

        // ─── 4. Professional Engineering Seal & Integrity Footer ─────────────
        this.renderEngineeringSeal(doc, artifact, context);

        // ─── 5. Dynamic Page Footers across all buffered pages ───────────────
        const range = doc.bufferedPageRange();
        totalPageCount = Math.max(range.count, 1);
        for (let i = range.start; i < range.start + range.count; i++) {
          doc.switchToPage(i);
          this.renderPageFooter(doc, i + 1, totalPageCount, artifact);
        }

        doc.end();
      } catch (error) {
        reject(error);
      }
    });
  }

  private static renderHeader(
    doc: PDFKit.PDFDocument,
    artifact: ProductionArtifact,
    context?: any
  ): void {
    // Header Banner Accent Line
    doc.rect(45, 35, 505, 4).fill("#2563EB"); // Royal Blue

    doc.moveDown(0.8);
    doc.fillColor("#0F172A").fontSize(18).font("Helvetica-Bold").text("EVENTOLOGY PRODUCTION SYSTEMS", 45, 48);
    doc.fillColor("#64748B").fontSize(9).font("Helvetica").text("Autonomous Event Architecture & Engineering Verification", 45, 70);

    const versionTag = `REV ${artifact.version ?? 1}.0`;
    const statusText = (artifact.status ?? "draft").toUpperCase();
    const statusColor = artifact.status === "verified" ? "#059669" : artifact.status === "requires_review" ? "#D97706" : "#64748B";

    doc.fillColor(statusColor).fontSize(10).font("Helvetica-Bold").text(`[ ${statusText} ]  ${versionTag}`, 420, 52, { align: "right", width: 130 });
    doc.fillColor("#94A3B8").fontSize(8).font("Helvetica").text(`ID: ${artifact.artifactId}`, 420, 68, { align: "right", width: 130 });

    doc.strokeColor("#E2E8F0").lineWidth(1).moveTo(45, 86).lineTo(550, 86).stroke();
    doc.y = 96;
  }

  private static renderMetadataBox(
    doc: PDFKit.PDFDocument,
    artifact: ProductionArtifact,
    context?: PdfGenerationContext
  ): void {
    const boxY = doc.y;
    doc.rect(45, boxY, 505, 60).fillAndStroke("#F8FAFC", "#CBD5E1");

    doc.fillColor("#1E293B").fontSize(12).font("Helvetica-Bold").text(artifact.title, 55, boxY + 10, { width: 485 });

    doc.fontSize(8).font("Helvetica").fillColor("#475569");
    const col1X = 55;
    const col2X = 220;
    const col3X = 390;
    const rowY = boxY + 30;

    const eventName = context?.eventName || artifact.metadata?.eventName || "Event Production";
    const venueName = context?.venueName || artifact.metadata?.venueName || "Venue Pending Confirmation";
    const rawGuestCount = context?.guestCount ?? artifact.metadata?.evaluatedGuestCount ?? artifact.metadata?.guestCount;
    const guestLabel =
      typeof rawGuestCount === "number" && Number.isFinite(rawGuestCount) && rawGuestCount > 0
        ? `${rawGuestCount} Registered Guests`
        : "Pending Guest Count";
    const isVerified = (artifact.status === "verified" || artifact.status === "approved") && !artifact.requiresReview;

    doc.text(`Project: ${eventName}`, col1X, rowY, { width: 155 });
    doc.text(`Venue: ${venueName}`, col1X, rowY + 12, { width: 155 });

    doc.text(`Attendance: ${guestLabel}`, col2X, rowY, { width: 160 });
    doc.text(`Deliverable Format: Official PDF`, col2X, rowY + 12, { width: 160 });

    doc.text(`Generated: ${new Date().toISOString().split("T")[0]}`, col3X, rowY, { width: 150 });
    doc.text(isVerified ? "Integrity: Verified SHA-256" : "Status: Pending Verification", col3X, rowY + 12, { width: 150 });

    doc.y = boxY + 72;
  }

  private static parseJsonContent(content?: string): any {
    if (!content || typeof content !== "string") return null;
    const trimmed = content.trim();
    if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return null;
    try {
      return JSON.parse(trimmed);
    } catch {
      return null;
    }
  }

  private static buildDynamicComplianceRows(
    artifact: ProductionArtifact,
    context?: PdfGenerationContext
  ): Array<{ discipline: string; specification: string; standard: string; result: string; status: "pass" | "pending" | "fail" }> {
    const meta = artifact.metadata ?? {};
    const requiresReview =
      Boolean(artifact.requiresReview) ||
      artifact.status === "requires_review" ||
      artifact.status === "draft" ||
      artifact.status === "rejected";

    // 1. Explicit complianceChecks passed via context or metadata
    const explicitChecks: PdfComplianceCheckRow[] | undefined =
      Array.isArray(context?.complianceChecks) && context!.complianceChecks.length > 0
        ? context!.complianceChecks
        : Array.isArray(meta.complianceChecks) && meta.complianceChecks.length > 0
          ? meta.complianceChecks
          : undefined;

    if (explicitChecks) {
      return explicitChecks.map((row) => {
        const resLower = String(row.result || "").toLowerCase();
        const inferredStatus: "pass" | "pending" | "fail" =
          row.status ??
          (resLower.includes("fail") || resLower.includes("reject") || resLower.includes("non_compliant")
            ? "fail"
            : resLower.includes("pending") || resLower.includes("review")
              ? "pending"
              : "pass");
        return {
          discipline: row.discipline || "Engineering Check",
          specification: row.specification || "-",
          standard: row.standard || "-",
          result: row.result || "Pending verification",
          status: inferredStatus,
        };
      });
    }

    // 2. Deterministic findings produced by engineering_verification_agent
    if (Array.isArray(meta.findings) && meta.findings.length > 0) {
      return meta.findings.slice(0, 12).map((f: any) => {
        const fStatus = String(f.status || "").toLowerCase();
        let status: "pass" | "pending" | "fail" = "pending";
        let resultLabel = "Pending verification";
        if (fStatus === "preliminary_screening_complete" || fStatus === "verified" || fStatus === "passed" || fStatus === "compliant") {
          status = requiresReview ? "pending" : "pass";
          resultLabel = requiresReview ? "Preliminary OK (Pending PE Review)" : "VERIFIED";
        } else if (fStatus === "non_compliant" || fStatus === "failed" || fStatus === "rejected") {
          status = "fail";
          resultLabel = "NON-COMPLIANT";
        } else if (fStatus) {
          status = "pending";
          resultLabel = fStatus.toUpperCase().replace(/_/g, " ");
        }
        return {
          discipline: String(f.title || f.checkId || "Engineering Check"),
          specification: String(f.summary || "-").slice(0, 80),
          standard: String(f.clauseReference || f.sourceRuleEdition || "Engineering Standard"),
          result: resultLabel,
          status,
        };
      });
    }

    // 3. Build rows from available telemetry in metadata/context
    const rows: Array<{ discipline: string; specification: string; standard: string; result: string; status: "pass" | "pending" | "fail" }> = [];
    const guestCount = context?.guestCount ?? meta.evaluatedGuestCount ?? meta.guestCount;
    const areaM2 = meta.calculatedSummary?.areaM2 ?? meta.areaM2;

    if (typeof guestCount === "number" && guestCount > 0) {
      const spec = areaM2 ? `${guestCount} Guests / ${areaM2} m2` : `${guestCount} Registered Guests`;
      rows.push({
        discipline: "Occupancy & Spatial Density",
        specification: spec,
        standard: "NBC 2016 Part 4",
        result: requiresReview ? "Pending verification" : "Verified within scope",
        status: requiresReview ? "pending" : "pass",
      });
    }

    if (typeof meta.totalConnectedKw === "number") {
      rows.push({
        discipline: "Electrical Connected Load",
        specification: `${meta.totalConnectedKw} kW Connected`,
        standard: "NEC Article 520 / IS 732",
        result: requiresReview ? "Pending verification" : "Verified within supply capacity",
        status: requiresReview ? "pending" : "pass",
      });
    }

    if (Array.isArray(meta.screeningFlags) && meta.screeningFlags.length > 0) {
      for (const flag of meta.screeningFlags.slice(0, 5)) {
        rows.push({
          discipline: "Safety Screening Flag",
          specification: String(flag).slice(0, 80),
          standard: "Life-Safety Gate",
          result: "REQUIRES REVIEW",
          status: "fail",
        });
      }
    }

    if (rows.length === 0) {
      const statusResult =
        artifact.status === "rejected"
          ? "REJECTED — Review Required"
          : requiresReview
            ? "Pending verification"
            : "Verified per attached scope";
      rows.push({
        discipline: "Engineering & Safety Verification",
        specification: context?.venueName || meta.venueName || "Event Technical Scope",
        standard: "NBC 2016 / ANSI E1.21 / NEC 520",
        result: statusResult,
        status: artifact.status === "rejected" ? "fail" : requiresReview ? "pending" : "pass",
      });
    }

    return rows;
  }

  private static renderTechnicalBriefContent(
    doc: PDFKit.PDFDocument,
    artifact: ProductionArtifact,
    context?: PdfGenerationContext
  ): void {
    doc.moveDown(0.5);
    doc.fillColor("#0F172A").fontSize(12).font("Helvetica-Bold").text("1. Executive Technical Summary");
    doc.moveDown(0.3);
    doc.fillColor("#334155").fontSize(9).font("Helvetica").text(
      artifact.summary || "Technical specification summary pending engineering review.",
      { lineGap: 3 }
    );

    doc.moveDown(0.8);
    doc.fillColor("#0F172A").fontSize(12).font("Helvetica-Bold").text("2. Engineering Compliance & Safety Verification Matrix");
    doc.moveDown(0.4);

    const startX = 45;
    let tableY = doc.y;
    const colW = [130, 120, 125, 130];

    // Table Header
    doc.rect(startX, tableY, 505, 20).fill("#F1F5F9");
    doc.fillColor("#0F172A").fontSize(8).font("Helvetica-Bold");
    doc.text("Discipline / Parameter", startX + 5, tableY + 6);
    doc.text("Specification / Demand", startX + colW[0] + 5, tableY + 6);
    doc.text("Regulatory Standard", startX + colW[0] + colW[1] + 5, tableY + 6);
    doc.text("Verification Result", startX + colW[0] + colW[1] + colW[2] + 5, tableY + 6);

    tableY += 20;

    const complianceRows = this.buildDynamicComplianceRows(artifact, context);

    doc.font("Helvetica").fontSize(8);
    for (const row of complianceRows) {
      if (tableY > 700) {
        doc.addPage();
        tableY = 50;
      }
      const rowHeight = 20;
      doc.rect(startX, tableY, 505, rowHeight).strokeColor("#E2E8F0").stroke();
      doc.fillColor("#1E293B").text(row.discipline, startX + 5, tableY + 5, { width: colW[0] - 10, height: rowHeight - 6 });
      doc.fillColor("#475569").text(row.specification, startX + colW[0] + 5, tableY + 5, { width: colW[1] - 10, height: rowHeight - 6 });
      doc.fillColor("#64748B").text(row.standard, startX + colW[0] + colW[1] + 5, tableY + 5, { width: colW[2] - 10, height: rowHeight - 6 });
      const resultColor = row.status === "pass" ? "#059669" : row.status === "fail" ? "#DC2626" : "#D97706";
      doc.fillColor(resultColor).font("Helvetica-Bold").text(row.result, startX + colW[0] + colW[1] + colW[2] + 5, tableY + 5, { width: colW[3] - 10, height: rowHeight - 6 });
      doc.font("Helvetica");
      tableY += rowHeight;
    }

    doc.y = tableY + 12;

    // Clean Markdown Transcript excerpt
    if (artifact.content) {
      doc.fillColor("#0F172A").fontSize(11).font("Helvetica-Bold").text("3. Detailed Engineering Scope & Findings");
      doc.moveDown(0.3);
      const cleanContent = artifact.content
        .replace(/#+\s+/g, "")
        .replace(/\*\*/g, "")
        .slice(0, 750);
      doc.fillColor("#334155").fontSize(8.5).font("Helvetica").text(cleanContent, { lineGap: 2.5, width: 505 });
    }
  }

  private static normalizeBomItems(
    artifact: ProductionArtifact,
    context?: PdfGenerationContext
  ): Array<{ dept: string; desc: string; qty: number; unitCost: number; totalCost: number; specs: string }> {
    let rawList: any[] = [];
    if (Array.isArray(context?.bomItems) && context!.bomItems.length > 0) {
      rawList = context!.bomItems;
    } else if (Array.isArray(artifact.metadata?.lineItems) && artifact.metadata!.lineItems.length > 0) {
      rawList = artifact.metadata!.lineItems;
    } else {
      const parsed = this.parseJsonContent(artifact.content);
      if (Array.isArray(parsed)) {
        rawList = parsed;
      } else if (parsed && Array.isArray(parsed.lineItems)) {
        rawList = parsed.lineItems;
      } else if (parsed && Array.isArray(parsed.items)) {
        rawList = parsed.items;
      }
    }

    return rawList
      .filter((item) => item && typeof item === "object")
      .map((item) => {
        const dept = String(item.category || item.dept || item.department || "General");
        const desc = String(item.item || item.description || item.name || "Equipment / Service");
        const qtyRaw = Number(item.qty ?? item.quantity ?? item.covers ?? 1);
        const qty = Number.isFinite(qtyRaw) && qtyRaw > 0 ? qtyRaw : 1;
        const explicitTotal = Number(item.cost ?? item.estimatedCost ?? item.totalCost ?? NaN);
        const explicitUnit = Number(item.unitCost ?? NaN);

        let totalCost = 0;
        let unitCost = 0;
        if (Number.isFinite(explicitTotal)) {
          totalCost = explicitTotal;
          unitCost = Number.isFinite(explicitUnit) ? explicitUnit : Math.round(totalCost / qty);
        } else if (Number.isFinite(explicitUnit)) {
          unitCost = explicitUnit;
          totalCost = Math.round(unitCost * qty);
        }

        const specs = String(
          item.specs ||
            item.technicalSpecs ||
            item.unit ||
            (item.electricalSpec ? "Electrical spec" : item.riggingSpec ? "Rigging spec" : "-")
        );

        return { dept, desc, qty, unitCost, totalCost, specs };
      });
  }

  private static renderBOMContent(
    doc: PDFKit.PDFDocument,
    artifact: ProductionArtifact,
    context?: PdfGenerationContext
  ): void {
    doc.moveDown(0.5);
    doc.fillColor("#0F172A").fontSize(12).font("Helvetica-Bold").text("1. Equipment Bill of Materials & Technical Specifications");
    doc.moveDown(0.4);

    const startX = 45;
    let tableY = doc.y;
    const colW = [70, 165, 45, 65, 75, 85];

    // Header
    doc.rect(startX, tableY, 505, 20).fill("#F1F5F9");
    doc.fillColor("#0F172A").fontSize(8).font("Helvetica-Bold");
    doc.text("Discipline", startX + 5, tableY + 6);
    doc.text("Item Description", startX + colW[0] + 5, tableY + 6);
    doc.text("Qty", startX + colW[0] + colW[1] + 5, tableY + 6);
    doc.text("Unit Cost", startX + colW[0] + colW[1] + colW[2] + 5, tableY + 6);
    doc.text("Total (INR)", startX + colW[0] + colW[1] + colW[2] + colW[3] + 5, tableY + 6);
    doc.text("Technical Specs", startX + colW[0] + colW[1] + colW[2] + colW[3] + colW[4] + 5, tableY + 6);

    tableY += 20;

    const bomItems = this.normalizeBomItems(artifact, context);
    const formatInr = (val: number) => `INR ${Math.round(val).toLocaleString("en-IN")}`;

    if (bomItems.length === 0) {
      doc.rect(startX, tableY, 505, 22).strokeColor("#E2E8F0").stroke();
      doc.fillColor("#64748B").fontSize(8).font("Helvetica").text(
        "No items scheduled — pending equipment Bill of Materials specification.",
        startX + 8,
        tableY + 7,
        { width: 490 }
      );
      tableY += 22;
    } else {
      doc.font("Helvetica").fontSize(7.5);
      for (const item of bomItems) {
        if (tableY > 700) {
          doc.addPage();
          tableY = 50;
        }
        doc.rect(startX, tableY, 505, 17).strokeColor("#E2E8F0").stroke();
        doc.fillColor("#1E293B").text(item.dept, startX + 5, tableY + 5, { width: colW[0] - 8 });
        doc.fillColor("#334155").text(item.desc, startX + colW[0] + 5, tableY + 5, { width: colW[1] - 8 });
        doc.fillColor("#0F172A").text(String(item.qty), startX + colW[0] + colW[1] + 5, tableY + 5, { width: colW[2] - 8 });
        doc.fillColor("#64748B").text(formatInr(item.unitCost), startX + colW[0] + colW[1] + colW[2] + 5, tableY + 5, { width: colW[3] - 8 });
        doc.fillColor("#0F172A").font("Helvetica-Bold").text(formatInr(item.totalCost), startX + colW[0] + colW[1] + colW[2] + colW[3] + 5, tableY + 5, { width: colW[4] - 8 });
        doc.font("Helvetica").fillColor("#64748B").text(item.specs, startX + colW[0] + colW[1] + colW[2] + colW[3] + colW[4] + 5, tableY + 5, { width: colW[5] - 8 });
        tableY += 17;
      }
    }

    const computedTotal = bomItems.reduce((sum, i) => sum + i.totalCost, 0);
    const metaTotal = Number(artifact.metadata?.totalEstimatedCost ?? artifact.metadata?.totalCost ?? 0);
    const finalTotal = bomItems.length > 0 ? computedTotal : (Number.isFinite(metaTotal) ? metaTotal : 0);

    // Totals Box
    doc.rect(startX, tableY, 505, 22).fill("#F8FAFC");
    doc.fillColor("#0F172A").fontSize(9).font("Helvetica-Bold");
    doc.text("TOTAL ESTIMATED PRODUCTION EXPENDITURE:", startX + 10, tableY + 7);
    doc.text(formatInr(finalTotal), startX + 370, tableY + 7, { width: 125, align: "right" });

    doc.y = tableY + 32;
  }

  private static extractScheduleData(
    artifact: ProductionArtifact,
    context?: PdfGenerationContext
  ): {
    cpmTasks: Array<{ id: string; desc: string; dept: string; dur: string; ef: string; crit: string }>;
    cues: Array<{ cue: string; time: string; act: string; title: string; av: string; op: string }>;
  } {
    const meta = artifact.metadata ?? {};
    const parsed = this.parseJsonContent(artifact.content);

    let rawCpm: any[] = [];
    let rawCues: any[] = [];

    if (Array.isArray(context?.cpmTasks)) rawCpm = context!.cpmTasks;
    else if (Array.isArray(meta.cpmTasks)) rawCpm = meta.cpmTasks;
    else if (parsed && Array.isArray(parsed.cpmTasks)) rawCpm = parsed.cpmTasks;
    else if (parsed && Array.isArray(parsed.tasks)) rawCpm = parsed.tasks;

    if (Array.isArray(context?.cues)) rawCues = context!.cues;
    else if (Array.isArray(meta.cues)) rawCues = meta.cues;
    else if (parsed && Array.isArray(parsed.cues)) rawCues = parsed.cues;
    else if (parsed && Array.isArray(parsed.timeline)) rawCues = parsed.timeline;

    if (Array.isArray(parsed) && rawCpm.length === 0 && rawCues.length === 0) {
      for (const entry of parsed) {
        if (!entry || typeof entry !== "object") continue;
        if ("taskId" in entry || "earlyFinishMinutes" in entry || "durationMinutes" in entry || "isCritical" in entry) {
          rawCpm.push(entry);
        } else {
          rawCues.push(entry);
        }
      }
    }

    const cpmTasks = rawCpm
      .filter((t) => t && typeof t === "object")
      .map((t, idx) => {
        const id = String(t.taskId || t.id || `TASK-${idx + 1}`);
        const desc = String(t.description || t.name || t.title || "-");
        const dept = String(t.department || t.dept || t.category || "ops");
        const durVal = t.durationMinutes ?? t.duration;
        const dur = typeof durVal === "number" ? `${durVal} min` : String(durVal ?? "-");
        const efVal = t.earlyFinishMinutes ?? t.earlyFinish;
        const ef = typeof efVal === "number" ? `T+${efVal}m` : String(efVal ?? "-");
        const crit =
          t.isCritical === true || t.critical === true || String(t.critical).toUpperCase() === "YES"
            ? "YES"
            : t.totalFloatMinutes !== undefined
              ? `No (TF=${t.totalFloatMinutes}m)`
              : String(t.critical ?? "No");
        return { id, desc, dept, dur, ef, crit };
      });

    const cues = rawCues
      .filter((c) => c && typeof c === "object")
      .map((c, idx) => ({
        cue: String(c.cueNumber || c.cue || String(idx + 1).padStart(2, "0")),
        time: String(c.time || c.scheduledTime || c.startTime || "-"),
        act: String(c.act || c.category || c.phase || "show"),
        title: String(c.title || c.milestone || c.description || "-"),
        av: String(c.av || c.audioCue || c.lightingCue || c.notes || "-"),
        op: String(c.op || c.operator || c.owner || "Production"),
      }));

    return { cpmTasks, cues };
  }

  private static renderScheduleContent(
    doc: PDFKit.PDFDocument,
    artifact: ProductionArtifact,
    context?: PdfGenerationContext
  ): void {
    const { cpmTasks, cues } = this.extractScheduleData(artifact, context);

    doc.moveDown(0.5);
    doc.fillColor("#0F172A").fontSize(12).font("Helvetica-Bold").text("1. Critical Path Method (CPM) Load-In Timeline");
    doc.moveDown(0.3);

    const startX = 45;
    let tableY = doc.y;
    const colW = [85, 190, 55, 60, 60, 55];

    doc.rect(startX, tableY, 505, 18).fill("#F1F5F9");
    doc.fillColor("#0F172A").fontSize(8).font("Helvetica-Bold");
    doc.text("Task ID", startX + 5, tableY + 5);
    doc.text("Description", startX + colW[0] + 5, tableY + 5);
    doc.text("Dept", startX + colW[0] + colW[1] + 5, tableY + 5);
    doc.text("Duration", startX + colW[0] + colW[1] + colW[2] + 5, tableY + 5);
    doc.text("Early Finish", startX + colW[0] + colW[1] + colW[2] + colW[3] + 5, tableY + 5);
    doc.text("Critical?", startX + colW[0] + colW[1] + colW[2] + colW[3] + colW[4] + 5, tableY + 5);

    tableY += 18;

    if (cpmTasks.length === 0) {
      doc.rect(startX, tableY, 505, 20).strokeColor("#E2E8F0").stroke();
      doc.fillColor("#64748B").fontSize(8).font("Helvetica").text(
        "No CPM tasks scheduled — pending logistics synchronization.",
        startX + 8,
        tableY + 6,
        { width: 490 }
      );
      tableY += 20;
    } else {
      doc.font("Helvetica").fontSize(7.5);
      for (const task of cpmTasks) {
        if (tableY > 700) {
          doc.addPage();
          tableY = 50;
        }
        doc.rect(startX, tableY, 505, 16).strokeColor("#E2E8F0").stroke();
        doc.fillColor("#0F172A").text(task.id, startX + 5, tableY + 4, { width: colW[0] - 8 });
        doc.fillColor("#334155").text(task.desc, startX + colW[0] + 5, tableY + 4, { width: colW[1] - 8 });
        doc.fillColor("#64748B").text(task.dept, startX + colW[0] + colW[1] + 5, tableY + 4, { width: colW[2] - 8 });
        doc.fillColor("#0F172A").text(task.dur, startX + colW[0] + colW[1] + colW[2] + 5, tableY + 4, { width: colW[3] - 8 });
        doc.fillColor("#0F172A").text(task.ef, startX + colW[0] + colW[1] + colW[2] + colW[3] + 5, tableY + 4, { width: colW[4] - 8 });
        const isCrit = task.crit.includes("YES") || task.crit.includes("CRITICAL");
        doc.fillColor(isCrit ? "#DC2626" : "#64748B").font(isCrit ? "Helvetica-Bold" : "Helvetica");
        doc.text(task.crit, startX + colW[0] + colW[1] + colW[2] + colW[3] + colW[4] + 5, tableY + 4, { width: colW[5] - 8 });
        doc.font("Helvetica");
        tableY += 16;
      }
    }

    doc.y = tableY + 12;

    doc.fillColor("#0F172A").fontSize(11).font("Helvetica-Bold").text("2. Master Stage Run-of-Show (ROS) Production Cues");
    doc.moveDown(0.3);

    let rosY = doc.y;
    const rosColW = [45, 70, 65, 145, 95, 85];
    doc.rect(startX, rosY, 505, 18).fill("#F1F5F9");
    doc.fillColor("#0F172A").fontSize(8).font("Helvetica-Bold");
    doc.text("Cue #", startX + 5, rosY + 5);
    doc.text("Time", startX + rosColW[0] + 5, rosY + 5);
    doc.text("Act", startX + rosColW[0] + rosColW[1] + 5, rosY + 5);
    doc.text("Title & Action", startX + rosColW[0] + rosColW[1] + rosColW[2] + 5, rosY + 5);
    doc.text("Audio / Lighting Cues", startX + rosColW[0] + rosColW[1] + rosColW[2] + rosColW[3] + 5, rosY + 5);
    doc.text("Operator", startX + rosColW[0] + rosColW[1] + rosColW[2] + rosColW[3] + rosColW[4] + 5, rosY + 5);

    rosY += 18;

    if (cues.length === 0) {
      doc.rect(startX, rosY, 505, 20).strokeColor("#E2E8F0").stroke();
      doc.fillColor("#64748B").fontSize(8).font("Helvetica").text(
        "No stage cues scheduled.",
        startX + 8,
        rosY + 6,
        { width: 490 }
      );
      rosY += 20;
    } else {
      doc.font("Helvetica").fontSize(7);
      for (const row of cues) {
        if (rosY > 700) {
          doc.addPage();
          rosY = 50;
        }
        doc.rect(startX, rosY, 505, 16).strokeColor("#E2E8F0").stroke();
        doc.fillColor("#0F172A").font("Helvetica-Bold").text(row.cue, startX + 5, rosY + 4, { width: rosColW[0] - 6 });
        doc.font("Helvetica").fillColor("#2563EB").text(row.time, startX + rosColW[0] + 5, rosY + 4, { width: rosColW[1] - 6 });
        doc.fillColor("#64748B").text(row.act, startX + rosColW[0] + rosColW[1] + 5, rosY + 4, { width: rosColW[2] - 6 });
        doc.fillColor("#1E293B").text(row.title, startX + rosColW[0] + rosColW[1] + rosColW[2] + 5, rosY + 4, { width: rosColW[3] - 6 });
        doc.fillColor("#475569").text(row.av, startX + rosColW[0] + rosColW[1] + rosColW[2] + rosColW[3] + 5, rosY + 4, { width: rosColW[4] - 6 });
        doc.fillColor("#059669").text(row.op, startX + rosColW[0] + rosColW[1] + rosColW[2] + rosColW[3] + rosColW[4] + 5, rosY + 4, { width: rosColW[5] - 6 });
        rosY += 16;
      }
    }
    doc.y = rosY + 10;
  }

  private static renderEngineeringSeal(
    doc: PDFKit.PDFDocument,
    artifact: ProductionArtifact,
    context?: PdfGenerationContext
  ): void {
    let sealY = doc.y + 10;
    if (sealY > 710) {
      doc.addPage();
      sealY = 60;
    } else if (sealY < 660) {
      sealY = 680;
    }

    const isVerified = (artifact.status === "verified" || artifact.status === "approved") && !artifact.requiresReview;
    const isRejected = artifact.status === "rejected";

    const fillBg = isVerified ? "#F0FDF4" : isRejected ? "#FEF2F2" : "#FFFBEB";
    const strokeClr = isVerified ? "#86EFAC" : isRejected ? "#FCA5A5" : "#FCD34D";
    const titleClr = isVerified ? "#166534" : isRejected ? "#991B1B" : "#92400E";
    const bodyClr = isVerified ? "#15803D" : isRejected ? "#B91C1C" : "#B45309";
    const badgeClr = isVerified ? "#059669" : isRejected ? "#DC2626" : "#D97706";

    doc.rect(45, sealY, 505, 60).fillAndStroke(fillBg, strokeClr);

    doc.fillColor(titleClr).fontSize(10).font("Helvetica-Bold").text(
      isVerified
        ? "PROFESSIONAL ENGINEERING VERIFICATION & AUDIT STAMP"
        : "PRELIMINARY ENGINEERING REVIEW STATUS",
      55,
      sealY + 8
    );

    doc.fillColor(bodyClr).fontSize(8).font("Helvetica");
    const reviewerName =
      context?.peReviewerName ||
      artifact.metadata?.peReviewerName ||
      artifact.metadata?.verifiedBy ||
      artifact.metadata?.approvedBy ||
      "Pending Assignment";
    const licenseNo =
      context?.peLicenseNumber ||
      artifact.metadata?.peLicenseNumber ||
      (isVerified ? "Verified Digital Record" : "Pending PE Sign-Off");
    const signedAt =
      context?.peSignedAt ||
      artifact.metadata?.peSignedAt ||
      artifact.metadata?.lastDecidedAt ||
      (isVerified ? artifact.updatedAt : "Pending verification");

    doc.text(`Engineering Reviewer: ${reviewerName}`, 55, sealY + 24);
    doc.text(`License / Authority Reference: ${licenseNo}`, 55, sealY + 36);
    doc.text(`Sign-Off Timestamp: ${signedAt}`, 55, sealY + 48);

    const badgeText = isVerified
      ? "VALIDATED & SEALED"
      : isRejected
        ? "REJECTED — REVIEW REQUIRED"
        : "PENDING VERIFICATION";

    doc.fillColor(badgeClr).fontSize(9).font("Helvetica-Bold").text(badgeText, 370, sealY + 22, { align: "right", width: 170 });
    doc.fillColor(titleClr).fontSize(7.5).font("Helvetica").text(
      isVerified ? "Autonomous Life-Safety & Physics Gate" : "Not Certified for Construction or Occupancy",
      370,
      sealY + 36,
      { align: "right", width: 170 }
    );
  }

  private static renderPageFooter(
    doc: PDFKit.PDFDocument,
    currentPage: number,
    totalPages: number,
    artifact: ProductionArtifact
  ): void {
    const footerY = 800;
    doc.strokeColor("#CBD5E1").lineWidth(0.5).moveTo(45, footerY).lineTo(550, footerY).stroke();

    doc.fillColor("#94A3B8").fontSize(7.5).font("Helvetica");
    doc.text("Eventology Systems • Official Production Document • Subject to Local Fire & NBC Codes", 45, footerY + 5);
    doc.text(`Page ${currentPage} of ${totalPages}`, 450, footerY + 5, { align: "right", width: 100 });
  }
}
