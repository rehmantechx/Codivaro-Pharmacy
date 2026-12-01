export type Role = "pharmacist" | "auditor";

export const ROLE_KEY = "codivaro-role";

export function roleLabel(role: Role): string {
  return role === "pharmacist" ? "Pharmacist" : "Medical Auditor";
}

export function getRole(): Role | null {
  if (typeof window === "undefined") return null;
  const value = window.localStorage.getItem(ROLE_KEY);
  if (value === "pharmacist" || value === "auditor") return value;
  return null;
}

export function setRole(role: Role): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ROLE_KEY, role);
}

export function clearRole(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ROLE_KEY);
}

export function canAccess(role: Role | null, page: "pharmacist" | "auditor"): boolean {
  if (!role) return false;
  return role === page;
}
