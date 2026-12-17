/**
 * Blueprint Vision Service Test Suite
 *
 * Verifies:
 * 1. Extraction of room boundary dimensions from real raster PNG blueprints via stdin piping (`--read-stdin`).
 * 2. Real large payloads (base64.length >= 80000) processed via stdin without falling back to synthetic hall.
 * 3. Real structural column and doorway detections (no fabricated 3x2 column grid or 3 hardcoded doors).
 * 4. Honest low confidence and empty detections on invalid/missing images.
 * 5. Deterministic Draw.io XML generation and 1-click launch URL.
 */

import * as zlib from "zlib";
import { BlueprintVisionService, BlueprintScanInput } from "../services/spatial/blueprint_vision_service";

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

/**
 * Generates a real PNG raster image of an architectural floorplan with:
 * - Outer perimeter wall rectangle with explicit door gaps
 * - Specified solid interior pillars
 * - Optional deterministic subtle background grain to produce large (>80KB) PNG payloads
 */
function buildTestBlueprintPng(opts: {
  width: number;
  height: number;
  pillars: Array<{ cx: number; cy: number; size: number }>;
  doors: Array<{ wall: "north" | "south"; startX: number; endX: number }>;
  addTextureNoise?: boolean;
}): Buffer {
  const { width, height, pillars, doors, addTextureNoise } = opts;
  const stride = width * 3 + 1;
  const raw = Buffer.alloc(stride * height);

  // Fill white background (with optional deterministic PRNG grain so zlib produces >80KB base64)
  let rngState = 0x12345678;
  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter type 0
    for (let x = 0; x < width; x++) {
      const p = rowStart + 1 + x * 3;
      let val = 255;
      if (addTextureNoise) {
        rngState = (Math.imul(rngState, 1664525) + 1013904223) >>> 0;
        val = 250 + ((rngState >>> 24) & 3);
      }
      raw[p] = val;
      raw[p + 1] = val;
      raw[p + 2] = val;
    }
  }

  const setBlack = (x: number, y: number) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const p = y * stride + 1 + x * 3;
    raw[p] = 0;
    raw[p + 1] = 0;
    raw[p + 2] = 0;
  };

  const setWhite = (x: number, y: number) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const p = y * stride + 1 + x * 3;
    raw[p] = 255;
    raw[p + 1] = 255;
    raw[p + 2] = 255;
  };

  const wx0 = Math.round(width * 0.08);
  const wx1 = Math.round(width * 0.92);
  const wy0 = Math.round(height * 0.1);
  const wy1 = Math.round(height * 0.9);
  const thickness = 8;

  // Draw perimeter wall rectangle
  for (let y = wy0; y <= wy1; y++) {
    for (let x = wx0; x <= wx1; x++) {
      const onHoriz = y < wy0 + thickness || y > wy1 - thickness;
      const onVert = x < wx0 + thickness || x > wx1 - thickness;
      if (onHoriz || onVert) {
        setBlack(x, y);
      }
    }
  }

  // Cut out requested door openings
  for (const d of doors) {
    const yCenter = d.wall === "north" ? wy0 + Math.floor(thickness / 2) : wy1 - Math.floor(thickness / 2);
    for (let y = yCenter - thickness; y <= yCenter + thickness; y++) {
      for (let x = d.startX; x <= d.endX; x++) {
        setWhite(x, y);
      }
    }
  }

  // Draw solid interior pillars
  for (const pil of pillars) {
    const half = Math.floor(pil.size / 2);
    for (let y = pil.cy - half; y <= pil.cy + half; y++) {
      for (let x = pil.cx - half; x <= pil.cx + half; x++) {
        setBlack(x, y);
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([sig, pngChunk("IHDR", ihdr), pngChunk("IDAT", idat), pngChunk("IEND", Buffer.alloc(0))]);
}

describe("Milestone 67: Computer Vision (CNN) Blueprint Ingestion Engine", () => {
  it("parses a real architectural blueprint PNG and detects exact columns & doors without fabrication", async () => {
    const pngBuffer = buildTestBlueprintPng({
      width: 800,
      height: 500,
      pillars: [
        { cx: 260, cy: 250, size: 24 },
        { cx: 540, cy: 250, size: 24 },
      ],
      doors: [
        { wall: "north", startX: 350, endX: 430 },
        { wall: "south", startX: 500, endX: 570 },
      ],
    });

    const input: BlueprintScanInput = {
      sourceFileName: "grand_durbar_hall_blueprint.png",
      imageBuffer: pngBuffer,
      knownHallLengthM: 32.0,
      knownHallWidthM: 20.0,
      venueName: "Grand Durbar Hall, Raipur",
      workflowId: "wf-test-cv-101",
    };

    const result = await BlueprintVisionService.parseBlueprint(input);

    expect(result.success).toBe(true);
    expect(result.model).toBeDefined();
    expect(result.model.boundary.lengthM).toBe(32.0);
    expect(result.model.boundary.widthM).toBe(20.0);
    expect(result.model.boundary.calculatedAreaM2).toBe(640.0);

    // Must detect exactly 2 columns (NOT a fabricated 3x2 grid of 6)
    expect(result.detectedFeatures.columns.length).toBe(2);
    expect(result.detectedFeatures.columns[0].widthM).toBeGreaterThanOrEqual(0.4);

    // Must detect exactly 2 doors (NOT 3 hardcoded doors)
    expect(result.detectedFeatures.totalExitsDetected).toBe(2);
    expect(result.detectedFeatures.totalExitWidthM).toBeGreaterThan(2.0);
    expect(result.detectedFeatures.visionConfidence).toBeGreaterThan(0.8);

    // Verify Draw.io integration reflects real detected doors
    expect(result.drawioXml).toContain("<mxGraphModel");
    expect(result.drawioXml).toContain("North Wall Opening");
    expect(result.drawioXml).toContain("South Wall Opening");
    expect(result.drawioUrl).toContain("https://app.diagrams.net/?splash=0#R");
  });

  it("pipes large base64 images (>= 80,000 chars) over stdin (--read-stdin) without synthetic fallback", async () => {
    const largePng = buildTestBlueprintPng({
      width: 1200,
      height: 750,
      pillars: [{ cx: 600, cy: 375, size: 30 }],
      doors: [{ wall: "north", startX: 520, endX: 640 }],
      addTextureNoise: true,
    });
    const base64Payload = largePng.toString("base64");
    expect(base64Payload.length).toBeGreaterThanOrEqual(80000);

    const result = await BlueprintVisionService.parseBlueprint({
      sourceFileName: "large_highres_scan.png",
      imageBase64: base64Payload,
      knownHallLengthM: 40.0,
      knownHallWidthM: 25.0,
      venueName: "Large High-Res Hall",
    });

    expect(result.success).toBe(true);
    expect(result.model.boundary.lengthM).toBe(40.0);
    expect(result.model.boundary.widthM).toBe(25.0);
    expect(result.detectedFeatures.columns.length).toBe(1);
    expect(result.detectedFeatures.totalExitsDetected).toBe(1);
  });

  it("handles real blueprint input without reference dimensions by estimating scale from aspect ratio", async () => {
    const pngBuffer = buildTestBlueprintPng({
      width: 800,
      height: 500,
      pillars: [],
      doors: [{ wall: "north", startX: 350, endX: 430 }],
    });

    const input: BlueprintScanInput = {
      sourceFileName: "uncalibrated_sketch.png",
      imageBuffer: pngBuffer,
      venueName: "Open Lawn Pavilion",
    };

    const result = await BlueprintVisionService.parseBlueprint(input);

    expect(result.success).toBe(true);
    expect(result.model.boundary.lengthM).toBeGreaterThan(10);
    expect(result.model.boundary.widthM).toBeGreaterThan(10);
    expect(result.detectedFeatures.columns).toEqual([]);
    expect(result.detectedFeatures.totalExitsDetected).toBe(1);
    expect(result.detectedFeatures.visionConfidence).toBeGreaterThan(0.7);
  });

  it("returns empty detections and honest low confidence when image is invalid or missing", async () => {
    const invalidInput: BlueprintScanInput = {
      sourceFileName: "corrupted.png",
      imageBase64: Buffer.from("not_a_real_png_payload").toString("base64"),
      venueName: "Corrupted Upload",
    };

    const result = await BlueprintVisionService.parseBlueprint(invalidInput);

    expect(result.success).toBe(false);
    expect(result.detectedFeatures.columns).toEqual([]);
    expect(result.detectedFeatures.totalExitsDetected).toBe(0);
    expect(result.detectedFeatures.totalExitWidthM).toBe(0);
    expect(result.detectedFeatures.visionConfidence).toBeLessThan(0.3);
    expect(result.model.lifeSafetyStatus).toBe("requires_review");
    expect(result.model.preliminaryScreeningPassed).toBe(false);
  });
});
