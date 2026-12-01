export type Role = "pharmacist" | "auditor";

export function roleLabel(role: Role): string {
  return role === "pharmacist" ? "Pharmacist" : "Medical Auditor";
}

export function canAccess(role: Role | null, page: "pharmacist" | "auditor"): boolean {
  if (!role) return false;
  return role === page;
}

// The session cookie is the only source of truth for the role. It is read
// from GET /api/auth/session (see lib/api.ts) and enforced on the server by
// proxy.ts and by every Route Handler. localStorage is never used for auth:
// it only mirrors the demo store so pages stay consistent, and it is never
// trusted for a role.
