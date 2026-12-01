import { NextRequest } from "next/server";
import { MEDICINES } from "@/lib/demo-data";
import { err, ok, requireRole } from "@/lib/route-helpers";
import { serverFefo } from "@/lib/server-store";

// GET /api/fefo?medicineId=... or ?gtin=.... Pharmacist only. Returns the
// FEFO-first batch for the medicine, or null when no eligible batch exists.
export async function GET(req: NextRequest) {
  const auth = await requireRole(req, "pharmacist");
  if ("error" in auth) return auth.error;
  const params = req.nextUrl.searchParams;
  let medicineId = params.get("medicineId") || "";
  const gtin = params.get("gtin") || "";
  if (!medicineId && gtin) {
    const med = MEDICINES.find((m) => m.gtin === gtin);
    if (med) medicineId = med.id;
  }
  if (!medicineId) return err("medicineId or gtin is required.", 400);
  return ok(serverFefo(medicineId), 200);
}
