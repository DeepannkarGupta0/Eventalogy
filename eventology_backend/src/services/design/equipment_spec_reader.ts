/**
 * Deterministic spec-sheet text reader for Admin equipment drafts.
 * Extracts dimensions, weight, power, voltage, phase, price and category from
 * pasted manufacturer text. No LLM call is made; missing values stay missing
 * and produce a clear list instead of guesses. Nothing becomes usable until
 * an admin reviews, verifies and activates the draft.
 */

import { EquipmentInput, validateEquipmentInput } from "./equipment_catalog";

export interface ExtractedSpecDraft {
  name?: string;
  category?: string;
  footprintWidthM?: number;
  footprintDepthM?: number;
  heightM?: number;
  weightKg?: number;
  powerDrawW?: number;
  voltageV?: number;
  phase?: string;
  unitPricePaise?: number;
  notes?: string;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function detectedUnitToMetres(value: number, unit: string): number | null {
  const u = unit.toLowerCase();
  const factor = u === "mm" ? 0.001 : u === "cm" ? 0.01 : u === "m" ? 1 : null;
  if (factor === null) return null;
  const m = round3(value * factor);
  if (m <= 0 || m > 50) return null;
  return m;
}

export function extractEquipmentSpecDraft(rawText: string): ExtractedSpecDraft {
  const text = String(rawText ?? "")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ")
    .trim();
  const lower = text.toLowerCase();
  const draft: ExtractedSpecDraft = {};

  // Name: explicit label first, then model line, then a sensible first line.
  const nameLabel = /(?:^|\n)\s*(?:name|product|item|equipment)\s*[:\-]\s*(.+)/i.exec(text);
  if (nameLabel?.[1]) {
    draft.name = nameLabel[1].trim().slice(0, 120);
  } else {
    const modelLabel = /(?:^|\n)\s*(?:model|model\s*no\.?|sku)\s*[:\-]?\s*(.+)/i.exec(text);
    if (modelLabel?.[1]) draft.name = modelLabel[1].trim().slice(0, 120);
    else {
      const firstLine = text.split("\n").map((l) => l.trim()).find((l) => l.length >= 2);
      if (firstLine) draft.name = firstLine.slice(0, 100);
    }
  }

  // Category keyword mapping (conservative; unknown stays undefined).
  const categoryRules: Array<[RegExp, string]> = [
    [/\bsubwoofer|sub-?woofer|bass\s+bin\b/, "subwoofer"],
    [/\bspeaker|loudspeaker|line\s*array|pa\s+speaker|monitor\s+speaker\b/, "speaker"],
    [/\bmoving\s+head|lighting\s+fixture|wash\s+light|par\s+can|spot\s+light|beam\s+light\b/, "lighting_fixture"],
    [/\btruss|box\s+truss|aluminium\s+truss\b/, "truss"],
    [/\bled\s+(?:wall|panel|screen)|video\s+wall\b/, "led_panel"],
    [/\bstage\s+riser|deck\s+riser\b/, "stage_riser"],
    [/\bcocktail\s+(?:table|highboy)|highboy\s+table|bar\s+height\s+table\b/, "cocktail_table"],
    [/\bcabaret\s+table\b/, "cabaret_table"],
    [/\bclassroom\s+table|training\s+table\b/, "classroom_table"],
    [/\bround\s+table|banquet\s+table\b/, "round_table"],
    [/\bexhibition\s+booth|expo\s+booth\b/, "exhibition_booth"],
    [/\bchair|banquet\s+chair|folding\s+chair\b/, "chair"],
    [/\bsofa|lounge\s+seating\b/, "sofa"],
    [/\b(?:bar\s+counter|bar\s+unit)\b/, "bar_counter"],
    [/\b(?:buffet\s+counter|buffet\s+table|chafing)\b/, "buffet_counter"],
    [/\bfoh\s+(?:desk|console)|mixing\s+console|audio\s+console\b/, "foh_desk"],
    [/\bpower\s+distro|distribution\s+box|distro\s+box\b/, "power_distro"],
    [/\bd[ée]cor|set\s+piece|backdrop\b/, "decor_piece"],
  ];
  for (const [pattern, category] of categoryRules) {
    if (pattern.test(lower)) {
      draft.category = category;
      break;
    }
  }

  // Dimensions: explicit labelled forms first.
  const labelled = [
    { key: "footprintWidthM" as const, regex: /(?:width|w)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(mm|cm|m)\b/i },
    { key: "footprintDepthM" as const, regex: /(?:depth|length|l)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(mm|cm|m)\b/i },
    { key: "heightM" as const, regex: /(?:height|h)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(mm|cm|m)\b/i },
  ];
  for (const field of labelled) {
    const m = field.regex.exec(text);
    if (m) {
      const metres = detectedUnitToMetres(Number(m[1]), m[2]);
      if (metres !== null) draft[field.key] = metres;
    }
  }

  // Unlabelled W x D x H triplet e.g. "612 x 381 x 405 mm" or "1.8m x 0.8m x 0.75m".
  if (!draft.footprintWidthM || !draft.footprintDepthM || !draft.heightM) {
    let triplet: { values: Array<number | null> } | null = null;
    const tripleRegex = /(\d+(?:\.\d+)?)\s*(mm|cm|m)?\s*[x×*]\s*(\d+(?:\.\d+)?)\s*(mm|cm|m)?\s*[x×*]\s*(\d+(?:\.\d+)?)\s*(mm|cm|m)?/i;
    const m = tripleRegex.exec(text);
    if (m) {
      const unit = m[2] || m[4] || m[6] || "";
      triplet = {
        values: [
          unit ? detectedUnitToMetres(Number(m[1]), unit) : null,
          unit ? detectedUnitToMetres(Number(m[3]), unit) : null,
          unit ? detectedUnitToMetres(Number(m[5]), unit) : null,
        ],
      };
    }
    if (triplet) {
      if (!draft.footprintWidthM && triplet.values[0] !== null) draft.footprintWidthM = triplet.values[0]!;
      if (!draft.footprintDepthM && triplet.values[1] !== null) draft.footprintDepthM = triplet.values[1]!;
      if (!draft.heightM && triplet.values[2] !== null) draft.heightM = triplet.values[2]!;
    }
  }

  const weight = /(\d+(?:\.\d+)?)\s*(?:kg|kilograms?)\b/i.exec(text);
  if (weight) draft.weightKg = Number(weight[1]);

  const powerKw = /(\d+(?:\.\d+)?)\s*kW\b/i.exec(text);
  const powerW = powerKw
    ? Number(powerKw[1]) * 1000
    : (() => {
        const m = /(\d+(?:\.\d+)?)\s*(?:W|watts?)\b/i.exec(text);
        return m ? Number(m[1]) : null;
      })();
  if (powerW !== null && Number.isFinite(powerW) && powerW >= 0) {
    draft.powerDrawW = Math.round(powerW);
  }

  const voltage = /(\d+(?:\.\d+)?)\s*V\b/i.exec(text);
  if (voltage) {
    const v = Number(voltage[1]);
    if (v > 0 && v <= 100000) draft.voltageV = v;
  }

  const threePhase = /3\s*[- ]?\s*phase|three\s*[- ]?phase/i.test(text);
  const singlePhase = /single\s*[- ]?phase|1\s*[- ]?\s*phase/i.test(text);
  if (threePhase) draft.phase = "3-phase";
  else if (singlePhase) draft.phase = "1-phase";

  const priceMatch =
    /(?:INR|Rs\.?|₹)\s*([\d,]+(?:\.\d+)?)/i.exec(text) ??
    /(?:unit\s+)?price\s*[:\-]?\s*(?:INR|Rs\.?|₹)?\s*([\d,]+(?:\.\d+)?)/i.exec(text);
  if (priceMatch?.[1]) {
    const inr = Number(priceMatch[1].replace(/,/g, ""));
    if (Number.isFinite(inr) && inr >= 0 && inr < 1_000_000_000) {
      draft.unitPricePaise = Math.round(inr * 100);
    }
  }

  if (text.length > 0) {
    draft.notes = "Draft extracted from spec sheet text — verify all fields before approving.";
  }
  return draft;
}

export function missingDraftFields(draft: ExtractedSpecDraft): string[] {
  const missing: string[] = [];
  if (!draft.name || draft.name.trim().length < 2) missing.push("name");
  if (!draft.category) missing.push("category");
  if (!draft.footprintWidthM || draft.footprintWidthM <= 0) missing.push("footprintWidthM");
  if (!draft.footprintDepthM || draft.footprintDepthM <= 0) missing.push("footprintDepthM");
  if (!draft.heightM || draft.heightM <= 0) missing.push("heightM");
  return missing;
}

export function buildValidatedSpecDraft(draft: ExtractedSpecDraft): {
  valid: boolean;
  errors: string[];
  payload: EquipmentInput | null;
  missingFields: string[];
} {
  const missingFields = missingDraftFields(draft);
  if (missingFields.length > 0) {
    return {
      valid: false,
      errors: [`Could not read required fields from the spec text: ${missingFields.join(", ")}.`],
      payload: null,
      missingFields,
    };
  }
  const payload: EquipmentInput = {
    name: draft.name,
    category: draft.category,
    footprintWidthM: draft.footprintWidthM,
    footprintDepthM: draft.footprintDepthM,
    heightM: draft.heightM,
    weightKg: draft.weightKg,
    powerDrawW: draft.powerDrawW,
    voltageV: draft.voltageV,
    phase: draft.phase,
    unitPricePaise: draft.unitPricePaise,
    notes: draft.notes,
    source: "ai_draft",
    verified: false,
    active: false,
  };
  const validation = validateEquipmentInput(payload, { isAdmin: false });
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, payload: null, missingFields };
  }
  return { valid: true, errors: [], payload, missingFields: [] };
}
