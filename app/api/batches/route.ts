import { NextRequest } from "next/server";
import { err, ok, requireRole } from "@/lib/route-helpers";
import { serverRegister } from "@/lib/server-store";
import type { Batch } from "@/lib/demo-data";

// POST /api/batches. Pharmacist only. Registers a new batch. Returns 201
// with the batch and the fresh state. A duplicate batch number is a 409
// Conflict. Missing batch number, supplier, or a quantity above zero is 400.
export async function POST(req: NextRequest) {
  const auth = await requireRole(req, "pharmacist");
  if ("error" in auth) return auth.error;
  const body = await req.json().catch(() => null);
  const batch = body?.batch as Batch | undefined;
  if (!batch || typeof batch.batchNo !== "string" || !batch.batchNo.trim()) {
    return err("A batch number is required.", 400);
  }
  if (typeof batch.supplier !== "string" || !batch.supplier.trim()) {
    return err("A supplier is required.", 400);
  }
  if (typeof batch.quantity !== "number" || batch.quantity <= 0) {
    return err("A quantity above zero is required.", 400);
  }
  if (typeof batch.gtin !== "string" || !batch.gtin.trim() || typeof batch.expiryDate !== "string" || !batch.expiryDate.trim() || typeof batch.manufactureDate !== "string" || !batch.manufactureDate.trim()) {
    return err("GTIN, expiry date, and manufacture date are required.", 400);
  }
  const { ok: success, message, state } = serverRegister(batch);
  if (!success) return err(message, 409);
  return ok({ batch, state }, 201);
}
