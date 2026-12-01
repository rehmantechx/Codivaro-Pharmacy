export interface Medicine {
  id: string;
  name: string;
  gtin: string;
  strength: string;
  form: string;
}

export interface Batch {
  id: string;
  medicineId: string;
  medicineName: string;
  gtin: string;
  batchNo: string;
  expiryDate: string;
  manufactureDate: string;
  quantity: number;
  remaining: number;
  supplier: string;
  status: "Active" | "Recalled" | "Quarantined" | "Expired";
  exempt: boolean;
}

export interface SerialRecord {
  serial: string;
  gtin: string;
  batchNo: string;
  medicineName: string;
  expiryDate: string;
  status: "Available" | "Used" | "Quarantined";
  dispensedAt: string | null;
  dispensedBy: string | null;
  dispensedById: string | null;
}

export interface AuditEntry {
  id: string;
  actorId: string | null;
  actorRole: string;
  action: string;
  serial: string | null;
  batchNo: string | null;
  reason: string;
  createdAt: string;
}

export const PHARMACY_NAME = "Al-Shifa Medical Store, Lahore";

export const MEDICINES: Medicine[] = [
  { id: "med-panadol", name: "Panadol Extra", gtin: "89640001234560", strength: "500mg", form: "Tablet" },
  { id: "med-augmentin", name: "Augmentin", gtin: "89640001234577", strength: "625mg", form: "Tablet" },
  { id: "med-risek", name: "Risek", gtin: "89640001234584", strength: "20mg", form: "Capsule" },
  { id: "med-flagyl", name: "Flagyl", gtin: "89640001234591", strength: "400mg", form: "Tablet" },
  { id: "med-brufen", name: "Brufen", gtin: "89640001234607", strength: "400mg", form: "Tablet" },
  { id: "med-arinac", name: "Arinac Forte", gtin: "89640001234614", strength: "400mg", form: "Tablet" },
];

export const INITIAL_BATCHES: Batch[] = [
  { id: "b-pan-2508", medicineId: "med-panadol", medicineName: "Panadol Extra", gtin: "89640001234560", batchNo: "PAN-2508", expiryDate: "2027-02-28", manufactureDate: "2025-11-20", quantity: 80, remaining: 80, supplier: "Haleon", status: "Active", exempt: false },
  { id: "b-pan-2601", medicineId: "med-panadol", medicineName: "Panadol Extra", gtin: "89640001234560", batchNo: "PAN-2601", expiryDate: "2027-06-30", manufactureDate: "2026-01-15", quantity: 120, remaining: 119, supplier: "Haleon", status: "Active", exempt: false },
  { id: "b-pan-2503", medicineId: "med-panadol", medicineName: "Panadol Extra", gtin: "89640001234560", batchNo: "PAN-2503", expiryDate: "2026-12-31", manufactureDate: "2026-08-20", quantity: 30, remaining: 30, supplier: "Haleon", status: "Active", exempt: true },
  { id: "b-aug-2512", medicineId: "med-augmentin", medicineName: "Augmentin", gtin: "89640001234577", batchNo: "AUG-2512", expiryDate: "2027-05-20", manufactureDate: "2026-02-10", quantity: 60, remaining: 60, supplier: "GSK Pakistan", status: "Active", exempt: false },
  { id: "b-aug-2605", medicineId: "med-augmentin", medicineName: "Augmentin", gtin: "89640001234577", batchNo: "AUG-2605", expiryDate: "2027-11-30", manufactureDate: "2026-08-05", quantity: 90, remaining: 90, supplier: "GSK Pakistan", status: "Active", exempt: false },
  { id: "b-rsk-2509", medicineId: "med-risek", medicineName: "Risek", gtin: "89640001234584", batchNo: "RSK-2509", expiryDate: "2026-10-15", manufactureDate: "2025-12-01", quantity: 50, remaining: 50, supplier: "Getz Pharma", status: "Expired", exempt: false },
  { id: "b-flg-2602", medicineId: "med-flagyl", medicineName: "Flagyl", gtin: "89640001234591", batchNo: "FLG-2602", expiryDate: "2027-02-28", manufactureDate: "2026-03-12", quantity: 70, remaining: 0, supplier: "Sanofi Pakistan", status: "Recalled", exempt: false },
  { id: "b-bru-2603", medicineId: "med-brufen", medicineName: "Brufen", gtin: "89640001234607", batchNo: "BRU-2603", expiryDate: "2027-04-15", manufactureDate: "2026-04-01", quantity: 100, remaining: 100, supplier: "Abbott Laboratories", status: "Active", exempt: false },
  { id: "b-arn-2604", medicineId: "med-arinac", medicineName: "Arinac Forte", gtin: "89640001234614", batchNo: "ARN-2604", expiryDate: "2027-08-31", manufactureDate: "2026-09-01", quantity: 40, remaining: 40, supplier: "Abbott Laboratories", status: "Active", exempt: false },
];

export const INITIAL_SERIALS: SerialRecord[] = [
  { serial: "A1B2C3D4E5F6", gtin: "89640001234560", batchNo: "PAN-2601", medicineName: "Panadol Extra", expiryDate: "2027-06-30", status: "Available", dispensedAt: null, dispensedBy: null, dispensedById: null },
  { serial: "A1B2C3D4E5F7", gtin: "89640001234560", batchNo: "PAN-2601", medicineName: "Panadol Extra", expiryDate: "2027-06-30", status: "Available", dispensedAt: null, dispensedBy: null, dispensedById: null },
  { serial: "C3D4E5F6A7B8", gtin: "89640001234560", batchNo: "PAN-2508", medicineName: "Panadol Extra", expiryDate: "2027-02-28", status: "Available", dispensedAt: null, dispensedBy: null, dispensedById: null },
  { serial: "D4E5F6A7B8C9", gtin: "89640001234560", batchNo: "PAN-2503", medicineName: "Panadol Extra", expiryDate: "2026-12-31", status: "Available", dispensedAt: null, dispensedBy: null, dispensedById: null },
  { serial: "B2C3D4E5F6A7", gtin: "89640001234577", batchNo: "AUG-2512", medicineName: "Augmentin", expiryDate: "2027-05-20", status: "Available", dispensedAt: null, dispensedBy: null, dispensedById: null },
  { serial: "B2C3D4E5F6A8", gtin: "89640001234577", batchNo: "AUG-2605", medicineName: "Augmentin", expiryDate: "2027-11-30", status: "Available", dispensedAt: null, dispensedBy: null, dispensedById: null },
  { serial: "E7F8A9B0C1D2", gtin: "89640001234584", batchNo: "RSK-2509", medicineName: "Risek", expiryDate: "2026-10-15", status: "Available", dispensedAt: null, dispensedBy: null, dispensedById: null },
  { serial: "F1A2B3C4D5E6", gtin: "89640001234591", batchNo: "FLG-2602", medicineName: "Flagyl", expiryDate: "2027-02-28", status: "Quarantined", dispensedAt: null, dispensedBy: null, dispensedById: null },
  { serial: "F1A2B3C4D5E7", gtin: "89640001234591", batchNo: "FLG-2602", medicineName: "Flagyl", expiryDate: "2027-02-28", status: "Quarantined", dispensedAt: null, dispensedBy: null, dispensedById: null },
  { serial: "A9B8C7D6E5F4", gtin: "89640001234607", batchNo: "BRU-2603", medicineName: "Brufen", expiryDate: "2027-04-15", status: "Available", dispensedAt: null, dispensedBy: null, dispensedById: null },
  { serial: "C1D2E3F4A5B6", gtin: "89640001234614", batchNo: "ARN-2604", medicineName: "Arinac Forte", expiryDate: "2027-08-31", status: "Available", dispensedAt: null, dispensedBy: null, dispensedById: null },
  { serial: "9A8B7C6D5E4F", gtin: "89640001234560", batchNo: "PAN-2601", medicineName: "Panadol Extra", expiryDate: "2027-06-30", status: "Used", dispensedAt: "2026-11-30T10:15:00", dispensedBy: "Pharmacist", dispensedById: "demo-pharmacist" },
];

export const INITIAL_AUDIT: AuditEntry[] = [
  { id: "a4", actorId: "demo-pharmacist", actorRole: "Pharmacist", action: "BLOCKED_DUPLICATE", serial: "9A8B7C6D5E4F", batchNo: "PAN-2601", reason: "DUPLICATE, serial already dispensed 30 Nov 2026 at 10:15", createdAt: "2026-11-30T15:02:00" },
  { id: "a3", actorId: "demo-auditor", actorRole: "Medical Auditor", action: "RECALL_RUN", serial: null, batchNo: "FLG-2602", reason: "Recall, quality complaint from supplier, 70 packs quarantined, 2 serials quarantined", createdAt: "2026-11-30T14:40:00" },
  { id: "a2", actorId: "demo-pharmacist", actorRole: "Pharmacist", action: "DISPENSED", serial: "9A8B7C6D5E4F", batchNo: "PAN-2601", reason: "Panadol Extra dispensed, serial marked Used", createdAt: "2026-11-30T10:15:00" },
  { id: "a1", actorId: "demo-pharmacist", actorRole: "Pharmacist", action: "BATCH_REGISTERED", serial: null, batchNo: "PAN-2601", reason: "Batch registered, 120 packs, expiry 30 Jun 2027", createdAt: "2026-11-28T09:12:00" },
];

export const DEMO_STRINGS: { label: string; gs1: string; expected: string }[] = [
  { label: "Panadol Extra, valid pack, FEFO first", gs1: "(01)89640001234560(17)261231(10)PAN-2503(21)D4E5F6A7B8C9", expected: "Dispenses, exempt batch, earliest expiry first" },
  { label: "Panadol Extra, later batch, FEFO block", gs1: "(01)89640001234560(17)270630(10)PAN-2601(21)A1B2C3D4E5F6", expected: "Blocked, FEFO, pull PAN-2503 first" },
  { label: "Panadol Extra, same serial again", gs1: "(01)89640001234560(17)261231(10)PAN-2503(21)D4E5F6A7B8C9", expected: "Blocked, DUPLICATE" },
  { label: "Risek, expired pack", gs1: "(01)89640001234584(17)261015(10)RSK-2509(21)E7F8A9B0C1D2", expected: "Blocked, EXPIRED" },
  { label: "Flagyl, recalled batch", gs1: "(01)89640001234591(17)270228(10)FLG-2602(21)F1A2B3C4D5E6", expected: "Blocked, RECALLED" },
  { label: "Augmentin, FEFO demo", gs1: "(01)89640001234577(17)270520(10)AUG-2512(21)B2C3D4E5F6A7", expected: "Dispenses from the earliest-expiry batch first" },
];
