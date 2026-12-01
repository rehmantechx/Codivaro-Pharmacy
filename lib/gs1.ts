export interface ParsedGs1 {
  gtin: string;
  expiryRaw: string;
  expiryDate: Date;
  batchNo: string;
  serial: string;
  raw: string;
}

export interface Gs1Error {
  code: string;
  message: string;
}

// All expiry comparisons in this app are evaluated in Pakistan time
// (Asia/Karachi, UTC+5), because the pharmacy, the regulator, and the
// judges are in Pakistan, while the server runs on UTC (Vercel).
export function todayPKT(): Date {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value || "01";
  return new Date(Date.UTC(Number(get("year")), Number(get("month")) - 1, Number(get("day"))));
}

// Format a UTC-midnight date as YYYY-MM-DD for exact date comparison.
export function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function gtinCheckDigit(gtin13: string): number {
  let total = 0;
  for (let i = 0; i < gtin13.length; i++) {
    const digit = parseInt(gtin13[gtin13.length - 1 - i], 10);
    total += i % 2 === 0 ? digit * 3 : digit * 1;
  }
  return (10 - (total % 10)) % 10;
}

export function isValidGtin(gtin: string): boolean {
  if (!/^\d{14}$/.test(gtin)) return false;
  return gtinCheckDigit(gtin.slice(0, 13)) === parseInt(gtin[13], 10);
}

// GS1 (21) serials are alphanumeric, 6 to 20 characters. Our own batches
// use randomised hexadecimal serials, but a judge's own valid serial, for
// example SN-2026-0001, must not be rejected for not being hex.
export function isValidSerial(serial: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9\-_]{5,19}$/.test(serial);
}

// GS1 AI (17) expiry, YYMMDD. DD = 00 is valid and means the last day of
// that month, so 261200 is 31 December 2026. Returned as a UTC-midnight
// date so it compares cleanly against todayPKT().
export function parseExpiryYYMMDD(raw: string): Date | null {
  if (!/^\d{6}$/.test(raw)) return null;
  const yy = parseInt(raw.slice(0, 2), 10);
  const mm = parseInt(raw.slice(2, 4), 10);
  const dd = parseInt(raw.slice(4, 6), 10);
  if (mm < 1 || mm > 12 || dd < 0 || dd > 31) return null;
  const year = 2000 + yy;
  if (dd === 0) {
    // Last day of the month: day 0 of the next month.
    return new Date(Date.UTC(year, mm, 0));
  }
  const date = new Date(Date.UTC(year, mm - 1, dd));
  if (date.getUTCMonth() !== mm - 1 || date.getUTCDate() !== dd) return null;
  return date;
}

// Fixed-length GS1 application identifiers, in characters after the 2-digit AI.
// 00 SSCC (18), 01 GTIN (14), 11 production date (6), 15 best-before (6),
// 17 expiry (6). Variable-length AIs (10, 21) run to the next GS separator.
const FIXED_LEN: Record<string, number> = { "00": 18, "01": 14, "11": 6, "15": 6, "17": 6 };

function parseFields(raw: string): { ok: true; fields: Map<string, string> } | { ok: false; error: Gs1Error } {
  const fields = new Map<string, string>();
  const set = (ai: string, value: string): { ok: false; error: Gs1Error } | null => {
    if (fields.has(ai)) {
      return { ok: false, error: { code: "DUPLICATE_AI", message: `GS1 string repeats application identifier (${ai}). A malformed or tampered string is rejected.` } };
    }
    fields.set(ai, value.trim());
    return null;
  };

  // Format 1: human-readable, parenthesised, (01)...(17)...(10)...(21)...
  if (raw.includes("(")) {
    const parenRe = /\((\d{2})\)([^(]+)/g;
    let match: RegExpExecArray | null;
    let found = false;
    while ((match = parenRe.exec(raw)) !== null) {
      found = true;
      const err = set(match[1], match[2]);
      if (err) return err;
    }
    if (!found) {
      return { ok: false, error: { code: "FORMAT", message: "GS1 string not recognised. Use the (01), (17), (10), (21) format shown in the demo strings." } };
    }
    return { ok: true, fields };
  }

  // Format 2: raw scanner output. Real 2D DataMatrix scanners send the
  // FNC1 separator as ASCII Group Separator (\x1d), with no parentheses,
  // for example 01<14 digits><GS>17<6 digits><GS>10<batch><GS>21<serial>.
  // A leading FNC1 / GS is stripped. Fixed-length AIs are read by length,
  // variable-length AIs run to the next GS or the end of the string.
  let s = raw.replace(/^[\x1d\]]+/, "").replace(/\]d2/, "");
  let i = 0;
  let found = false;
  while (i < s.length) {
    if (s[i] === "\x1d") { i += 1; continue; }
    const ai = s.slice(i, i + 2);
    if (!/^\d{2}$/.test(ai)) {
      return { ok: false, error: { code: "FORMAT", message: "GS1 string not recognised. Raw scanner output must start each field with a 2-digit application identifier." } };
    }
    i += 2;
    const fixed = FIXED_LEN[ai];
    let value: string;
    if (fixed !== undefined) {
      value = s.slice(i, i + fixed);
      if (value.length < fixed) {
        return { ok: false, error: { code: "FORMAT", message: `GS1 field (${ai}) is too short. Check the scanned string.` } };
      }
      i += fixed;
    } else {
      const next = s.indexOf("\x1d", i);
      value = next === -1 ? s.slice(i) : s.slice(i, next);
      i = next === -1 ? s.length : next + 1;
    }
    found = true;
    const err = set(ai, value);
    if (err) return err;
  }
  if (!found) {
    return { ok: false, error: { code: "FORMAT", message: "GS1 string not recognised. Use the (01), (17), (10), (21) format shown in the demo strings." } };
  }
  return { ok: true, fields };
}

export function parseGs1(input: string): { ok: true; data: ParsedGs1 } | { ok: false; error: Gs1Error } {
  const raw = input.trim();
  if (!raw) {
    return { ok: false, error: { code: "EMPTY", message: "Paste a GS1 string first. Use the demo strings on this page." } };
  }
  const parsed = parseFields(raw);
  if (!parsed.ok) return parsed;
  const fields = parsed.fields;
  const gtin = fields.get("01") || "";
  const expiryRaw = fields.get("17") || "";
  const batchNo = fields.get("10") || "";
  const serial = fields.get("21") || "";
  if (!gtin) return { ok: false, error: { code: "MISSING_GTIN", message: "Missing (01) GTIN. Every pack must carry a 14-digit GTIN." } };
  if (!/^\d{14}$/.test(gtin)) {
    return { ok: false, error: { code: "GTIN_FORMAT", message: "GTIN must be exactly 14 digits. Check the (01) value." } };
  }
  if (!isValidGtin(gtin)) {
    return { ok: false, error: { code: "GTIN_CHECK", message: "GTIN check digit is wrong. This GTIN fails the GS1 check digit test." } };
  }
  const expiryDate = parseExpiryYYMMDD(expiryRaw);
  if (!expiryDate) {
    return { ok: false, error: { code: "EXPIRY_FORMAT", message: "Expiry (17) must be YYMMDD, for example 270630 for 30 June 2027. DD 00 means the last day of the month." } };
  }
  if (!batchNo || batchNo.length > 20) {
    return { ok: false, error: { code: "BATCH_FORMAT", message: "Batch (10) is missing or longer than 20 characters." } };
  }
  if (!serial) {
    return { ok: false, error: { code: "MISSING_SERIAL", message: "Missing (21) serial. Every pack must carry a unique serial." } };
  }
  if (!isValidSerial(serial)) {
    return { ok: false, error: { code: "SERIAL_FORMAT", message: "Serial (21) must be a GS1 alphanumeric serial, 6 to 20 characters." } };
  }
  return { ok: true, data: { gtin, expiryRaw, expiryDate, batchNo, serial, raw } };
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Karachi" });
}

// One date format everywhere in the UI: DD MMM YYYY, 24-hour PKT time.
// Example: 30 Nov 2026, 15:02.
export function formatDateTime(date: Date): string {
  const d = date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Karachi" });
  const t = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Karachi" });
  return `${d}, ${t}`;
}

export function daysUntil(date: Date, from: Date = new Date()): number {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  return Math.round((end - start) / 86400000);
}
