import { NextRequest } from "next/server";
import { ok, requireAnyRole } from "@/lib/route-helpers";
import { resetServerState } from "@/lib/server-store";

// POST /api/state/reset. Resets the server store to the clean seed data.
// Any signed-in role may reset the demo.
export async function POST(req: NextRequest) {
  const auth = await requireAnyRole(req);
  if ("error" in auth) return auth.error;
  return ok({ reset: true, state: resetServerState() }, 200);
}
