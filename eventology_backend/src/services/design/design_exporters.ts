/**
 * Deterministic export formats for the 2D Space Plan document:
 * PNG image (rasterised from the exact 2D SVG), vector PDF plan pack and DXF CAD.
 *
 * No AI rendering is involved: all outputs derive from the saved design geometry.
 */

import PDFDocument from "pdfkit";
import sharp from "sharp";
import { DesignPlan } from "./design_types";
import { buildDesignScene3d, renderDesignSvg2d } from "./design_renderer";
import { getPlanDetails } from "./design_planning_extras";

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
      doc.addPage();
      drawPdfStageAndFlowPage(doc, plan);
      doc.addPage();
      drawPdfSafetyAndCritiquePage(doc, plan);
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

/** Binary glTF (GLB) 2.0 mesh built from the same solved 3D box scene (coloured boxes). */
export function renderDesignGlb(plan: DesignPlan): Buffer {
  const scene = buildDesignScene3d(plan);
  const boxes: Array<{
    x: number;
    y: number; // plan depth (maps to glTF Z)
    z: number; // height (maps to glTF Y)
    width: number;
    depth: number;
    height: number;
    color: string;
  }> = [
    {
      x: 0,
      y: 0,
      z: -0.02,
      width: scene.room.widthM,
      depth: scene.room.lengthM,
      height: 0.02,
      color: "#dbe2ea",
    },
    ...scene.boxes,
  ];

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let vertexCount = 0;

  const hexColor = (hex: string): [number, number, number] => {
    const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.slice(1) : "86EFAC";
    return [
      parseInt(clean.slice(0, 2), 16) / 255,
      parseInt(clean.slice(2, 4), 16) / 255,
      parseInt(clean.slice(4, 6), 16) / 255,
    ];
  };
  const pushFace = (
    pts: Array<[number, number, number]>,
    color: [number, number, number],
    shade: number
  ) => {
    for (const p of pts) {
      positions.push(p[0], p[1], p[2]);
      colors.push(
        Math.min(1, color[0] * shade),
        Math.min(1, color[1] * shade),
        Math.min(1, color[2] * shade)
      );
    }
    indices.push(vertexCount, vertexCount + 1, vertexCount + 2, vertexCount, vertexCount + 2, vertexCount + 3);
    vertexCount += 4;
  };
  for (const b of boxes) {
    const x0 = b.x;
    const x1 = b.x + b.width;
    const z0 = b.y;
    const z1 = b.y + b.depth;
    const y0 = b.z;
    const y1 = b.z + b.height;
    const c = hexColor(b.color);
    // Coordinates are mapped as (plan x, height up, plan depth y) => glTF (X, Y, Z).
    pushFace(
      [
        [x0, y1, z0],
        [x1, y1, z0],
        [x1, y1, z1],
        [x0, y1, z1],
      ],
      c,
      1.05
    );
    pushFace(
      [
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y1, z1],
        [x0, y1, z1],
      ],
      c,
      0.85
    );
    pushFace(
      [
        [x1, y0, z0],
        [x0, y0, z0],
        [x0, y1, z0],
        [x1, y1, z0],
      ],
      c,
      0.7
    );
    pushFace(
      [
        [x1, y0, z1],
        [x1, y0, z0],
        [x1, y1, z0],
        [x1, y1, z1],
      ],
      c,
      0.62
    );
    pushFace(
      [
        [x0, y0, z0],
        [x0, y0, z1],
        [x0, y1, z1],
        [x0, y1, z0],
      ],
      c,
      0.72
    );
  }

  const posArr = new Float32Array(positions);
  const colArr = new Float32Array(colors);
  const idxArr = new Uint32Array(indices);
  const pad4 = (n: number) => (n + 3) & ~3;
  const posBytes = posArr.byteLength;
  const colBytes = colArr.byteLength;
  const idxBytes = idxArr.byteLength;
  const binLength = pad4(posBytes) + pad4(colBytes) + pad4(idxBytes);
  const bin = Buffer.alloc(binLength);
  let offset = 0;
  Buffer.from(posArr.buffer).copy(bin, offset);
  const posOffset = offset;
  offset += pad4(posBytes);
  Buffer.from(colArr.buffer).copy(bin, offset);
  const colOffset = offset;
  offset += pad4(colBytes);
  Buffer.from(idxArr.buffer).copy(bin, offset);
  const idxOffset = offset;

  let minX = Infinity,
    minY = Infinity,
    minZ = Infinity,
    maxX = -Infinity,
    maxY = -Infinity,
    maxZ = -Infinity;
  for (let i = 0; i < posArr.length; i += 3) {
    minX = Math.min(minX, posArr[i]);
    minY = Math.min(minY, posArr[i + 1]);
    minZ = Math.min(minZ, posArr[i + 2]);
    maxX = Math.max(maxX, posArr[i]);
    maxY = Math.max(maxY, posArr[i + 1]);
    maxZ = Math.max(maxZ, posArr[i + 2]);
  }

  const layerColors: Record<string, string> = {};
  for (const b of scene.boxes) {
    if (!layerColors[b.layer]) layerColors[b.layer] = b.color;
  }
  const objectMetadata = scene.boxes.map((b) => ({
    id: b.id,
    label: b.label,
    type: b.type,
    layer: b.layer,
    locked: b.locked === true,
    color: b.color,
  }));

  const gltf = {
    asset: {
      version: "2.0",
      generator: "Eventology deterministic design exporter",
      extras: {
        schemaVersion: scene.schemaVersion,
        units: scene.units,
        origin: scene.origin,
        disclaimer: plan.disclaimer,
        lightingNote: "Preview lighting only; not a photometric or theatrical lighting design.",
      },
    },
    extensionsUsed: ["KHR_lights_punctual"],
    extensions: {
      KHR_lights_punctual: {
        lights: [
          {
            name: "Key directional light",
            type: "directional",
            color: [1.0, 0.96, 0.9],
            intensity: 2.2,
          },
          {
            name: "Fill directional light",
            type: "directional",
            color: [0.62, 0.72, 0.88],
            intensity: 0.7,
          },
        ],
      },
    },
    scene: 0,
    scenes: [{ nodes: [0, 1, 2, 3] }],
    cameras: [
      {
        type: "perspective",
        perspective: { yfov: 0.8, znear: 0.1, zfar: 250 },
      },
    ],
    nodes: [
      { mesh: 0, name: plan.eventTitle || `${plan.eventTypeLabel} Preliminary Space Plan` },
      {
        name: "Key light",
        rotation: [-0.5, 0.2, 0, 0.84],
        extensions: { KHR_lights_punctual: { light: 0 } },
      },
      {
        name: "Fill light",
        rotation: [0.35, -0.75, 0, 0.56],
        extensions: { KHR_lights_punctual: { light: 1 } },
      },
      {
        name: "Overview camera",
        camera: 0,
        translation: [
          Math.round((scene.room.widthM * 0.9) * 1000) / 1000,
          Math.max(4.5, Math.min(8, (scene.room.ceilingHeightM ?? 4.5) + 2)),
          Math.round((scene.room.lengthM * 1.45) * 1000) / 1000,
        ],
      },
    ],
    meshes: [
      {
        name: "space-plan",
        extras: {
          objectCount: scene.boxes.length,
          objects: objectMetadata,
          room: scene.room,
          layerColors,
        },
        primitives: [
          {
            attributes: { POSITION: 0, COLOR_0: 1 },
            indices: 2,
            material: 0,
          },
        ],
      },
    ],
    materials: [
      {
        name: "preliminary_layered",
        pbrMetallicRoughness: {
          baseColorFactor: [1, 1, 1, 1],
          metallicFactor: 0.05,
          roughnessFactor: 0.78,
        },
        extras: {
          colorSource: "COLOR_0 vertex colours by deterministic layer palette",
          layerColors,
        },
      },
    ],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [
      { buffer: 0, byteOffset: posOffset, byteLength: posBytes, target: 34962 },
      { buffer: 0, byteOffset: colOffset, byteLength: colBytes, target: 34962 },
      { buffer: 0, byteOffset: idxOffset, byteLength: idxBytes, target: 34963 },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: posArr.length / 3,
        type: "VEC3",
        min: [minX, minY, minZ],
        max: [maxX, maxY, maxZ],
      },
      {
        bufferView: 1,
        componentType: 5126,
        count: colArr.length / 3,
        type: "VEC3",
      },
      {
        bufferView: 2,
        componentType: 5125,
        count: idxArr.length,
        type: "SCALAR",
      },
    ],
  };
  const jsonBuffer = Buffer.from(JSON.stringify(gltf), "utf8");
  const jsonPad = (4 - (jsonBuffer.length % 4)) % 4;
  const jsonChunk = Buffer.concat([jsonBuffer, Buffer.alloc(jsonPad, 0x20)]);
  const binPad = (4 - (bin.length % 4)) % 4;
  const binChunk = Buffer.concat([bin, Buffer.alloc(binPad, 0)]);
  const totalLength = 12 + 8 + jsonChunk.length + 8 + binChunk.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // "glTF"
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLength, 8);
  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonChunk.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // "JSON"
  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binChunk.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // "BIN\0"
  return Buffer.concat([header, jsonHeader, jsonChunk, binHeader, binChunk]);
}

function drawPdfStageAndFlowPage(doc: any, plan: DesignPlan): void {
  const details = getPlanDetails(plan);
  const margin = 30;
  const pageW = doc.page.width;
  const pageH = doc.page.height;
  doc.fillColor("#111827").font("Helvetica-Bold").fontSize(15).text("Stage Plot & Show Flow", margin, margin, { width: pageW - margin * 2 });
  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor("#4B5563")
    .text(pdfSafe(`${plan.eventTitle || plan.eventTypeLabel} | Version ${plan.version} / Revision ${plan.revision} | Preliminary planning only`), margin, margin + 21, { width: pageW - margin * 2 });

  const plot = details.stagePlot;
  const room = plan.room;
  const viewX = margin;
  const viewY = 76;
  const viewW = pageW * 0.46;
  const viewH = pageH - viewY - 80;
  const pad = 18;
  const scale = Math.min((viewW - pad * 2) / Math.max(room.widthM, 1), (viewH - pad * 2) / Math.max(room.lengthM, 1));
  const ox = viewX + pad + ((viewW - pad * 2) - room.widthM * scale) / 2;
  const oy = viewY + pad + ((viewH - pad * 2) - room.lengthM * scale) / 2;
  const X = (m: number) => ox + m * scale;
  const Y = (m: number) => oy + m * scale;
  doc.save();
  doc.lineWidth(0.7).strokeColor("#D1D5DB").rect(viewX, viewY, viewW, viewH).stroke();
  doc.lineWidth(0.8).strokeColor("#111827").rect(X(0), Y(0), room.widthM * scale, room.lengthM * scale).stroke();
  doc.restore();

  if (plot.stagePresent && plot.stageBounds) {
    const sb = plot.stageBounds;
    doc.save();
    doc.fillColor("#EDE7F6").strokeColor("#5E35B1").lineWidth(1).rect(X(sb.x), Y(sb.y), sb.width * scale, sb.depth * scale).fillAndStroke("#EDE7F6", "#5E35B1");
    doc.restore();
    for (const z of plot.zones) {
      doc.save();
      doc.lineWidth(0.5).strokeColor("#7E57C2").rect(X(z.x), Y(z.y), z.width * scale, z.depth * scale).stroke();
      doc.restore();
      doc.font("Helvetica-Bold").fontSize(5.5).fillColor("#4527A0").text(pdfSafe(z.label), X(z.x) + 2, Y(z.y) + 2, { width: Math.max(20, z.width * scale - 4), lineBreak: false });
    }
  } else {
    doc.font("Helvetica").fontSize(8).fillColor("#92400E").text("No stage in this plan.", X(0) + 4, Y(0) + 6);
  }
  if (plot.loadInPath.length > 1) {
    doc.save();
    doc.lineWidth(1.3).strokeColor("#2563EB").dash(4, { space: 2 });
    for (let i = 0; i < plot.loadInPath.length - 1; i++) {
      const a = plot.loadInPath[i];
      const b = plot.loadInPath[i + 1];
      doc.moveTo(X(a.x), Y(a.y)).lineTo(X(b.x), Y(b.y)).stroke();
    }
    doc.undash().restore();
    doc.font("Helvetica").fontSize(6.5).fillColor("#1D4ED8").text("Load-in path", X(0) + 3, Y(room.lengthM) - 10);
  }
  for (const pos of plot.positions) {
    doc.save();
    doc.fillColor("#B91C1C").circle(X(pos.x), Y(pos.y), 2.4).fill();
    doc.restore();
    if (pos.role.includes("FOH")) {
      doc.font("Helvetica").fontSize(5.5).fillColor("#7F1D1D").text(pdfSafe(pos.label), X(pos.x) + 4, Y(pos.y) - 3, { lineBreak: false });
    }
  }
  doc.font("Helvetica").fontSize(6.5).fillColor("#4B5563");
  let noteY = viewY + viewH + 6;
  for (const note of plot.notes.slice(0, 3)) {
    doc.text(pdfSafe(`- ${note}`), viewX, noteY, { width: viewW });
    noteY = doc.y + 1;
  }

  // Run-of-Show table on right
  const sx = viewX + viewW + 16;
  const sw = pageW - sx - margin;
  let sy = viewY;
  doc.fillColor("#111827").font("Helvetica-Bold").fontSize(10).text("Run-of-Show (preliminary)", sx, sy);
  sy += 14;
  doc.font("Helvetica").fontSize(7).fillColor("#6B7280").text(pdfSafe(details.runOfShow.anchor), sx, sy, { width: sw });
  sy = doc.y + 6;
  doc.font("Helvetica-Bold").fontSize(6.8).fillColor("#111827");
  doc.text("Time", sx, sy, { width: 52 });
  doc.text("Segment", sx + 54, sy, { width: 120 });
  doc.text("Zone / cue", sx + 176, sy, { width: sw - 176 });
  sy += 10;
  doc.font("Helvetica").fontSize(6.8);
  const fmt = (min: number) => `${min < 0 ? "-" : ""}${Math.floor(Math.abs(min) / 60)}:${String(Math.abs(min) % 60).padStart(2, "0")}`;
  for (const seg of details.runOfShow.segments) {
    if (sy > pageH - 90) break;
    doc.fillColor("#374151").text(`${fmt(seg.startMin)}-${fmt(seg.endMin)}`, sx, sy, { width: 52, lineBreak: false });
    doc.fillColor("#111827").text(pdfSafe(seg.label), sx + 54, sy, { width: 120, lineBreak: false });
    doc.fillColor("#4B5563").text(pdfSafe(`${seg.zone} | ${seg.cue}`), sx + 176, sy, { width: sw - 176, ellipsis: true, lineBreak: false });
    sy += 10.5;
  }
  doc.font("Helvetica").fontSize(6.8).fillColor("#7C2D12").text(pdfSafe(`PRELIMINARY - ${plan.disclaimer}`), margin, pageH - 40, { width: pageW - margin * 2 });
}

function drawPdfSafetyAndCritiquePage(doc: any, plan: DesignPlan): void {
  const details = getPlanDetails(plan);
  const margin = 30;
  const pageW = doc.page.width;
  const pageH = doc.page.height;
  doc.fillColor("#111827").font("Helvetica-Bold").fontSize(15).text("Safety Screening & Plan Critique", margin, margin, { width: pageW - margin * 2 });
  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor("#4B5563")
    .text(pdfSafe(`${plan.eventTitle || plan.eventTypeLabel} | Version ${plan.version} / Revision ${plan.revision} | Deterministic preliminary review`), margin, margin + 21, { width: pageW - margin * 2 });

  let y = margin + 44;
  doc.font("Helvetica-Bold").fontSize(12).fillColor("#111827").text(`Critique score: ${details.critique.score}/100 (Grade ${details.critique.grade})`, margin, y);
  doc.font("Helvetica-Bold").fontSize(10).fillColor("#111827").text(`Safety screening: ${details.safety.status.replace("_", " ").toUpperCase()}`, margin, y + 24);
  y += 48;
  doc.font("Helvetica-Bold").fontSize(9).text("Checks", margin, y);
  y += 14;
  doc.font("Helvetica").fontSize(8);
  for (const c of details.critique.checks) {
    doc.fillColor(c.passed ? "#166534" : "#B91C1C").text(`${c.passed ? "PASS" : "REVIEW"}: ${c.label} - ${c.detail}`, margin, y, { width: pageW - margin * 2 });
    y = doc.y + 2;
  }
  y += 8;
  const colW = (pageW - margin * 2 - 20) / 2;
  const startY = y;
  let ly = startY;
  doc.font("Helvetica-Bold").fontSize(9).fillColor("#111827").text("Strengths", margin, ly);
  ly += 13;
  doc.font("Helvetica").fontSize(7.8);
  for (const s of details.critique.strengths.length ? details.critique.strengths : ["No automatic strengths recorded yet."]) {
    doc.fillColor("#166534").text(pdfSafe(`+ ${s}`), margin, ly, { width: colW });
    ly = doc.y + 2;
  }
  let ry = startY;
  doc.font("Helvetica-Bold").fontSize(9).fillColor("#111827").text("Improvements", margin + colW + 20, ry);
  ry += 13;
  doc.font("Helvetica").fontSize(7.8);
  for (const s of details.critique.improvements.length ? details.critique.improvements : ["No critical improvements suggested by deterministic checks."]) {
    doc.fillColor("#92400E").text(pdfSafe(`- ${s}`), margin + colW + 20, ry, { width: colW });
    ry = doc.y + 2;
  }
  y = Math.max(ly, ry) + 12;
  doc.font("Helvetica-Bold").fontSize(9).fillColor("#111827").text("Safety findings", margin, y);
  y += 13;
  doc.font("Helvetica").fontSize(7.8);
  for (const f of details.safety.findings.slice(0, 16)) {
    if (y > pageH - 100) break;
    doc
      .fillColor(f.severity === "error" ? "#B91C1C" : f.severity === "warning" ? "#92400E" : "#1D4ED8")
      .text(pdfSafe(`${f.severity.toUpperCase()} [${f.code}]: ${f.message}`), margin, y, { width: pageW - margin * 2 });
    y = doc.y + 2;
  }
  if (details.safety.findings.length === 0) {
    doc.fillColor("#166534").text("No automatic safety findings.", margin, y, { width: pageW - margin * 2 });
  }
  doc.font("Helvetica").fontSize(6.8).fillColor("#7C2D12").text(pdfSafe(`PRELIMINARY - ${plan.disclaimer}`), margin, pageH - 50, { width: pageW - margin * 2 });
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
    .replace(/</g, "[")
    .replace(/>/g, "]")
    .replace(/[^\x20-\x7E]/g, "?")
    .replace(/[\r\n]+/g, " ");
}
