import { NextRequest, NextResponse } from "next/server";
import type { Role } from "@/lib/auth";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

// Next.js 16 proxy (the middleware file was renamed). This is the server
// enforcement boundary: the signed HttpOnly session cookie is the only
// authority. localStorage is never read here and never trusted. Client-side
// role checks are a UX convenience only, never the security boundary.
const PHARMACIST_PAGES = ["/pharmacist"];
const AUDITOR_PAGES = ["/auditor"];
const PHARMACIST_APIS = ["/api/dispense", "/api/batches", "/api/fefo"];
const AUDITOR_APIS = ["/api/recalls", "/api/audit-log"];
const ANY_ROLE_APIS = ["/api/state", "/api/state/reset"];

function isApi(path: string): boolean {
  return path.startsWith("/api/");
}

function jsonError(message: string, status: number): NextResponse {
  return NextResponse.json(
    { ok: false, data: null, error: message, requestId: `req-${Date.now().toString(36)}` },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // GET /api/state is a public read so the Overview (the public landing
  // page) can render without a role. Writes to /api/state and /api/state/reset
  // still require a session, enforced by their Route Handlers.
  if (path === "/api/state" && request.method === "GET") return NextResponse.next();

  const cookie = request.cookies.get(SESSION_COOKIE)?.value;
  const role: Role | null = await verifySession(cookie);

  let required: Role | "any" | null = null;
  if (PHARMACIST_PAGES.some((p) => path === p || path.startsWith(p + "/"))) required = "pharmacist";
  else if (AUDITOR_PAGES.some((p) => path === p || path.startsWith(p + "/"))) required = "auditor";
  else if (PHARMACIST_APIS.some((p) => path === p || path.startsWith(p + "/"))) required = "pharmacist";
  else if (AUDITOR_APIS.some((p) => path === p || path.startsWith(p + "/"))) required = "auditor";
  else if (ANY_ROLE_APIS.some((p) => path === p || path.startsWith(p + "/"))) required = "any";

  if (!required) return NextResponse.next();

  if (!role) {
    if (isApi(path)) return jsonError("Unauthorized. Sign in first.", 401);
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (required !== "any" && role !== required) {
    if (isApi(path)) return jsonError("Forbidden. Wrong role for this action.", 403);
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("error", "forbidden");
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/pharmacist/:path*",
    "/auditor/:path*",
    "/api/dispense/:path*",
    "/api/batches/:path*",
    "/api/fefo/:path*",
    "/api/recalls/:path*",
    "/api/audit-log/:path*",
    "/api/state/:path*",
  ],
};
