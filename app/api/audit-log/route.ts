import { NextRequest } from "next/server";
import { ok, requireRole } from "@/lib/route-helpers";
import { getServerState } from "@/lib/server-store";

// GET /api/audit-log?q=.... Auditor only. Returns the immutable audit log,
// newest first, optionally filtered by a query that matches a serial or a
// batch number (case-insensitive).
export async function GET(req: NextRequest) {
  const auth = await requireRole(req, "auditor");
  if ("error" in auth) return auth.error;
  const q = (req.nextUrl.searchParams.get("q") || "").trim().toUpperCase();
  const audit = getServerState().audit;
  const entries = q
    ? audit.filter(
        (e) =>
          (e.serial || "").toUpperCase().includes(q) ||
          (e.batchNo || "").toUpperCase().includes(q)
      )
    : audit;
  return ok(entries, 200);
}
