import { NextRequest } from "next/server";
import { err, ok, requireRole } from "@/lib/route-helpers";
import { serverRecall } from "@/lib/server-store";

// POST /api/recalls. Auditor only. Recalls a batch and quarantines its
// remaining packs and serials. Returns the quarantine counts, the message,
// and the fresh state. A missing reason or batch is 400, an unknown batch
// is 404.
export async function POST(req: NextRequest) {
  const auth = await requireRole(req, "auditor");
  if ("error" in auth) return auth.error;
  const body = await req.json().catch(() => null);
  const batchNo = typeof body?.batchNo === "string" ? body.batchNo : "";
  const reason = typeof body?.reason === "string" ? body.reason : "";
  if (!batchNo.trim()) return err("A batch number is required.", 400);
  if (!reason.trim()) return err("A recall reason is required.", 400);
  const { ok: success, quarantined, packsQuarantined, message, state } = serverRecall(batchNo.trim(), reason.trim());
  if (!success) return err(message, 404);
  return ok({ quarantined, packsQuarantined, message, state }, 200);
}
