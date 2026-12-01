import { NextRequest, NextResponse } from "next/server";
import type { Role } from "./auth";
import { SESSION_COOKIE, verifySession } from "./session";

function requestId(): string {
  return `req-${Date.now().toString(36)}-${Math.floor(Math.random() * 1000)}`;
}

const noStore = { "Cache-Control": "no-store" };

// Every API route returns the same ApiResult shape the pages already
// consume: { ok, data, error, requestId }, with a real HTTP status.
export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(
    { ok: true, data, error: null, requestId: requestId() },
    { status, headers: noStore }
  );
}

export function err(error: string, status: number): NextResponse {
  return NextResponse.json(
    { ok: false, data: null, error, requestId: requestId() },
    { status, headers: noStore }
  );
}

export async function sessionRole(req: NextRequest): Promise<Role | null> {
  const cookie = req.cookies.get(SESSION_COOKIE)?.value;
  return verifySession(cookie);
}

export async function requireRole(
  req: NextRequest,
  role: Role
): Promise<{ role: Role } | { error: NextResponse }> {
  const r = await sessionRole(req);
  if (!r) return { error: err("Unauthorized. Sign in first.", 401) };
  if (r !== role) return { error: err("Forbidden. Wrong role for this action.", 403) };
  return { role: r };
}

export async function requireAnyRole(
  req: NextRequest
): Promise<{ role: Role } | { error: NextResponse }> {
  const r = await sessionRole(req);
  if (!r) return { error: err("Unauthorized. Sign in first.", 401) };
  return { role: r };
}
