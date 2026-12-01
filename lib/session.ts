import type { Role } from "./auth";

export const SESSION_COOKIE = "codivaro-session";
export const SESSION_MAX_AGE = 60 * 60 * 8; // 8 hours

// HMAC-SHA256 via Web Crypto, so the same code runs in Node Route Handlers
// and in the Edge proxy. The secret comes from SESSION_SECRET; the fallback
// is a dev-only secret and must be replaced in production.
function secret(): string {
  return process.env.SESSION_SECRET || "codivaro-dev-secret-change-me";
}

async function hmacHex(data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Cookie value is "role.hex-signature". The role is the only payload, and
// the signature proves the server issued it. Tampering breaks the HMAC.
export async function signRole(role: Role): Promise<string> {
  const sig = await hmacHex(role);
  return `${role}.${sig}`;
}

export async function verifySession(value: string | null | undefined): Promise<Role | null> {
  if (!value) return null;
  const dot = value.lastIndexOf(".");
  if (dot <= 0) return null;
  const role = value.slice(0, dot);
  const sig = value.slice(dot + 1);
  if (role !== "pharmacist" && role !== "auditor") return null;
  const expected = await hmacHex(role);
  if (sig.length !== expected.length) return null;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= sig.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0 ? (role as Role) : null;
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_MAX_AGE,
    secure: process.env.NODE_ENV === "production",
  };
}
