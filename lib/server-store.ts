import { INITIAL_AUDIT, INITIAL_BATCHES, INITIAL_SERIALS, type Batch } from "./demo-data";
import { dispenseByGs1, fefoSuggestion, recallBatch, registerBatch, type StoreState } from "./store";

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function freshState(): StoreState {
  const state: StoreState = {
    batches: clone(INITIAL_BATCHES),
    serials: clone(INITIAL_SERIALS),
    audit: clone(INITIAL_AUDIT),
  };
  state.audit.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return state;
}

// Module-level singleton. In a single Node process (next start, local dev)
// every Route Handler shares this one state. On Vercel serverless each
// function has its own copy, so the client also mirrors the latest state in
// localStorage and re-syncs it via POST /api/state/sync when the server
// copy is stale (fewer audit entries). Day 2 replaces this whole module
// with Neon Postgres, same function names, same result shapes.
let state: StoreState | null = null;

export function getServerState(): StoreState {
  if (!state) state = freshState();
  return state;
}

export function snapshotServerState(): StoreState {
  return clone(getServerState());
}

export function resetServerState(): StoreState {
  state = freshState();
  return clone(state);
}

export function setServerState(next: StoreState): StoreState {
  state = clone(next);
  state.audit.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return clone(state);
}

export function serverDispense(gs1: string) {
  const s = getServerState();
  const result = dispenseByGs1(s, gs1);
  return { result, state: clone(s) };
}

export function serverRecall(batchNo: string, reason: string) {
  const s = getServerState();
  const result = recallBatch(s, batchNo, reason);
  return { ...result, state: clone(s) };
}

export function serverRegister(batch: Batch) {
  const s = getServerState();
  const result = registerBatch(s, batch);
  return { ...result, state: clone(s) };
}

export function serverFefo(medicineId: string): Batch | null {
  return fefoSuggestion(getServerState(), medicineId);
}
