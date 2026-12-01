import { NextRequest } from "next/server";
import { ok, sessionRole } from "@/lib/route-helpers";

// GET /api/auth/session. Returns the verified role from the signed session
// cookie, or null when there is no session. This is the only source of
// truth for the role; localStorage is never trusted.
export async function GET(req: NextRequest) {
  const role = await sessionRole(req);
  return ok({ role }, 200);
}
