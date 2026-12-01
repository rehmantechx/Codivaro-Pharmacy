import { ok } from "@/lib/route-helpers";
import { SESSION_COOKIE } from "@/lib/session";

// POST /api/auth/logout. Clears the session cookie.
export async function POST() {
  const res = ok({ signedOut: true }, 200);
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return res;
}
