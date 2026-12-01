import { getRole } from "./auth";
import { dispenseByGs1, fefoSuggestion, loadState, recallBatch, registerBatch, resetState, saveState, type DispenseResult, type StoreState } from "./store";
import type { Batch } from "./demo-data";

export interface ApiResult<T> {
  ok: boolean;
  data: T | null;
  error: string | null;
  requestId: string;
}

function requestId(): string {
  return `req-${Date.now().toString(36)}-${Math.floor(Math.random() * 1000)}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function success<T>(data: T): ApiResult<T> {
  return { ok: true, data, error: null, requestId: requestId() };
}

function failure<T>(message: string): ApiResult<T> {
  return { ok: false, data: null, error: message, requestId: requestId() };
}

// Every mutation clones the loaded state before touching it, and returns a
// fresh copy of the new state with the result. The page sets its state from
// that copy immediately, so the numbers on screen update on the same click,
// never on the next interaction. React re-renders because the object
// reference is always new, never the same object mutated in place.

// Frontend API client, Day 1. Request interceptor adds the demo role and a
// request id. Response interceptor maps every call to one result shape.
// Day 2: the same methods call Next.js Route Handlers backed by Neon,
// and the page code keeps the same shape.
export const api = {
  async getState(): Promise<ApiResult<StoreState>> {
    await delay(250);
    const role = getRole();
    if (!role) return failure<StoreState>("No role selected. Go to Login and select a demo role.");
    return success(structuredClone(loadState()));
  },

  async dispense(gs1: string): Promise<ApiResult<{ result: DispenseResult; state: StoreState }>> {
    await delay(350);
    const role = getRole();
    if (role !== "pharmacist") return failure<{ result: DispenseResult; state: StoreState }>("Blocked. Only a Pharmacist can dispense.");
    const state = structuredClone(loadState());
    const result = dispenseByGs1(state, gs1);
    saveState(state);
    return success({ result, state: structuredClone(state) });
  },

  async recall(batchNo: string, reason: string): Promise<ApiResult<{ quarantined: number; packsQuarantined: number; message: string; state: StoreState }>> {
    await delay(350);
    const role = getRole();
    if (role !== "auditor") return failure<{ quarantined: number; packsQuarantined: number; message: string; state: StoreState }>("Blocked. Only a Medical Auditor can run a recall.");
    if (!reason.trim()) return failure<{ quarantined: number; packsQuarantined: number; message: string; state: StoreState }>("A recall reason is required.");
    const state = structuredClone(loadState());
    const result = recallBatch(state, batchNo, reason.trim());
    saveState(state);
    if (!result.ok) return failure<{ quarantined: number; packsQuarantined: number; message: string; state: StoreState }>(result.message);
    return success({ quarantined: result.quarantined, packsQuarantined: result.packsQuarantined, message: result.message, state: structuredClone(state) });
  },

  async register(batch: Batch): Promise<ApiResult<{ batch: Batch; state: StoreState }>> {
    await delay(300);
    const role = getRole();
    if (role !== "pharmacist") return failure<{ batch: Batch; state: StoreState }>("Blocked. Only a Pharmacist can register a batch.");
    const state = structuredClone(loadState());
    const result = registerBatch(state, batch);
    if (!result.ok) return failure<{ batch: Batch; state: StoreState }>(result.message);
    saveState(state);
    return success({ batch, state: structuredClone(state) });
  },

  async fefo(medicineId: string): Promise<ApiResult<Batch | null>> {
    await delay(200);
    const state = loadState();
    return success(fefoSuggestion(state, medicineId));
  },

  async resetDemo(): Promise<ApiResult<boolean>> {
    await delay(200);
    resetState();
    return success(true);
  },
};
