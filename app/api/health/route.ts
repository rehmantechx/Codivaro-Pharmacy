import { NextResponse } from "next/server";
import { INITIAL_AUDIT, INITIAL_BATCHES, INITIAL_SERIALS } from "@/lib/demo-data";

// GET /api/health. Day 1: honest demo status, no live backend is claimed.
// The demo store is seeded data, the audit log is append-only in the demo,
// and there is no live Postgres yet. Day 2 wires this same endpoint to the
// live Neon Postgres database: real latency, RLS and immutability trigger
// status, and live row counts. See ARCHITECTURE.md.
export async function GET() {
  const started = Date.now();
  const counts = {
    batches: INITIAL_BATCHES.length,
    serials: INITIAL_SERIALS.length,
    auditEntries: INITIAL_AUDIT.length,
  };
  return NextResponse.json(
    {
      status: "demo",
      backend: "demo-store",
      livePostgres: false,
      message: "Day 1 demo. No live database is connected yet. Day 2 connects Neon Postgres.",
      latencyMs: Date.now() - started,
      rowCounts: counts,
      rls: "not-connected-day1",
      auditImmutability: "demo-append-only",
      checkedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
