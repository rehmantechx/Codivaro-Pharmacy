import { NextRequest } from "next/server";
import { err, ok, requireAnyRole } from "@/lib/route-helpers";
import { snapshotServerState, setServerState } from "@/lib/server-store";
import type { StoreState } from "@/lib/store";

// GET /api/state. Returns the current server store snapshot. Any signed-in
// role may read it; the proxy enforces the session, this route enforces it
// again so a direct call without a cookie still gets 401.
export async function GET(req: NextRequest) {
  const auth = await requireAnyRole(req);
  if ("error" in auth) return auth.error;
  return ok(snapshotServerState(), 200);
}

// POST /api/state. Re-syncs the server store from a full state snapshot.
// Used by the client when its mirrored state is newer than the server copy
// (Vercel serverless gives each function its own copy). Day 2 removes this:
// Neon is the single shared store.
export async function POST(req: NextRequest) {
  const auth = await requireAnyRole(req);
  if ("error" in auth) return auth.error;
  const body = await req.json().catch(() => null);
  const state = body?.state as StoreState | undefined;
  if (!state || !Array.isArray(state.batches) || !Array.isArray(state.serials) || !Array.isArray(state.audit)) {
    return err("A full state snapshot is required.", 400);
  }
  return ok(setServerState(state), 200);
}
