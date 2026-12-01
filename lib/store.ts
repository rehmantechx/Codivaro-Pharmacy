import { INITIAL_AUDIT, INITIAL_BATCHES, INITIAL_SERIALS, type AuditEntry, type Batch, type SerialRecord } from "./demo-data";
import { dateKey, parseExpiryYYMMDD, parseGs1, todayPKT } from "./gs1";

const STATE_KEY = "codivaro-day1-state-v1";

// Day 1 store. This is demo data in the browser, and the code is honest
// about that: there is no live backend on Day 1. Every rule below is
// enforced here in the same order it will be enforced on Day 2 in a
// Postgres function inside one transaction, with SELECT ... FOR UPDATE
// row locks, a CHECK (quantity_remaining >= 0) constraint, and RLS.
// See ARCHITECTURE.md for the Day 2 SQL.
export interface StoreState {
  batches: Batch[];
  serials: SerialRecord[];
  audit: AuditEntry[];
}

export type DispenseResult =
  | { ok: true; serial: SerialRecord; batch: Batch; message: string }
  | { ok: false; code: string; message: string; firstDispense?: SerialRecord; suggestedBatch?: Batch };

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function loadState(): StoreState {
  if (typeof window === "undefined") {
    return sortAuditDesc({ batches: clone(INITIAL_BATCHES), serials: clone(INITIAL_SERIALS), audit: clone(INITIAL_AUDIT) });
  }
  try {
    const raw = window.localStorage.getItem(STATE_KEY);
    if (!raw) {
      const fresh: StoreState = { batches: clone(INITIAL_BATCHES), serials: clone(INITIAL_SERIALS), audit: clone(INITIAL_AUDIT) };
      window.localStorage.setItem(STATE_KEY, JSON.stringify(fresh));
      return sortAuditDesc(fresh);
    }
    return sortAuditDesc(JSON.parse(raw) as StoreState);
  } catch {
    return sortAuditDesc({ batches: clone(INITIAL_BATCHES), serials: clone(INITIAL_SERIALS), audit: clone(INITIAL_AUDIT) });
  }
}

// The audit log is always newest first. Sorting here, on every load, is
// the one place that guarantees it, whatever order the seeds were written in.
function sortAuditDesc(state: StoreState): StoreState {
  state.audit.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return state;
}

export function saveState(state: StoreState): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

export function resetState(): StoreState {
  const fresh: StoreState = { batches: clone(INITIAL_BATCHES), serials: clone(INITIAL_SERIALS), audit: clone(INITIAL_AUDIT) };
  if (typeof window !== "undefined") window.localStorage.setItem(STATE_KEY, JSON.stringify(fresh));
  return fresh;
}

const DEMO_ACTOR_ID: Record<string, string> = {
  Pharmacist: "demo-pharmacist",
  "Medical Auditor": "demo-auditor",
};

export function addAudit(state: StoreState, entry: Omit<AuditEntry, "id" | "createdAt" | "actorId">): void {
  state.audit.unshift({
    id: `a-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    createdAt: new Date().toISOString(),
    actorId: DEMO_ACTOR_ID[entry.actorRole] || null,
    ...entry,
  });
}

function randomHexSerial(existing: Set<string>): string {
  const hex = "0123456789ABCDEF";
  let serial = "";
  do {
    serial = "";
    for (let i = 0; i < 12; i++) serial += hex[Math.floor(Math.random() * 16)];
  } while (existing.has(serial));
  existing.add(serial);
  return serial;
}

export function dispenseByGs1(state: StoreState, input: string): DispenseResult {
  const parsed = parseGs1(input);
  if (!parsed.ok) {
    addAudit(state, { actorRole: "Pharmacist", action: "BLOCKED_FORMAT", serial: null, batchNo: null, reason: parsed.error.message });
    return { ok: false, code: parsed.error.code, message: parsed.error.message };
  }
  const { gtin, batchNo, serial } = parsed.data;
  const batch = state.batches.find((b) => b.batchNo === batchNo);
  if (!batch) {
    addAudit(state, { actorRole: "Pharmacist", action: "BLOCKED_UNKNOWN", serial, batchNo, reason: `Batch ${batchNo} is not registered in this pharmacy.` });
    return { ok: false, code: "UNKNOWN_BATCH", message: `Batch ${batchNo} is not registered in this pharmacy.` };
  }
  if (batch.gtin !== gtin) {
    addAudit(state, { actorRole: "Pharmacist", action: "BLOCKED_GTIN", serial, batchNo, reason: "GTIN does not match the batch. The pack does not belong to this batch." });
    return { ok: false, code: "GTIN_MISMATCH", message: "GTIN does not match the batch. The pack does not belong to this batch." };
  }
  // Recalled and quarantined stock is blocked even for exempt batches.
  // Exempt means a pre-9 Oct 2026 batch is legal, not that it is safe.
  if (batch.status === "Recalled" || batch.status === "Quarantined") {
    addAudit(state, { actorRole: "Pharmacist", action: "BLOCKED_RECALLED", serial, batchNo, reason: `Batch ${batchNo} is recalled. Dispensing is blocked.` });
    return { ok: false, code: "RECALLED", message: `Batch ${batchNo} is recalled. Dispensing is blocked.` };
  }
  if (batch.status === "Expired") {
    addAudit(state, { actorRole: "Pharmacist", action: "BLOCKED_EXPIRED", serial, batchNo, reason: `Batch ${batchNo} is expired. Dispensing is blocked.` });
    return { ok: false, code: "EXPIRED", message: `Batch ${batchNo} is expired. Dispensing is blocked.` };
  }
  const record = state.serials.find((s) => s.serial.toUpperCase() === serial.toUpperCase());
  // Cross-batch serial spoofing: a serial is only valid for the batch and
  // GTIN it was registered under. A valid serial from Medicine A paired
  // with Medicine B's batch must never mark A's serial Used or touch B's stock.
  if (record && (record.batchNo !== batchNo || record.gtin !== gtin)) {
    addAudit(state, { actorRole: "Pharmacist", action: "BLOCKED_MISMATCH", serial, batchNo, reason: `Serial ${serial} belongs to batch ${record.batchNo}, not ${batchNo}. Possible forged label, do not dispense.` });
    return { ok: false, code: "SERIAL_BATCH_MISMATCH", message: `Serial ${serial} belongs to batch ${record.batchNo}, not ${batchNo}. Possible forged label, do not dispense.` };
  }
  // The scanned expiry must match the batch expiry on record. A reprinted
  // label with a fake future (17) date does not pass this check.
  const expiry = parseExpiryYYMMDD(parsed.data.expiryRaw);
  if (expiry && dateKey(expiry) !== batch.expiryDate) {
    addAudit(state, { actorRole: "Pharmacist", action: "BLOCKED_EXPIRY_MISMATCH", serial, batchNo, reason: `Scanned expiry ${dateKey(expiry)} does not match batch ${batchNo} expiry ${batch.expiryDate}. Possible reprinted label, do not dispense.` });
    return { ok: false, code: "EXPIRY_MISMATCH", message: `Scanned expiry ${dateKey(expiry)} does not match batch ${batchNo} expiry ${batch.expiryDate}. Possible reprinted label, do not dispense.` };
  }
  // Expiry is evaluated in Pakistan time (Asia/Karachi), not server UTC.
  const today = todayPKT();
  if (expiry && expiry < today) {
    addAudit(state, { actorRole: "Pharmacist", action: "BLOCKED_EXPIRED", serial, batchNo, reason: `EXPIRED, pack expired on ${expiry.toLocaleDateString("en-GB", { timeZone: "Asia/Karachi" })}. Dispensing is blocked.` });
    return { ok: false, code: "EXPIRED", message: `EXPIRED, this pack expired on ${expiry.toLocaleDateString("en-GB", { timeZone: "Asia/Karachi" })}. Dispensing is blocked.` };
  }
  if (record && record.status === "Used") {
    addAudit(state, { actorRole: "Pharmacist", action: "BLOCKED_DUPLICATE", serial, batchNo, reason: `DUPLICATE, serial already dispensed${record.dispensedAt ? ` on ${new Date(record.dispensedAt).toLocaleString("en-GB", { timeZone: "Asia/Karachi" })}` : ""}. Possible counterfeit, do not dispense.` });
    return { ok: false, code: "DUPLICATE", message: `DUPLICATE, this serial was already dispensed${record.dispensedAt ? ` on ${new Date(record.dispensedAt).toLocaleString("en-GB", { timeZone: "Asia/Karachi" })}` : ""}. Possible counterfeit, do not dispense.`, firstDispense: record };
  }
  if (record && record.status === "Quarantined") {
    addAudit(state, { actorRole: "Pharmacist", action: "BLOCKED_RECALLED", serial, batchNo, reason: `Serial ${serial} is quarantined. Dispensing is blocked.` });
    return { ok: false, code: "QUARANTINED", message: `Serial ${serial} is quarantined. Dispensing is blocked.` };
  }
  if (!record) {
    addAudit(state, { actorRole: "Pharmacist", action: "BLOCKED_UNKNOWN", serial, batchNo, reason: `Serial ${serial} is not in the pharmacy registry. Do not dispense.` });
    return { ok: false, code: "UNKNOWN_SERIAL", message: `Serial ${serial} is not in the pharmacy registry. Do not dispense.` };
  }
  // Stock is never silently clamped to zero. Day 2 enforces this with a
  // CHECK (quantity_remaining >= 0) constraint inside the transaction.
  if (batch.remaining <= 0) {
    addAudit(state, { actorRole: "Pharmacist", action: "BLOCKED_OUT_OF_STOCK", serial, batchNo, reason: `Batch ${batchNo} has no stock left. Dispensing is blocked.` });
    return { ok: false, code: "OUT_OF_STOCK", message: `Batch ${batchNo} has no stock left. Dispensing is blocked.` };
  }
  // FEFO is enforced, not advisory. If an earlier-expiring eligible batch
  // of the same medicine still has stock, this dispense is blocked and the
  // pharmacist is told exactly which batch to pull first.
  const first = fefoSuggestion(state, batch.medicineId);
  if (first && first.batchNo !== batchNo) {
    addAudit(state, { actorRole: "Pharmacist", action: "BLOCKED_FEFO", serial, batchNo, reason: `FEFO, pull batch ${first.batchNo} first, expiry ${first.expiryDate}, ${first.remaining} packs left. Dispensing from ${batchNo} is blocked.` });
    return { ok: false, code: "FEFO", message: `FEFO, pull batch ${first.batchNo} first, expiry ${first.expiryDate}, ${first.remaining} packs left.`, suggestedBatch: first };
  }
  record.status = "Used";
  record.dispensedAt = new Date().toISOString();
  record.dispensedBy = "Pharmacist";
  record.dispensedById = "demo-pharmacist";
  batch.remaining = batch.remaining - 1;
  addAudit(state, { actorRole: "Pharmacist", action: "DISPENSED", serial, batchNo, reason: `${record.medicineName} dispensed, serial marked Used` });
  return { ok: true, serial: record, batch, message: `${record.medicineName}, batch ${batchNo}, dispensed. Serial is now Used.` };
}

export function fefoSuggestion(state: StoreState, medicineId: string): Batch | null {
  const today = todayPKT();
  const eligible = state.batches
    .filter((b) => b.medicineId === medicineId && b.status === "Active" && b.remaining > 0 && new Date(b.expiryDate) >= today)
    .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());
  return eligible[0] || null;
}

// Blocked-serial breakdown for the Overview card. The three buckets are
// mutually exclusive by construction, so quarantined + expired + recalled
// always equals blocked, never more, never less:
// - Quarantined: the serial itself is quarantined.
// - Expired: the serial is not quarantined, but its batch is Expired.
// - Recalled: the serial is not quarantined, but its batch is Recalled.
export interface BlockedBreakdown {
  blocked: number;
  quarantined: number;
  expired: number;
  recalled: number;
}

export function blockedSerialBreakdown(state: StoreState): BlockedBreakdown {
  const batchByNo = new Map(state.batches.map((b) => [b.batchNo, b]));
  const blocked = state.serials.filter((s) => {
    const batch = batchByNo.get(s.batchNo);
    return s.status === "Quarantined" || batch?.status === "Expired" || batch?.status === "Recalled";
  });
  const quarantined = blocked.filter((s) => s.status === "Quarantined").length;
  const expired = blocked.filter((s) => s.status !== "Quarantined" && batchByNo.get(s.batchNo)?.status === "Expired").length;
  const recalled = blocked.filter((s) => s.status !== "Quarantined" && batchByNo.get(s.batchNo)?.status === "Recalled").length;
  return { blocked: blocked.length, quarantined, expired, recalled };
}

export function recallBatch(state: StoreState, batchNo: string, reason: string): { ok: boolean; quarantined: number; packsQuarantined: number; message: string } {
  const batch = state.batches.find((b) => b.batchNo === batchNo);
  if (!batch) return { ok: false, quarantined: 0, packsQuarantined: 0, message: `Batch ${batchNo} was not found.` };
  if (batch.status === "Recalled") return { ok: false, quarantined: 0, packsQuarantined: 0, message: `Batch ${batchNo} is already recalled.` };
  // A recall quarantines the whole batch, not only the serials tracked in
  // this registry. Every remaining pack is pulled from the shelf, so a
  // recall on a batch with stock left never reports 0 quarantined.
  let quarantined = 0;
  for (const serial of state.serials) {
    if (serial.batchNo === batchNo && serial.status === "Available") {
      serial.status = "Quarantined";
      quarantined += 1;
    }
  }
  const packsQuarantined = batch.remaining;
  batch.remaining = 0;
  batch.status = "Recalled";
  // The message leads with the packs, because that is what a recall pulls
  // from the shelf. Tracked serials are mentioned only when there are any,
  // so a recall never reads "0 serials quarantined" as its headline.
  const serialPart = quarantined > 0 ? `, ${quarantined} serials quarantined` : "";
  addAudit(state, { actorRole: "Medical Auditor", action: "RECALL_RUN", serial: null, batchNo, reason: `Recall, ${reason}, ${packsQuarantined} packs quarantined${serialPart}` });
  return { ok: true, quarantined, packsQuarantined, message: `Batch ${batchNo} recalled, ${packsQuarantined} remaining packs quarantined${serialPart}.` };
}

// Batch registration is atomic in effect: the batch and its serials are
// created together, so a newly registered batch can actually be scanned
// and dispensed. A duplicate batch number is rejected here as well as in
// the API layer. Day 2 does the same in one Postgres transaction, with a
// unique constraint on batch number and generated serial codes.
export function registerBatch(state: StoreState, batch: Batch): { ok: boolean; message: string; serialsCreated: number } {
  if (state.batches.some((b) => b.batchNo === batch.batchNo)) {
    return { ok: false, message: `Batch ${batch.batchNo} is already registered.`, serialsCreated: 0 };
  }
  if (batch.quantity <= 0 || batch.remaining <= 0) {
    return { ok: false, message: "Quantity must be above zero.", serialsCreated: 0 };
  }
  state.batches.unshift(batch);
  const existing = new Set(state.serials.map((s) => s.serial.toUpperCase()));
  let created = 0;
  for (let i = 0; i < batch.quantity; i++) {
    const serial = randomHexSerial(existing);
    state.serials.push({
      serial,
      gtin: batch.gtin,
      batchNo: batch.batchNo,
      medicineName: batch.medicineName,
      expiryDate: batch.expiryDate,
      status: "Available",
      dispensedAt: null,
      dispensedBy: null,
      dispensedById: null,
    });
    created += 1;
  }
  addAudit(state, { actorRole: "Pharmacist", action: "BATCH_REGISTERED", serial: null, batchNo: batch.batchNo, reason: `Batch registered, ${batch.quantity} packs, ${created} serials provisioned, expiry ${new Date(batch.expiryDate).toLocaleDateString("en-GB", { timeZone: "Asia/Karachi" })}` });
  return { ok: true, message: `Batch ${batch.batchNo} registered, ${created} serials provisioned.`, serialsCreated: created };
}
