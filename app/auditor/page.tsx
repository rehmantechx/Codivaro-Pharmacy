"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { api } from "@/lib/api";
import { getRole } from "@/lib/auth";
import { PHARMACY_NAME } from "@/lib/demo-data";
import { formatDate } from "@/lib/gs1";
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

  useEffect(() => {
    const r = getRole();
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
    if (!res.ok) setRecallMsg(res.error || "Recall failed.");
    else {
      setRecallMsg(res.data?.message || "Recall complete.");
      const s = await api.getState();
      if (s.ok && s.data) setState(s.data);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 text-slate-900">
        <SiteNav />
        <div className="mx-auto max-w-6xl px-4 py-12">
          <div className="h-8 w-64 animate-pulse rounded bg-slate-200" />
          <p className="mt-4 text-sm text-slate-500">Loading auditor dashboard...</p>
        </div>
      </main>
    );
  }

  if (role !== "auditor") {
    return (
      <main className="min-h-screen bg-slate-50 text-slate-900">
        <SiteNav />
        <div className="mx-auto max-w-3xl px-4 py-12">
          <h1 className="text-3xl font-bold">Blocked</h1>
          <p className="mt-2 text-slate-600">This page is for a Medical Auditor only. You are signed in as {role === "pharmacist" ? "a Pharmacist" : "no role"}. Route guards block cross-role access.</p>
          <Link href="/login" className="mt-4 inline-block rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white">Go to login</Link>
        </div>
      </main>
    );
  }

  if (loadError || !state) {
    return (
      <main className="min-h-screen bg-slate-50 text-slate-900">
        <SiteNav />
        <div className="mx-auto max-w-3xl px-4 py-12">
          <h1 className="text-3xl font-bold">Could not load the dashboard</h1>
          <p className="mt-2 text-slate-600">{loadError || "Demo data did not load."}</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white">Retry</button>
        </div>
      </main>
    );
  }

  const quarantined = state.serials.filter((s) => s.status === "Quarantined");
  const dispensed = state.serials.filter((s) => s.status === "Used");

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <SiteNav />
      <div className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="text-3xl font-bold">Medical Auditor dashboard</h1>
        <p className="mt-1 text-slate-600">{PHARMACY_NAME}, Demo Data. Read-only except recall. Audit log cannot be edited or deleted.</p>

        <section className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-2xl font-bold">{state.audit.length}</p><p className="text-sm text-slate-600">Audit entries</p></div>
          <div className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-2xl font-bold">{quarantined.length}</p><p className="text-sm text-slate-600">Quarantined serials</p></div>
          <div className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-2xl font-bold">{dispensed.length}</p><p className="text-sm text-slate-600">Serials dispensed</p></div>
        </section>

        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold">Run a batch recall</h2>
          <p className="mt-1 text-sm text-slate-600">One action quarantines every remaining serial from the batch. Already dispensed serials are listed below for patient trace.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <select value={recallBatchNo} onChange={(e) => setRecallBatchNo(e.target.value)} className="rounded-lg border border-slate-300 p-2 text-sm">
              {state.batches.map((b) => <option key={b.id} value={b.batchNo}>{b.batchNo}, {b.medicineName}, {b.status}</option>)}
            </select>
            <input value={recallReason} onChange={(e) => setRecallReason(e.target.value)} placeholder="Recall reason, for example quality complaint" className="min-w-64 flex-1 rounded-lg border border-slate-300 p-2 text-sm" />
            <button type="button" onClick={runRecall} disabled={busy} className="rounded-lg bg-red-700 px-4 py-2 font-semibold text-white disabled:opacity-50">{busy ? "Running..." : "Recall batch"}</button>
          </div>
          {recallMsg && <p className="mt-3 rounded-lg bg-slate-50 border border-slate-200 p-3 text-sm">{recallMsg}</p>}
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-bold">Quarantine list</h2>
            {quarantined.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No quarantined serials. Run a recall to quarantine a batch.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {quarantined.map((s) => (
                  <li key={s.serial} className="rounded-lg bg-red-50 border border-red-200 p-3">
                    <span className="font-mono font-semibold">{s.serial}</span>, {s.medicineName}, batch {s.batchNo}, expiry {formatDate(new Date(s.expiryDate))}
                  </li>
                ))}
              </ul>
            )}
            <h3 className="mt-6 font-bold">Already dispensed, for trace</h3>
            {dispensed.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">No serials dispensed yet in this demo.</p>
            ) : (
              <ul className="mt-2 space-y-2 text-sm">
                {dispensed.map((s) => (
                  <li key={s.serial} className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                    <span className="font-mono font-semibold">{s.serial}</span>, {s.medicineName}, batch {s.batchNo}
                    {s.dispensedAt ? `, dispensed ${new Date(s.dispensedAt).toLocaleString("en-GB")}` : ""}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-bold">Batches</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {state.batches.map((b) => (
                <li key={b.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <span><strong>{b.batchNo}</strong>, {b.medicineName}, expiry {formatDate(new Date(b.expiryDate))}{b.exempt ? ", Exempt" : ""}</span>
                  <span className={`font-semibold ${b.status === "Active" ? "text-emerald-700" : "text-red-700"}`}>{b.status}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold">Immutable audit log</h2>
          <p className="mt-1 text-sm text-slate-600">Newest first. No edit or delete action exists for any entry.</p>
          {state.audit.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No audit entries yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead><tr className="border-b text-slate-500"><th className="py-2 pr-3">Time</th><th className="py-2 pr-3">Role</th><th className="py-2 pr-3">Action</th><th className="py-2 pr-3">Serial / Batch</th><th className="py-2">Reason</th></tr></thead>
                <tbody>
                  {state.audit.map((a) => (
                    <tr key={a.id} className="border-b border-slate-100 align-top">
                      <td className="py-2 pr-3 whitespace-nowrap">{new Date(a.createdAt).toLocaleString("en-GB")}</td>
                      <td className="py-2 pr-3">{a.actorRole}</td>
                      <td className="py-2 pr-3 font-mono text-xs font-semibold">{a.action}</td>
                      <td className="py-2 pr-3 font-mono text-xs">{a.serial || ""} {a.batchNo ? `(${a.batchNo})` : ""}</td>
                      <td className="py-2">{a.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
