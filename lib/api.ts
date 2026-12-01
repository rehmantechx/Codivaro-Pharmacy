import type { Role } from "./auth";
import type { AuditEntry, Batch } from "./demo-data";
import { loadState, saveState, type DispenseResult, type StoreState } from "./store";

export interface ApiResult<T> {
  ok: boolean;
  data: T | null;
  error: string | null;
  requestId: string;
}

// Frontend API client. Every action is a real fetch to a Next.js Route
// Handler, so the Network tab shows real HTTP requests with real status
// codes. The server is the authority for validation and roles; the client
// mirrors the latest state in localStorage so every page shows one
// consistent state even though Vercel serverless gives each function its
// own server copy (Day 2 removes the mirror: Neon is the single store).
async function call<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    });
    const json = await res.json().catch(() => null);
    if (!json || typeof json !== "object") {
      return {
        ok: false,
        data: null,
        error: `Request failed with HTTP ${res.status}.`,
        requestId: `req-${Date.now().toString(36)}`,
      };
    }
    return json as ApiResult<T>;
  } catch {
    return {
      ok: false,
      data: null,
      error: "Network error. Check the connection and try again.",
      requestId: `req-${Date.now().toString(36)}`,
    };
  }
}

function remember(state: StoreState): void {
  try {
    saveState(state);
  } catch {
    // The mirror is best-effort; the server response is what renders.
  }
}

export const api = {
  async getSession(): Promise<ApiResult<{ role: Role | null }>> {
    return call<{ role: Role | null }>("/api/auth/session");
  },

  async login(role: Role): Promise<ApiResult<{ role: Role }>> {
    return call<{ role: Role }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ role }),
    });
  },

  async logout(): Promise<ApiResult<{ signedOut: boolean }>> {
    return call<{ signedOut: boolean }>("/api/auth/logout", { method: "POST" });
  },

  async getState(): Promise<ApiResult<StoreState>> {
    const res = await call<StoreState>("/api/state");
    if (!res.ok || !res.data) return res;
    // Re-sync when the local mirror is newer than this server copy.
    try {
      const mirror = loadState();
      if (mirror.audit.length > res.data.audit.length) {
        const sync = await call<StoreState>("/api/state", {
          method: "POST",
          body: JSON.stringify({ state: mirror }),
        });
        if (sync.ok && sync.data) {
          remember(sync.data);
          return sync;
        }
        return { ok: true, data: mirror, error: null, requestId: res.requestId };
      }
    } catch {
      // Fall through to the server state.
    }
    remember(res.data);
    return res;
  },

  async dispense(gs1: string): Promise<ApiResult<{ result: DispenseResult; state: StoreState }>> {
    const res = await call<{ result: DispenseResult; state: StoreState }>("/api/dispense", {
      method: "POST",
      body: JSON.stringify({ gs1 }),
    });
    if (res.ok && res.data) remember(res.data.state);
    return res;
  },

  async recall(
    batchNo: string,
    reason: string
  ): Promise<ApiResult<{ quarantined: number; packsQuarantined: number; message: string; state: StoreState }>> {
    const res = await call<{ quarantined: number; packsQuarantined: number; message: string; state: StoreState }>(
      "/api/recalls",
      { method: "POST", body: JSON.stringify({ batchNo, reason }) }
    );
    if (res.ok && res.data) remember(res.data.state);
    return res;
  },

  async register(batch: Batch): Promise<ApiResult<{ batch: Batch; state: StoreState }>> {
    const res = await call<{ batch: Batch; state: StoreState }>("/api/batches", {
      method: "POST",
      body: JSON.stringify({ batch }),
    });
    if (res.ok && res.data) remember(res.data.state);
    return res;
  },

  async fefo(medicineId: string): Promise<ApiResult<Batch | null>> {
    return call<Batch | null>(`/api/fefo?medicineId=${encodeURIComponent(medicineId)}`);
  },

  async resetDemo(): Promise<ApiResult<{ reset: boolean; state: StoreState }>> {
    const res = await call<{ reset: boolean; state: StoreState }>("/api/state/reset", { method: "POST" });
    if (res.ok && res.data) remember(res.data.state);
    return res;
  },

  async auditLog(q: string): Promise<ApiResult<AuditEntry[]>> {
    return call<AuditEntry[]>(`/api/audit-log?q=${encodeURIComponent(q)}`);
  },
};
