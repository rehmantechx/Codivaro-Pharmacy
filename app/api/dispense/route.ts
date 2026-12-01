import { NextRequest } from "next/server";
import { err, ok, requireRole } from "@/lib/route-helpers";
import { serverDispense } from "@/lib/server-store";

// POST /api/dispense. Pharmacist only. Validates the GS1 string, runs the
// FEFO, duplicate, expiry and recall checks, and returns the result plus
// the fresh state. Business blocks (duplicate, expired, recalled, FEFO)
// are returned as 200 with result.ok false, because the page needs the
// result code and the fresh state to render the block. Malformed input is
// 400, missing session 401, wrong role 403.
export async function POST(req: NextRequest) {
  const auth = await requireRole(req, "pharmacist");
  if ("error" in auth) return auth.error;
  const body = await req.json().catch(() => null);
  const gs1 = typeof body?.gs1 === "string" ? body.gs1 : "";
  if (!gs1.trim()) return err("A GS1 DataMatrix string is required.", 400);
  const { result, state } = serverDispense(gs1);
  return ok({ result, state }, 200);
}
