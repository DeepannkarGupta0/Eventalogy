/**
 * Shared deterministic helpers for Eventology agent nodes.
 * Pure functions only (no network/Firestore) so they are easy to unit test.
 */

export function clampScore(value: unknown, fallback = 0): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(10, Math.max(0, Math.round(parsed * 10) / 10));
}

export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

export function dedupeStrings(values: unknown, maxItems = 50): string[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of values) {
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
    if (result.length >= maxItems) break;
  }
  return result;
}

export function dedupeByKey<T>(
  items: T[],
  keyFn: (item: T) => string,
  maxItems?: number
): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    const key = keyFn(item).trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(item);
    if (maxItems !== undefined && result.length >= maxItems) break;
  }
  return result;
}

export function clampText(value: unknown, maxLength = 300): string {
  if (typeof value !== "string") return "";
  const cleaned = value.replace(/\s+/g, " ").trim();
  if (cleaned.length <= maxLength) return cleaned;
  return cleaned.slice(0, maxLength - 1).trimEnd() + "…";
}

/**
 * Parses common INR budget strings into a rupee amount.
 * Supports: "500000", "5,00,000", "₹5,00,000", "INR 5 lakh", "5 lakhs",
 * "5 lacs", "50k", "50 thousand", "2.5 crore", "2.5 cr", "₹1.5 Cr".
 */
export function parseInrAmount(raw?: unknown): number | undefined {
  if (typeof raw !== "string") return undefined;
  if (!raw.trim()) return undefined;
  const cleaned = raw
    .toLowerCase()
    .replace(/,/g, "")
    .replace(/₹|inr|rs\.?/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const match = cleaned.match(
    /(?:^|[^\d.])(\d+(?:\.\d+)?)\s*(lakhs?|lacs?|l\b|k\b|thousand|thousands|crores?|cr\b|million|mn\b)?/
  );
  if (!match) return undefined;
  const numeric = Number(match[1]);
  if (!Number.isFinite(numeric) || numeric <= 0) return undefined;
  const unit = match[2] ?? "";
  let value = numeric;
  if (unit.startsWith("lakh") || unit.startsWith("lac") || unit === "l") value *= 100000;
  else if (unit === "k" || unit.startsWith("thousand")) value *= 1000;
  else if (unit.startsWith("crore") || unit === "cr") value *= 10000000;
  else if (unit === "million" || unit === "mn") value *= 1000000;
  return Math.round(value * 100) / 100;
}

/**
 * Extracts an explicit budget mention from freeform text.
 * Avoids mistaking dates/guest counts for budgets unless a currency/unit or
 * a budget keyword is adjacent.
 */
export function extractBudgetStringFromText(text: string): string | undefined {
  if (!text || !text.trim()) return undefined;
  const source = text.replace(/\s+/g, " ");
  const direct = source.match(
    /(?:₹|rs\.?|inr)\s*\d[\d,]*(?:\.\d+)?\s*(?:lakhs?|lacs?|crores?|cr|k|thousand|million)?/i
  );
  if (direct) {
    const cleaned = direct[0].trim().replace(/[.,;]+$/, "");
    if (parseInrAmount(cleaned) !== undefined) return cleaned;
  }
  const withUnit = source.match(
    /\b\d[\d,]*(?:\.\d+)?\s*(?:lakhs?|lacs?|crores?|cr|k|thousand|million)\b/i
  );
  const keyword = /(budget|investment|spend|quote|cost|afford|around|under|within|approx|approximately)/i;
  if (withUnit) {
    const start = Math.max(0, (withUnit.index ?? 0) - 30);
    const context = source.slice(start, (withUnit.index ?? 0) + withUnit[0].length + 15);
    if (keyword.test(context) || /₹|rs\.?|inr/i.test(context)) {
      return withUnit[0].trim();
    }
  }
  return undefined;
}

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

function buildIsoDate(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year.toString().padStart(4, "0")}-${month.toString().padStart(2, "0")}-${day
    .toString()
    .padStart(2, "0")}`;
}

/**
 * Parses common date strings into a YYYY-MM-DD date.
 * Accepts ISO dates, DD/MM/YYYY, DD-MM-YYYY, "15 March 2026", "March 15, 2026".
 */
export function parseDateToIso(raw?: unknown): string | null {
  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return null;
    return buildIsoDate(raw.getUTCFullYear(), raw.getUTCMonth() + 1, raw.getUTCDate());
  }
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const iso = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
  if (iso) return buildIsoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const dmy = trimmed.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
  if (dmy) return buildIsoDate(Number(dmy[3]), Number(dmy[2]), Number(dmy[1]));

  const dayMonthYear = trimmed.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+),?\s+(\d{4})$/i);
  if (dayMonthYear) {
    const month = MONTHS[dayMonthYear[2].toLowerCase()];
    if (month) return buildIsoDate(Number(dayMonthYear[3]), month, Number(dayMonthYear[1]));
  }

  const monthDayYear = trimmed.match(/^([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i);
  if (monthDayYear) {
    const month = MONTHS[monthDayYear[1].toLowerCase()];
    if (month) return buildIsoDate(Number(monthDayYear[3]), month, Number(monthDayYear[2]));
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return buildIsoDate(parsed.getUTCFullYear(), parsed.getUTCMonth() + 1, parsed.getUTCDate());
  }
  return null;
}

/** Finds the first explicit calendar date in freeform user text. */
export function extractDateStringFromText(text: string): string | undefined {
  if (!text) return undefined;
  const patterns: RegExp[] = [
    /\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/,
    /\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})\b/,
    /\b(\d{1,2})(?:st|nd|rd|th)?\s+(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec),?\s+(\d{4})\b/i,
    /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      const iso = parseDateToIso(match[0]);
      if (iso) return iso;
    }
  }
  return undefined;
}

/** Returns HH:MM if valid 24h clock time, else null. Accepts HH:MM or HH:MM:SS. */
export function parseClockTime(raw?: unknown): string | null {
  if (typeof raw !== "string") return null;
  const match = raw.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = match[3] !== undefined ? Number(match[3]) : 0;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59 || seconds < 0 || seconds > 59) {
    return null;
  }
  return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
}

/** Returns minutes since midnight for a valid clock time, or null. */
export function clockTimeToMinutes(raw?: unknown): number | null {
  const normalized = parseClockTime(raw);
  if (!normalized) return null;
  const [h, m] = normalized.split(":").map(Number);
  return h * 60 + m;
}

const MONTH_OR_NOISE_WORDS = new Set([
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
  "jan",
  "feb",
  "mar",
  "apr",
  "jun",
  "jul",
  "aug",
  "sep",
  "sept",
  "oct",
  "nov",
  "dec",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
  "tonight",
  "tomorrow",
  "today",
  "this",
  "next",
  "the",
  "our",
  "my",
  "a",
  "an",
  "one",
  "all",
  "some",
  "each",
  "every",
  "total",
  "order",
  "advance",
  "writing",
  "person",
  "private",
  "venue",
  "hall",
  "room",
  "hotel",
  "resort",
  "palace",
  "garden",
  "lawn",
  "home",
  "house",
  "place",
  "location",
]);

/** Filters obvious false-positive place captures like "in December" or "at home". */
export function isPlausibleLocationName(raw: string): boolean {
  const cleaned = raw.trim().replace(/^[,\s]+|[,\s]+$/g, "");
  if (cleaned.length < 2 || cleaned.length > 40) return false;
  if (/\d/.test(cleaned)) return false;
  const words = cleaned.split(/\s+/).map((w) => w.toLowerCase());
  if (words.every((w) => MONTH_OR_NOISE_WORDS.has(w))) return false;
  // "in the morning/evening" etc.
  if (words.length === 1 && MONTH_OR_NOISE_WORDS.has(words[0])) return false;
  return true;
}

export function isSupportedDateString(raw?: unknown): boolean {
  return parseDateToIso(raw) !== null;
}
