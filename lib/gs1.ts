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

export function isValidSerial(serial: string): boolean {
  return /^[0-9A-Fa-f]{12,20}$/.test(serial);
}

export function parseExpiryYYMMDD(raw: string): Date | null {
  if (!/^\d{6}$/.test(raw)) return null;
  const yy = parseInt(raw.slice(0, 2), 10);
  const mm = parseInt(raw.slice(2, 4), 10);
  const dd = parseInt(raw.slice(4, 6), 10);
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  const date = new Date(2000 + yy, mm - 1, dd);
  if (date.getMonth() !== mm - 1 || date.getDate() !== dd) return null;
  return date;
}

export function parseGs1(input: string): { ok: true; data: ParsedGs1 } | { ok: false; error: Gs1Error } {
  const raw = input.trim();
  if (!raw) {
    return { ok: false, error: { code: "EMPTY", message: "Paste a GS1 string first. Use the demo strings on this page." } };
  }
  const fields = new Map<string, string>();
  const parenRe = /\((\d{2})\)([^(]+)/g;
  let match: RegExpExecArray | null;
  let found = false;
  while ((match = parenRe.exec(raw)) !== null) {
    found = true;
    fields.set(match[1], match[2].trim());
  }
  if (!found) {
    return { ok: false, error: { code: "FORMAT", message: "GS1 string not recognised. Use the (01), (17), (10), (21) format shown in the demo strings." } };
  }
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
    return { ok: false, error: { code: "EXPIRY_FORMAT", message: "Expiry (17) must be YYMMDD, for example 270630 for 30 June 2027." } };
  }
  if (!batchNo || batchNo.length > 20) {
    return { ok: false, error: { code: "BATCH_FORMAT", message: "Batch (10) is missing or longer than 20 characters." } };
  }
  if (!serial) {
    return { ok: false, error: { code: "MISSING_SERIAL", message: "Missing (21) serial. Every pack must carry a unique serial." } };
  }
  if (!isValidSerial(serial)) {
    return { ok: false, error: { code: "SERIAL_FORMAT", message: "Serial (21) must be randomised hexadecimal, 12 to 20 characters." } };
  }
  return { ok: true, data: { gtin, expiryRaw, expiryDate, batchNo, serial, raw } };
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function daysUntil(date: Date, from: Date = new Date()): number {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  return Math.round((end - start) / 86400000);
}
