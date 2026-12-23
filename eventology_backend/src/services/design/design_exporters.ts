/**
 * Deterministic export formats for the 2D Space Plan document:
 * PNG image (rasterised from the exact 2D SVG), vector PDF plan pack and DXF CAD.
 *
 * No AI rendering is involved: all outputs derive from the saved design geometry.
 */

import PDFDocument from "pdfkit";
import sharp from "sharp";
import { DesignPlan } from "./design_types";
import { renderDesignSvg2d } from "./design_renderer";

const LAYER_PDF: Record<string, { fill: string; stroke: string; label: string }> = {
  stage: { fill: "#D9CCF5", stroke: "#5E35B1", label: "Stage" },
  seating: { fill: "#FFE0B2", stroke: "#E65100", label: "Seating" },
  foh: { fill: "#B2EBF2", stroke: "#00838F", label: "FOH" },
  circulation: { fill: "#E3F2FD", stroke: "#1565C0", label: "Circulation" },
  decor: { fill: "#F8BBD0", stroke: "#AD1457", label: "Decor" },
  catering: { fill: "#FFF9C4", stroke: "#F9A825", label: "Catering" },
  equipment: { fill: "#C8E6C9", stroke: "#2E7D32", label: "Equipment" },
  power: { fill: "#FFCDD2", stroke: "#C62828", label: "Power" },
  rigging: { fill: "#D7CCC8", stroke: "#4E342E", label: "Rigging" },
  annotation: { fill: "#ECEFF1", stroke: "#546E7A", label: "Annotation" },
};

function pdfSafe(value: unknown): string {
  return String(value ?? "")
    .replace(/₹/g, "INR ")
    .replace(/×/g, "x")
    .replace(/—/g, "-")
    .replace(/–/g, "-")
    .replace(/·/g, "|")
    .replace(/²/g, "2")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");
}

function inr(paise: number): string {
  return `INR ${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

/** Rasterised PNG of the exact 2D floorplan SVG. */
export async function renderDesignPng(plan: DesignPlan): Promise<Buffer> {
  const svg = renderDesignSvg2d(plan);
  return sharp(Buffer.from(svg), { density: 144 })
    .resize({ width: 2200, withoutEnlargement: false })
    .png()
    .toBuffer();
}

/** Vector PDF with a floorplan page and an item/check schedule page. */
export function renderDesignPdf(plan: DesignPlan): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      layout: "landscape",
      margin: 30,
      info: {
        Title: pdfSafe(plan.eventTitle || `${plan.eventTypeLabel} Preliminary Space Plan`),
        Author: "Eventology",
        Subject: "Preliminary 2D space plan (not certified)",
      },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    try {
      drawPdfPlanPage(doc, plan);
      doc.addPage();
      drawPdfSchedulePage(doc, plan);
      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

function drawPdfPlanPage(doc: any, plan: DesignPlan): void {
  const pageW = doc.page.width;
  const pageH = doc.page.height;
  const margin = 30;
  const title = pdfSafe(plan.eventTitle || `${plan.eventTypeLabel} - Preliminary Space Plan`);
  const room = plan.room;

  doc.fillColor("#111827").font("Helvetica-Bold").fontSize(17).text(title, margin, margin, { width: pageW - margin * 2 });
  const ceiling = room.openSky ? "Open ground / no ceiling limit" : `Ceiling ${room.ceilingHeightM}m (preliminary)`;
  doc
    .font("Helvetica")
    .fontSize(8.5)
    .fillColor("#4B5563")
    .text(
      pdfSafe(
        `${plan.eventTypeLabel} | ${plan.layoutMode} | ${plan.guestCount} guests | Seated ${plan.seatedCapacity}/${plan.guestCount} | Room ${room.widthM}m x ${room.lengthM}m (${room.areaM2} m2) | ${ceiling} | Version ${plan.version} / Revision ${plan.revision}`
      ),
      margin,
      margin + 23,
      { width: pageW - margin * 2 }
    );

  // Plan viewport on left
  const viewX = margin;
  const viewY = 76;
  const viewW = pageW * 0.62;
  const viewH = pageH - viewY - 58;
  const pad = 20;
  const scale = Math.min((viewW - pad * 2) / Math.max(room.widthM, 1), (viewH - pad * 2) / Math.max(room.lengthM, 1));
  const ox = viewX + pad + ((viewW - pad * 2) - room.widthM * scale) / 2;
  const oy = viewY + pad + ((viewH - pad * 2) - room.lengthM * scale) / 2;
  const X = (m: number) => ox + m * scale;
  const Y = (m: number) => oy + m * scale;

  // Panel border
  doc.save();
  doc.lineWidth(0.7).strokeColor("#D1D5DB").rect(viewX, viewY, viewW, viewH).stroke();
  doc.fillColor("#FFFFFF").rect(X(0), Y(0), room.widthM * scale, room.lengthM * scale).fillAndStroke("#FFFFFF", "#111827");
  doc.lineWidth(0.8).strokeColor("#111827").rect(X(0), Y(0), room.widthM * scale, room.lengthM * scale).stroke();

  // Aisles
  for (const aisle of plan.aisles) {
    doc.save();
    doc.fillOpacity(0.5).fillColor("#DBEAFE").rect(X(aisle.x), Y(aisle.y), aisle.width * scale, aisle.depth * scale).fill();
    doc.restore();
    doc.save();
    doc.lineWidth(0.5).strokeColor("#60A5FA").dash(3, { space: 2 }).rect(X(aisle.x), Y(aisle.y), aisle.width * scale, aisle.depth * scale).stroke();
    doc.undash().restore();
  }

  // Exit clearance zones and doors
  for (const ex of plan.exits) {
    const cz = ex.clearanceZone;
    doc.save();
    doc.fillOpacity(0.35).fillColor("#FECACA").rect(X(cz.x), Y(cz.y), cz.width * scale, cz.depth * scale).fill();
    doc.restore();
    doc.save();
    doc.lineWidth(0.6).strokeColor("#DC2626").dash(2, { space: 2 }).rect(X(cz.x), Y(cz.y), cz.width * scale, cz.depth * scale).stroke();
    doc.undash().restore();

    let a: [number, number], b: [number, number];
    if (ex.wall === "north" || ex.wall === "south") {
      const y = ex.wall === "north" ? 0 : room.lengthM;
      const half = Math.min(ex.widthM, room.widthM) / 2;
      const s = Math.max(0, Math.min(room.widthM, ex.positionM - half));
      const e = Math.max(0, Math.min(room.widthM, ex.positionM + half));
      a = [X(s), Y(y)];
      b = [X(e), Y(y)];
    } else {
      const x = ex.wall === "west" ? 0 : room.widthM;
      const half = Math.min(ex.widthM, room.lengthM) / 2;
      const s = Math.max(0, Math.min(room.lengthM, ex.positionM - half));
      const e = Math.max(0, Math.min(room.lengthM, ex.positionM + half));
      a = [X(x), Y(s)];
      b = [X(x), Y(e)];
    }
    doc.save();
    doc.lineWidth(2.2).strokeColor("#16A34A").moveTo(a[0], a[1]).lineTo(b[0], b[1]).stroke();
    doc.restore();
    doc.font("Helvetica-Bold").fontSize(6).fillColor("#166534").text(pdfSafe(`EXIT ${ex.label} ${ex.widthM}m`), a[0], Math.min(a[1], b[1]) + 3, { width: 120 });
  }

  // Objects
  for (const obj of plan.objects) {
    const c = LAYER_PDF[obj.layer] ?? LAYER_PDF.equipment;
    const left = X(obj.x - obj.width / 2);
    const top = Y(obj.y - obj.depth / 2);
    const w = obj.width * scale;
    const d = obj.depth * scale;
    doc.save();
    doc.fillColor(c.fill).strokeColor(c.stroke).lineWidth(0.8);
    if (obj.shape === "circle") {
      doc.ellipse(left + w / 2, top + d / 2, w / 2, d / 2).fillAndStroke(c.fill, c.stroke);
    } else {
      doc.roundedRect(left, top, w, d, 2).fillAndStroke(c.fill, c.stroke);
    }
    doc.restore();

    if ((obj.type === "stage" || obj.type === "foh_desk") && w > 28) {
      doc
        .font("Helvetica-Bold")
        .fontSize(obj.type === "stage" ? 7 : 5.5)
        .fillColor("#111827")
        .text(obj.type === "stage" ? "MAIN STAGE" : pdfSafe(obj.label).slice(0, 18), left + 2, top + d / 2 - 4, {
          width: w - 4,
          align: "center",
          lineBreak: false,
        });
    } else if (w > 20 && d > 10 && obj.type !== "chair_row") {
      const m = /^table-(\d+)$/.exec(obj.id);
      const text = m ? `T${Number(m[1])}${obj.metadata?.seats ? ` (${obj.metadata.seats})` : ""}` : pdfSafe(obj.label).slice(0, 16);
      doc.font("Helvetica").fontSize(5).fillColor("#1F2937").text(text, left + 1, top + d / 2 - 3, {
        width: w - 2,
        align: "center",
        lineBreak: false,
      });
    }
  }

  // Dimensions
  doc.save();
  doc.lineWidth(0.6).strokeColor("#374151");
  doc.moveTo(X(0), Y(room.lengthM) + 13).lineTo(X(room.widthM), Y(room.lengthM) + 13).stroke();
  doc.moveTo(X(0), Y(room.lengthM) + 9).lineTo(X(0), Y(room.lengthM) + 17).stroke();
  doc.moveTo(X(room.widthM), Y(room.lengthM) + 9).lineTo(X(room.widthM), Y(room.lengthM) + 17).stroke();
  doc.restore();
  doc.font("Helvetica").fontSize(7).fillColor("#374151").text(`${room.widthM}m x ${room.lengthM}m`, X(0), Y(room.lengthM) + 16, {
    width: room.widthM * scale,
    align: "center",
  });

  // Sidebar
  const sx = viewX + viewW + 14;
  const sw = pageW - sx - margin;
  let sy = viewY;
  doc.font("Helvetica-Bold").fontSize(9).fillColor("#111827").text("PLAN SUMMARY", sx, sy);
  sy += 14;
  doc.font("Helvetica").fontSize(7.5).fillColor("#374151");
  const summary = [
    `Event: ${plan.eventTypeLabel}`,
    `Layout: ${plan.layoutMode}`,
    `Requested guests: ${plan.guestCount}`,
    `Seated capacity: ${plan.seatedCapacity}/${plan.guestCount}`,
    `Objects: ${plan.objects.length} | Exits: ${plan.exits.length}`,
    `Checks: ${plan.validation.passed ? "PASSED (preliminary)" : `${plan.validation.errorCount} error(s), ${plan.validation.warningCount} warning(s)`}`,
    `Review required: ${plan.requiresReview ? "YES" : "No"}`,
    `Source: ${plan.venueName ?? "Custom / unassigned space"}`,
  ];
  for (const line of summary) {
    doc.text(pdfSafe(line), sx, sy, { width: sw });
    sy = doc.y + 1;
  }

  sy += 6;
  doc.font("Helvetica-Bold").fontSize(8).fillColor("#111827").text("CHECKS", sx, sy);
  sy = doc.y + 3;
  doc.font("Helvetica").fontSize(7).fillColor("#374151");
  const issues = plan.validation.issues.slice(0, 6);
  if (issues.length === 0) {
    doc.text("No geometry conflicts detected in the saved version.", sx, sy, { width: sw });
    sy = doc.y + 2;
  } else {
    for (const issue of issues) {
      doc.fillColor(issue.severity === "error" ? "#B91C1C" : "#92400E");
      doc.text(pdfSafe(`${issue.severity.toUpperCase()}: ${issue.message}`), sx, sy, { width: sw });
      sy = doc.y + 1;
      if (sy > viewY + viewH - 40) break;
    }
  }

  sy += 5;
  const priced = plan.bom.reduce((sum, b) => sum + (b.lineTotalPaise ?? 0), 0);
  const unpriced = plan.bom.filter((b) => b.unitPricePaise === null).length;
  doc.font("Helvetica-Bold").fontSize(8).fillColor("#111827").text("BOM SNAPSHOT", sx, sy);
  doc.font("Helvetica").fontSize(7).fillColor("#374151");
  doc.text(pdfSafe(`Priced total: ${inr(priced)}${unpriced ? ` (${unpriced} unpriced line(s))` : ""}`), sx, doc.y + 2, { width: sw });

  // Footer disclaimer
  doc
    .font("Helvetica")
    .fontSize(6.8)
    .fillColor("#7C2D12")
    .text(pdfSafe(`PRELIMINARY - ${plan.disclaimer}`), margin, pageH - 44, { width: pageW - margin * 2, align: "left" });
}

function drawPdfSchedulePage(doc: any, plan: DesignPlan): void {
  const margin = 30;
  const pageW = doc.page.width;
  const pageH = doc.page.height;
  doc.fillColor("#111827").font("Helvetica-Bold").fontSize(15).text("BOM, Assumptions & Check Register", margin, margin, { width: pageW - margin * 2 });
  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor("#4B5563")
    .text(pdfSafe(`${plan.eventTitle || plan.eventTypeLabel} | Version ${plan.version} / Revision ${plan.revision} | ${plan.room.widthM}m x ${plan.room.lengthM}m`), margin, margin + 21);

  let y = margin + 40;
  doc.font("Helvetica-Bold").fontSize(10).fillColor("#111827").text("Bill of Materials (linked to placed layout)", margin, y);
  y += 16;
  doc.font("Helvetica-Bold").fontSize(7.5);
  doc.text("Qty", margin, y, { width: 35 });
  doc.text("Item", margin + 38, y, { width: 300 });
  doc.text("Pricing", margin + 345, y, { width: 150 });
  doc.text("Line total", margin + 500, y, { width: 120 });
  y += 12;
  doc.font("Helvetica").fontSize(7.5);
  for (const line of plan.bom.slice(0, 30)) {
    if (y > pageH - 150) break;
    const price =
      line.unitPricePaise === null
        ? line.equipmentId
          ? "catalog price missing"
          : "preliminary / not priced"
        : `${inr(line.unitPricePaise)} each`;
    doc.fillColor("#111827").text(`${line.quantity} ${line.unit}`, margin, y, { width: 35, lineBreak: false });
    doc.text(pdfSafe(`${line.label} [${line.itemType}]`), margin + 38, y, { width: 300, lineBreak: false });
    doc.fillColor(line.unitPricePaise === null ? "#92400E" : "#374151").text(pdfSafe(price), margin + 345, y, { width: 150, lineBreak: false });
    doc.fillColor("#111827").text(line.lineTotalPaise === null ? "-" : inr(line.lineTotalPaise), margin + 500, y, { width: 120, lineBreak: false });
    y += 11;
  }
  if (plan.bom.length > 30) {
    doc.fillColor("#6B7280").text(`+ ${plan.bom.length - 30} more BOM line(s) in the saved plan JSON.`, margin, y, { width: pageW - margin * 2 });
    y += 12;
  }

  y += 10;
  const colW = (pageW - margin * 2 - 18) / 2;
  doc.font("Helvetica-Bold").fontSize(9.5).fillColor("#111827").text("Checks & warnings", margin, y);
  doc.text("Assumptions & notes", margin + colW + 18, y);
  const leftTop = y + 15;
  let ly = leftTop;
  doc.font("Helvetica").fontSize(7.5);
  if (plan.validation.issues.length === 0) {
    doc.fillColor("#166534").text("No geometry conflicts detected in this saved version.", margin, ly, { width: colW });
  } else {
    for (const issue of plan.validation.issues.slice(0, 22)) {
      if (ly > pageH - 120) break;
      doc.fillColor(issue.severity === "error" ? "#B91C1C" : "#92400E").text(pdfSafe(`${issue.severity.toUpperCase()}: ${issue.message}`), margin, ly, { width: colW });
      const nextY = doc.y + 2;
      ly = Math.max(ly + 9, nextY);
    }
  }
  let ry = leftTop;
  doc.fillColor("#374151");
  for (const assumption of plan.assumptions.slice(0, 14)) {
    if (ry > pageH - 120) break;
    doc.text(pdfSafe(`- ${assumption}`), margin + colW + 18, ry, { width: colW - 4 });
    const nextY = doc.y + 2;
    ry = Math.max(ry + 9, nextY);
  }
  if (plan.warnings.length > 0) {
    doc.moveDown(0.5);
    for (const warning of plan.warnings.slice(0, 8)) {
      if (ry > pageH - 110) break;
      doc.fillColor("#92400E").text(pdfSafe(`NOTE: ${warning}`), margin + colW + 18, ry, { width: colW - 4 });
      const nextY = doc.y + 2;
      ry = Math.max(ry + 9, nextY);
    }
  }

  doc
    .font("Helvetica")
    .fontSize(6.8)
    .fillColor("#7C2D12")
    .text(pdfSafe(`PRELIMINARY - ${plan.disclaimer}`), margin, pageH - 54, { width: pageW - margin * 2 });
}

/** DXF (R12-compatible ASCII) drawing in metres with one layer per design layer. */
export function renderDesignDxf(plan: DesignPlan): string {
  const entries: string[] = [];
  const g = (code: number, value: string | number) => entries.push(String(code), String(value));

  const layerName = (layer: string): string => {
    const map: Record<string, string> = {
      stage: "STAGE",
      seating: "SEATING",
      foh: "FOH",
      circulation: "CIRCULATION",
      decor: "DECOR",
      catering: "CATERING",
      equipment: "EQUIPMENT",
      power: "POWER",
      rigging: "RIGGING",
      annotation: "ANNOTATION",
    };
    return map[layer] ?? "EQUIPMENT";
  };
  const tx = (y: number) => plan.room.lengthM - y; // DXF Y axis points up

  const line = (x1: number, y1: number, x2: number, y2: number, layer: string) => {
    g(0, "LINE");
    g(8, layer);
    g(10, round3(x1));
    g(20, round3(y1));
    g(30, 0);
    g(11, round3(x2));
    g(21, round3(y2));
    g(31, 0);
  };
  const rect = (x: number, y: number, w: number, d: number, layer: string) => {
    const x2 = x + w;
    const y2 = y + d;
    line(x, y, x2, y, layer);
    line(x2, y, x2, y2, layer);
    line(x2, y2, x, y2, layer);
    line(x, y2, x, y, layer);
  };
  const text = (x: number, y: number, height: number, value: string, layer = "TEXT") => {
    g(0, "TEXT");
    g(8, layer);
    g(10, round3(x));
    g(20, round3(y));
    g(30, 0);
    g(40, round3(height));
    g(1, ascii(value).slice(0, 120));
  };
  const circle = (x: number, y: number, r: number, layer: string) => {
    g(0, "CIRCLE");
    g(8, layer);
    g(10, round3(x));
    g(20, round3(y));
    g(30, 0);
    g(40, round3(r));
  };

  // Room boundary
  rect(0, 0, plan.room.widthM, plan.room.lengthM, "ROOM");
  text(0, plan.room.lengthM + 0.8, 0.35, `${plan.eventTitle || plan.eventTypeLabel} - PRELIMINARY SPACE PLAN v${plan.version}/r${plan.revision}`);
  text(0, plan.room.lengthM + 0.35, 0.22, `Room ${plan.room.widthM}m x ${plan.room.lengthM}m - ${plan.room.openSky ? "OPEN GROUND / NO CEILING LIMIT" : `ceiling ${plan.room.ceilingHeightM}m (preliminary)`}`);

  // Aisles
  for (const aisle of plan.aisles) {
    if (aisle.width <= 0 || aisle.depth <= 0) continue;
    rect(aisle.x, tx(aisle.y + aisle.depth), aisle.width, aisle.depth, "AISLE");
  }

  // Exits and clearance zones
  for (const ex of plan.exits) {
    const cz = ex.clearanceZone;
    rect(cz.x, tx(cz.y + cz.depth), cz.width, cz.depth, "EXIT");
    if (ex.wall === "north" || ex.wall === "south") {
      const y = ex.wall === "north" ? 0 : plan.room.lengthM;
      const half = Math.min(ex.widthM, plan.room.widthM) / 2;
      const s = Math.max(0, Math.min(plan.room.widthM, ex.positionM - half));
      const e = Math.max(0, Math.min(plan.room.widthM, ex.positionM + half));
      line(s, tx(y), e, tx(y), "EXIT");
    } else {
      const x = ex.wall === "west" ? 0 : plan.room.widthM;
      const half = Math.min(ex.widthM, plan.room.lengthM) / 2;
      const s = Math.max(0, Math.min(plan.room.lengthM, ex.positionM - half));
      const e = Math.max(0, Math.min(plan.room.lengthM, ex.positionM + half));
      line(x, tx(s), x, tx(e), "EXIT");
    }
    text(cz.x, tx(cz.y + cz.depth) - 0.2, 0.18, ex.label, "EXIT");
  }

  // Objects
  for (const obj of plan.objects) {
    const layer = layerName(obj.layer);
    const left = obj.x - obj.width / 2;
    const top = obj.y - obj.depth / 2;
    if (obj.shape === "circle") {
      circle(obj.x, tx(obj.y), obj.width / 2, layer);
    } else {
      rect(left, tx(top + obj.depth), obj.width, obj.depth, layer);
    }
    if (obj.type === "stage" || obj.type === "foh_desk" || obj.shape === "circle") {
      text(left + 0.05, tx(obj.y) + 0.05, Math.min(0.22, Math.max(0.1, obj.depth * 0.12)), obj.label, "TEXT");
    }
  }

  // Disclaimer text near floor
  text(0, -0.35, 0.16, "PRELIMINARY - NOT FOR CONSTRUCTION OR FIRE APPROVAL - VERIFY ON SITE", "TEXT");

  const layers = ["ROOM", "AISLE", "EXIT", "STAGE", "SEATING", "FOH", "CIRCULATION", "DECOR", "CATERING", "EQUIPMENT", "POWER", "RIGGING", "ANNOTATION", "TEXT"];
  const out: string[] = [];
  const push = (code: number, value: string | number) => out.push(String(code), String(value));
  push(0, "SECTION");
  push(2, "HEADER");
  push(9, "$ACADVER");
  push(1, "AC1009");
  push(9, "$INSUNITS");
  push(70, 6); // metres
  push(9, "$EXTMIN");
  push(10, -2);
  push(20, -2);
  push(30, 0);
  push(9, "$EXTMAX");
  push(10, plan.room.widthM + 2);
  push(20, plan.room.lengthM + 2);
  push(30, 6);
  push(0, "ENDSEC");
  push(0, "SECTION");
  push(2, "TABLES");
  push(0, "TABLE");
  push(2, "LAYER");
  push(70, layers.length);
  for (const layer of layers) {
    push(0, "LAYER");
    push(2, layer);
    push(70, 0);
    push(62, 7);
    push(6, "CONTINUOUS");
  }
  push(0, "ENDTAB");
  push(0, "ENDSEC");
  push(0, "SECTION");
  push(2, "ENTITIES");
  out.push(...entries);
  push(0, "ENDSEC");
  push(0, "EOF");
  return out.join("\r\n") + "\r\n";
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function ascii(value: string): string {
  return String(value ?? "")
    .replace(/₹/g, "INR ")
    .replace(/×/g, "x")
    .replace(/—/g, "-")
    .replace(/–/g, "-")
    .replace(/·/g, "|")
    .replace(/[^\x20-\x7E]/g, "?")
    .replace(/[\r\n]+/g, " ");
}
