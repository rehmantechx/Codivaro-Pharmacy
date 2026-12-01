"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { api } from "@/lib/api";
import { PHARMACY_NAME } from "@/lib/demo-data";
import { formatDate, formatDateTime } from "@/lib/gs1";
import { loadState, type StoreState } from "@/lib/store";

export default function AuditorPage() {
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [state, setState] = useState<StoreState | null>(null);
  const [recallBatchNo, setRecallBatchNo] = useState("");
  const [recallReason, setRecallReason] = useState("");
  const [recallMsg, setRecallMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [serialQuery, setSerialQuery] = useState("");

  useEffect(() => {
    api.getSession().then((session) => {
      const r = session.ok && session.data ? session.data.role : null;
      setRole(r);
      if (r !== "auditor") {
        setLoading(false);
        return;
      }
      api.getState().then((res) => {
        if (res.ok && res.data) {
          setState(res.data);
          const first = res.data.batches.find((b) => b.status === "Active");
          if (first) setRecallBatchNo(first.batchNo);
        } else setLoadError(res.error || "Could not load demo data.");
        setLoading(false);
      });
    });
  }, []);

  async function runRecall() {
    setRecallMsg(null);
    if (!recallBatchNo || !recallReason.trim()) {
      setRecallMsg("Select a batch and write a recall reason.");
      return;
    }
    setBusy(true);
    const res = await api.recall(recallBatchNo, recallReason.trim());
    setBusy(false);
    if (!res.ok || !res.data) setRecallMsg(res.error || "Recall failed.");
    else {
      // The API returns the fresh state with the result, so the audit count
      // and the batch status update on the same click.
      setRecallMsg(res.data.message);
      setState(res.data.state);
    }
  }

  if (loading) {
    return (
      <AppShell>
        <div className="mx-auto max-w-6xl animate-fade-up">
          <div className="h-8 w-64 animate-pulse rounded bg-[var(--line)]" />
          <p className="mt-4 text-sm text-[var(--muted)]">Loading auditor dashboard...</p>
        </div>
      </AppShell>
    );
  }

  if (role !== "auditor") {
    return (
      <AppShell>
        <div className="animate-fade-up mx-auto flex min-h-[60vh] max-w-md items-center">
          <div className="w-full rounded-xl border border-[var(--line)] bg-[var(--card)] p-8 text-center shadow-sm">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#fee2e2] text-[#b91c1c]"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg></span>
            <h1 className="font-display mt-4 text-[26px] font-bold">Blocked</h1>
            <p className="mt-2 text-sm text-[var(--muted)]">{role ? "Wrong role: This page is for a Medical Auditor only." : "Sign in required. Choose a role to access this workbench."}</p>
            {role ? <p className="mt-1 text-xs text-[var(--muted)]">You are signed in as Pharmacist.</p> : null}
            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Link href="/login" className="rounded-lg bg-[var(--lime)] px-5 py-2.5 text-sm font-semibold text-[var(--on-lime)]">Go to login</Link>
              <Link href="/" className="rounded-lg border border-[var(--line)] px-5 py-2.5 text-sm font-semibold">Back to Overview</Link>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  if (loadError || !state) {
    return (
      <AppShell>
        <div className="mx-auto max-w-3xl animate-fade-up">
          <h1 className="font-display text-[34px] font-bold">Could not load the dashboard</h1>
          <p className="mt-2 text-[var(--muted)]">{loadError || "Demo data did not load."}</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-lg bg-[var(--lime)] px-5 py-3 text-sm font-semibold text-[var(--on-lime)]">Retry</button>
        </div>
      </AppShell>
    );
  }

  const quarantined = state.serials.filter((s) => s.status === "Quarantined");
  const dispensed = state.serials.filter((s) => s.status === "Used");

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl animate-fade-up">
        <h1 className="font-display text-[34px] font-bold">Medical Auditor dashboard</h1>
        <p className="mt-1 text-[var(--muted)]">Read-only except recall. The audit log cannot be edited or deleted.</p>

        <section className="animate-fade-up mt-6 grid gap-4 sm:grid-cols-3" style={{ animationDelay: "60ms" }}>
          <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 transition-transform hover:-translate-y-0.5"><p className="font-display text-[36px] font-bold leading-none">{state.audit.length}</p><p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Audit entries</p></div>
          <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 transition-transform hover:-translate-y-0.5"><p className="font-display text-[36px] font-bold leading-none">{quarantined.length}</p><p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Quarantined serials</p></div>
          <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 transition-transform hover:-translate-y-0.5"><p className="font-display text-[36px] font-bold leading-none">{dispensed.length}</p><p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Serials dispensed</p></div>
        </section>

        <section className="animate-fade-up mt-6 rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 sm:p-6" style={{ animationDelay: "120ms" }}>
          <h2 className="text-lg font-bold">Run a batch recall</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">One action quarantines the whole batch.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <select value={recallBatchNo} onChange={(e) => setRecallBatchNo(e.target.value)} className="rounded-lg border border-[var(--line)] bg-[var(--card)] p-2 text-sm">
              {state.batches.map((b) => <option key={b.id} value={b.batchNo}>{b.batchNo}, {b.medicineName}, {b.status}</option>)}
            </select>
            <input value={recallReason} onChange={(e) => setRecallReason(e.target.value)} placeholder="Recall reason, for example quality complaint" className="min-w-64 flex-1 rounded-lg border border-[var(--line)] bg-[var(--card)] p-2 text-sm" />
            <button type="button" onClick={runRecall} disabled={busy} className="rounded-lg bg-[#dc2626] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#ef4444] disabled:opacity-50">{busy ? "Running..." : "Recall batch"}</button>
          </div>
          {recallMsg && <p className="mt-3 rounded-lg bg-[var(--background)] border border-[var(--line)] p-3 text-sm">{recallMsg}</p>}
        </section>

        <section className="animate-fade-up mt-6 grid items-start gap-4 lg:grid-cols-2" style={{ animationDelay: "150ms" }}>
          <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 sm:p-6">
            <h2 className="text-lg font-bold">Quarantine list</h2>
            {quarantined.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--muted)]">No quarantined serials. Run a recall to quarantine a batch.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {quarantined.map((s) => (
                  <li key={s.serial} className="rounded-lg bg-[var(--danger-soft)] border border-[var(--danger-border)] p-3">
                    <span className="font-mono font-semibold">{s.serial}</span>, {s.medicineName}, batch {s.batchNo}, expiry {formatDate(new Date(s.expiryDate))}
                  </li>
                ))}
              </ul>
            )}
            <h3 className="mt-6 font-bold">Already dispensed, for trace</h3>
            {dispensed.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--muted)]">No serials dispensed yet in this demo.</p>
            ) : (
              <ul className="mt-2 space-y-2 text-sm">
                {dispensed.map((s) => (
                  <li key={s.serial} className="rounded-lg bg-[var(--background)] border border-[var(--line)] p-3">
                    <span className="font-mono font-semibold">{s.serial}</span>, {s.medicineName}, batch {s.batchNo}
                    {s.dispensedAt ? `, dispensed ${formatDateTime(new Date(s.dispensedAt))}` : ""}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 sm:p-6">
            <h2 className="text-lg font-bold">Batches</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {state.batches.map((b) => (
                <li key={b.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-[var(--background)] border border-[var(--line)] p-3">
                  <span><strong>{b.batchNo}</strong>, {b.medicineName}, expiry {formatDate(new Date(b.expiryDate))}{b.exempt ? ", Exempt" : ""}</span>
                  <span className={`font-semibold ${b.status === "Active" ? "text-[var(--link)]" : "text-[var(--danger)]"}`}>{b.status}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="animate-fade-up mt-6 rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 sm:p-6" style={{ animationDelay: "200ms" }}>
          <h2 className="text-lg font-bold">Immutable audit log</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">Newest first. No edit or delete action exists for any entry.</p>
          {/* Serial event history, TraceLink pattern: search by serial or batch, see that serial's full event history. */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <label htmlFor="serial-search" className="text-sm font-semibold">Serial event history</label>
            <input
              id="serial-search"
              type="search"
              autoComplete="off"
              value={serialQuery}
              onChange={(e) => setSerialQuery(e.target.value)}
              placeholder="Search by serial, for example 9A8B7C6D5E4F, or batch PAN-2601"
              className="no-text-security min-w-72 flex-1 rounded-lg border border-[var(--line)] bg-[var(--card)] p-2 font-mono text-sm"
            />
            {serialQuery.trim() && (
              <button type="button" onClick={() => setSerialQuery("")} className="rounded-lg border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm font-semibold">Clear</button>
            )}
          </div>
          {(() => {
            const q = serialQuery.trim().toUpperCase();
            const shown = (q ? state.audit.filter((a) => (a.serial || "").toUpperCase().includes(q) || (a.batchNo || "").toUpperCase().includes(q)) : state.audit)
              .slice()
              .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
            if (shown.length === 0) return <p className="mt-3 text-sm text-[var(--muted)]">No audit entries match that serial or batch.</p>;
            return (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-[13px]">
                <thead><tr className="border-b border-[var(--line)] text-[11px] uppercase tracking-wider text-[var(--muted)]"><th className="py-2 pr-3">Time</th><th className="py-2 pr-3">Role</th><th className="py-2 pr-3">Action</th><th className="py-2 pr-3">Serial / Batch</th><th className="py-2">Reason</th></tr></thead>
                <tbody>
                  {shown.map((a) => (
                    <tr key={a.id} className="border-b border-[var(--row-line)] align-top">
                      <td className="py-2 pr-3 whitespace-nowrap">{formatDateTime(new Date(a.createdAt))}</td>
                      <td className="py-2 pr-3">{a.actorRole}</td>
                      <td className="py-2 pr-3 font-mono text-xs font-semibold">{a.action}</td>
                      <td className="py-2 pr-3 font-mono text-xs">{a.serial || ""} {a.batchNo ? `(${a.batchNo})` : ""}</td>
                      <td className="py-2">{a.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            );
          })()}
        </section>
      </div>
    </AppShell>
  );
}
