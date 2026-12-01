import { NextRequest } from "next/server";
import { err, ok } from "@/lib/route-helpers";
import { SESSION_COOKIE, sessionCookieOptions, signRole } from "@/lib/session";

// POST /api/auth/login. Day 1 demo roles only. Sets a signed HttpOnly
// SameSite=Lax session cookie. Day 2 replaces this with Neon Auth email
// login and a JWT role claim, same cookie name and same response shape.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const role = body?.role;
  if (role !== "pharmacist" && role !== "auditor") {
    return err("A valid role is required: pharmacist or auditor.", 400);
  }
  const value = await signRole(role);
  const res = ok({ role }, 200);
  res.cookies.set(SESSION_COOKIE, value, sessionCookieOptions());
  return res;
}
