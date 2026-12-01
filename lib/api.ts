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

// Frontend API client, Day 1. Request interceptor adds the demo role and a
// request id. Response interceptor maps every call to one result shape.
// Day 2: the same methods call Next.js Route Handlers backed by Supabase,
// and the page code keeps the same shape.
export const api = {
  async getState(): Promise<ApiResult<StoreState>> {
    await delay(250);
    const role = getRole();
    if (!role) return failure<StoreState>("No role selected. Go to Login and select a demo role.");
    return success(loadState());
  },

  async dispense(gs1: string): Promise<ApiResult<DispenseResult>> {
    await delay(350);
    const role = getRole();
    if (role !== "pharmacist") return failure<DispenseResult>("Blocked. Only a Pharmacist can dispense.");
    const state = loadState();
    const result = dispenseByGs1(state, gs1);
    saveState(state);
    return success(result);
  },

  async recall(batchNo: string, reason: string): Promise<ApiResult<{ quarantined: number; message: string }>> {
    await delay(350);
    const role = getRole();
    if (role !== "auditor") return failure<{ quarantined: number; message: string }>("Blocked. Only a Medical Auditor can run a recall.");
    if (!reason.trim()) return failure<{ quarantined: number; message: string }>("A recall reason is required.");
    const state = loadState();
    const result = recallBatch(state, batchNo, reason.trim());
    saveState(state);
    if (!result.ok) return failure<{ quarantined: number; message: string }>(result.message);
    return success({ quarantined: result.quarantined, message: result.message });
  },

  async register(batch: Batch): Promise<ApiResult<Batch>> {
    await delay(300);
    const role = getRole();
    if (role !== "pharmacist") return failure<Batch>("Blocked. Only a Pharmacist can register a batch.");
    const state = loadState();
    if (state.batches.some((b) => b.batchNo === batch.batchNo)) {
      return failure<Batch>(`Batch ${batch.batchNo} is already registered.`);
    }
    registerBatch(state, batch);
    saveState(state);
    return success(batch);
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
