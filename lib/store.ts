import { INITIAL_AUDIT, INITIAL_BATCHES, INITIAL_SERIALS, type AuditEntry, type Batch, type SerialRecord } from "./demo-data";
import { parseGs1, parseExpiryYYMMDD } from "./gs1";

const STATE_KEY = "codivaro-day1-state-v1";

export interface StoreState {
  batches: Batch[];
  serials: SerialRecord[];
  audit: AuditEntry[];
}

export type DispenseResult =
  | { ok: true; serial: SerialRecord; batch: Batch; message: string }
  | { ok: false; code: string; message: string; firstDispense?: SerialRecord };

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function loadState(): StoreState {
  if (typeof window === "undefined") {
    return { batches: clone(INITIAL_BATCHES), serials: clone(INITIAL_SERIALS), audit: clone(INITIAL_AUDIT) };
  }
  try {
    const raw = window.localStorage.getItem(STATE_KEY);
    if (!raw) {
      const fresh: StoreState = { batches: clone(INITIAL_BATCHES), serials: clone(INITIAL_SERIALS), audit: clone(INITIAL_AUDIT) };
      window.localStorage.setItem(STATE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    return JSON.parse(raw) as StoreState;
  } catch {
    return { batches: clone(INITIAL_BATCHES), serials: clone(INITIAL_SERIALS), audit: clone(INITIAL_AUDIT) };
  }
}

export function saveState(state: StoreState): void {
  window.localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

export function resetState(): StoreState {
  const fresh: StoreState = { batches: clone(INITIAL_BATCHES), serials: clone(INITIAL_SERIALS), audit: clone(INITIAL_AUDIT) };
  if (typeof window !== "undefined") window.localStorage.setItem(STATE_KEY, JSON.stringify(fresh));
  return fresh;
}

export function addAudit(state: StoreState, entry: Omit<AuditEntry, "id" | "createdAt">): void {
  state.audit.unshift({
    id: `a-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    createdAt: new Date().toISOString(),
    ...entry,
  });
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
  if (batch.status === "Recalled" || batch.status === "Quarantined") {
    addAudit(state, { actorRole: "Pharmacist", action: "BLOCKED_RECALLED", serial, batchNo, reason: `Batch ${batchNo} is recalled. Dispensing is blocked.` });
    return { ok: false, code: "RECALLED", message: `Batch ${batchNo} is recalled. Dispensing is blocked.` };
  }
  const record = state.serials.find((s) => s.serial.toUpperCase() === serial.toUpperCase());
  if (record && record.status === "Used") {
    addAudit(state, { actorRole: "Pharmacist", action: "BLOCKED_DUPLICATE", serial, batchNo, reason: `DUPLICATE, serial already dispensed${record.dispensedAt ? ` on ${new Date(record.dispensedAt).toLocaleString("en-GB")}` : ""}. Possible counterfeit, do not dispense.` });
    return { ok: false, code: "DUPLICATE", message: `DUPLICATE, this serial was already dispensed${record.dispensedAt ? ` on ${new Date(record.dispensedAt).toLocaleString("en-GB")}` : ""}. Possible counterfeit, do not dispense.`, firstDispense: record };
  }
  if (record && record.status === "Quarantined") {
    addAudit(state, { actorRole: "Pharmacist", action: "BLOCKED_RECALLED", serial, batchNo, reason: `Serial ${serial} is quarantined. Dispensing is blocked.` });
    return { ok: false, code: "QUARANTINED", message: `Serial ${serial} is quarantined. Dispensing is blocked.` };
  }
  const expiry = parseExpiryYYMMDD(parsed.data.expiryRaw);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (expiry && expiry < today) {
    addAudit(state, { actorRole: "Pharmacist", action: "BLOCKED_EXPIRED", serial, batchNo, reason: `EXPIRED, pack expired on ${expiry.toLocaleDateString("en-GB")}. Dispensing is blocked.` });
    return { ok: false, code: "EXPIRED", message: `EXPIRED, this pack expired on ${expiry.toLocaleDateString("en-GB")}. Dispensing is blocked.` };
  }
  if (!record) {
    addAudit(state, { actorRole: "Pharmacist", action: "BLOCKED_UNKNOWN", serial, batchNo, reason: `Serial ${serial} is not in the pharmacy registry. Do not dispense.` });
    return { ok: false, code: "UNKNOWN_SERIAL", message: `Serial ${serial} is not in the pharmacy registry. Do not dispense.` };
  }
  record.status = "Used";
  record.dispensedAt = new Date().toISOString();
  record.dispensedBy = "Pharmacist";
  batch.remaining = Math.max(0, batch.remaining - 1);
  addAudit(state, { actorRole: "Pharmacist", action: "DISPENSED", serial, batchNo, reason: `${record.medicineName} dispensed, serial marked Used` });
  return { ok: true, serial: record, batch, message: `${record.medicineName}, batch ${batchNo}, dispensed. Serial is now Used.` };
}

export function fefoSuggestion(state: StoreState, medicineId: string): Batch | null {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const eligible = state.batches
    .filter((b) => b.medicineId === medicineId && b.status === "Active" && b.remaining > 0 && new Date(b.expiryDate) >= today)
    .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());
  return eligible[0] || null;
}

export function recallBatch(state: StoreState, batchNo: string, reason: string): { ok: boolean; quarantined: number; message: string } {
  const batch = state.batches.find((b) => b.batchNo === batchNo);
  if (!batch) return { ok: false, quarantined: 0, message: `Batch ${batchNo} was not found.` };
  if (batch.status === "Recalled") return { ok: false, quarantined: 0, message: `Batch ${batchNo} is already recalled.` };
  let quarantined = 0;
  for (const serial of state.serials) {
    if (serial.batchNo === batchNo && serial.status === "Available") {
      serial.status = "Quarantined";
      quarantined += 1;
    }
  }
  batch.status = "Recalled";
  addAudit(state, { actorRole: "Medical Auditor", action: "RECALL_RUN", serial: null, batchNo, reason: `Recall, ${reason}, ${quarantined} serials quarantined` });
  return { ok: true, quarantined, message: `Batch ${batchNo} recalled. ${quarantined} serials quarantined.` };
}

export function registerBatch(state: StoreState, batch: Batch): void {
  state.batches.unshift(batch);
  addAudit(state, { actorRole: "Pharmacist", action: "BATCH_REGISTERED", serial: null, batchNo: batch.batchNo, reason: `Batch registered, ${batch.quantity} packs, expiry ${new Date(batch.expiryDate).toLocaleDateString("en-GB")}` });
}
