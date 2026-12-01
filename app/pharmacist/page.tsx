"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import DataMatrix from "@/components/DataMatrix";
import { api } from "@/lib/api";
import { getRole } from "@/lib/auth";
import { DEMO_STRINGS, MEDICINES, PHARMACY_NAME, type Batch } from "@/lib/demo-data";
import { daysUntil, formatDate, isValidGtin, parseGs1 } from "@/lib/gs1";
import { loadState, type StoreState } from "@/lib/store";

export default function PharmacistPage() {
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [state, setState] = useState<StoreState | null>(null);
  const [gs1, setGs1] = useState("");
  const [result, setResult] = useState<{ ok: boolean; message: string; code?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [fefoMedicine, setFefoMedicine] = useState(MEDICINES[0].id);
  const [fefo, setFefo] = useState<Batch | null>(null);
  const [reg, setReg] = useState({ medicineId: MEDICINES[0].id, batchNo: "", expiryDate: "2027-12-31", manufactureDate: "2026-06-01", quantity: "50", supplier: "" });
  const [regMsg, setRegMsg] = useState<string | null>(null);
  const [today, setToday] = useState<Date | null>(null);

  useEffect(() => {
    setToday(new Date());
    const r = getRole();
    setRole(r);
    if (r !== "pharmacist") {
      setLoading(false);
      return;
    }
    api.getState().then((res) => {
      if (res.ok && res.data) setState(res.data);
      else setLoadError(res.error || "Could not load demo data.");
      setLoading(false);
    });
  }, []);

  async function refresh() {
    const res = await api.getState();
    if (res.ok && res.data) setState(res.data);
  }

  async function dispense() {
    setBusy(true);
    setResult(null);
    const res = await api.dispense(gs1);
    setBusy(false);
    if (!res.ok) {
      setResult({ ok: false, message: res.error || "Dispense failed." });
      await refresh();
      return;
    }
    const d = res.data;
    if (!d) {
      setResult({ ok: false, message: "No result returned." });
      return;
    }
    if (d.ok) setResult({ ok: true, message: d.message });
    else setResult({ ok: false, code: d.code, message: d.message });
    await refresh();
  }

  async function showFefo() {
    const res = await api.fefo(fefoMedicine);
    if (res.ok) setFefo(res.data);
  }

  async function register() {
    setRegMsg(null);
    const med = MEDICINES.find((m) => m.id === reg.medicineId);
    if (!med) return;
    if (!reg.batchNo.trim() || !reg.supplier.trim() || Number(reg.quantity) <= 0) {
      setRegMsg("Fill batch number, supplier, and a quantity above zero.");
      return;
    }
    if (!isValidGtin(med.gtin)) {
      setRegMsg("GTIN check digit is wrong for the selected medicine.");
      return;
    }
    const batch: Batch = {
      id: `b-${Date.now()}`,
      medicineId: med.id,
      medicineName: med.name,
      gtin: med.gtin,
      batchNo: reg.batchNo.trim().toUpperCase(),
      expiryDate: reg.expiryDate,
      manufactureDate: reg.manufactureDate,
      quantity: Number(reg.quantity),
      remaining: Number(reg.quantity),
      supplier: reg.supplier.trim(),
      status: "Active",
      exempt: new Date(reg.manufactureDate) < new Date("2026-10-09"),
    };
    const res = await api.register(batch);
    if (!res.ok) setRegMsg(res.error || "Registration failed.");
    else {
      setRegMsg(`Batch ${batch.batchNo} registered${batch.exempt ? ", marked Exempt (manufactured before 9 Oct 2026)" : ""}.`);
      setReg({ ...reg, batchNo: "", supplier: "" });
      await refresh();
    }
  }

  const parsed = gs1.trim() ? parseGs1(gs1) : null;
  const risk30 = state && today ? state.batches.filter((b) => b.status === "Active" && daysUntil(new Date(b.expiryDate), today) >= 0 && daysUntil(new Date(b.expiryDate), today) <= 30).length : 0;
  const risk90 = state && today ? state.batches.filter((b) => b.status === "Active" && daysUntil(new Date(b.expiryDate), today) >= 0 && daysUntil(new Date(b.expiryDate), today) <= 90).length : 0;
  const usedCount = state ? state.serials.filter((s) => s.status === "Used").length : 0;

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 text-slate-900">
        <SiteNav />
        <div className="mx-auto max-w-6xl px-4 py-12">
          <div className="h-8 w-64 animate-pulse rounded bg-slate-200" />
          <div className="mt-4 h-4 w-full max-w-lg animate-pulse rounded bg-slate-200" />
          <p className="mt-4 text-sm text-slate-500">Loading pharmacist dashboard...</p>
        </div>
      </main>
    );
  }

  if (role !== "pharmacist") {
    return (
      <main className="min-h-screen bg-slate-50 text-slate-900">
        <SiteNav />
        <div className="mx-auto max-w-3xl px-4 py-12">
          <h1 className="text-3xl font-bold">Blocked</h1>
          <p className="mt-2 text-slate-600">This page is for a Pharmacist only. You are signed in as {role === "auditor" ? "a Medical Auditor" : "no role"}. Route guards block cross-role access.</p>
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

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <SiteNav />
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold">Pharmacist dashboard</h1>
            <p className="mt-1 text-slate-600">{PHARMACY_NAME}, Demo Data</p>
          </div>
          <button
            type="button"
            onClick={async () => { await api.resetDemo(); window.location.reload(); }}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold"
          >
            Reset demo data
          </button>
        </div>

        <section className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-2xl font-bold">{state.batches.filter((b) => b.status === "Active").length}</p><p className="text-sm text-slate-600">Active batches</p></div>
          <div className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-2xl font-bold">{risk30} in 30 days, {risk90} in 90 days</p><p className="text-sm text-slate-600">Batches expiring, value at risk</p></div>
          <div className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-2xl font-bold">{usedCount}</p><p className="text-sm text-slate-600">Serials dispensed in demo</p></div>
        </section>

        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold">Dispensing counter</h2>
          <p className="mt-1 text-sm text-slate-600">Paste a GS1 DataMatrix string, or type a serial. Manual entry is always available if camera scanning fails.</p>
          <label className="mt-4 block text-sm font-semibold" htmlFor="gs1">GS1 string</label>
          <textarea
            id="gs1"
            value={gs1}
            onChange={(e) => setGs1(e.target.value)}
            rows={3}
            placeholder="(01)89640001234560(17)270630(10)PAN-2601(21)A1B2C3D4E5F6"
            className="mt-1 w-full rounded-lg border border-slate-300 p-3 font-mono text-sm"
          />
          {parsed && parsed.ok && (
            <div className="mt-3 grid gap-2 text-sm sm:grid-cols-4">
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">GTIN (01)</p><p className="font-mono font-semibold">{parsed.data.gtin}</p></div>
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Expiry (17)</p><p className="font-semibold">{formatDate(parsed.data.expiryDate)}</p></div>
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Batch (10)</p><p className="font-semibold">{parsed.data.batchNo}</p></div>
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Serial (21)</p><p className="font-mono font-semibold">{parsed.data.serial}</p></div>
            </div>
          )}
          {parsed && !parsed.ok && (
            <p className="mt-3 rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-800">{parsed.error.message}</p>
          )}
          <button type="button" onClick={dispense} disabled={busy || !gs1.trim()} className="mt-4 rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white disabled:opacity-50">
            {busy ? "Checking..." : "Verify and dispense"}
          </button>
          {result && (
            <div className={`mt-4 rounded-lg border p-4 ${result.ok ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-red-300 bg-red-50 text-red-900"}`}>
              <p className="font-bold">{result.ok ? "DISPENSED" : `BLOCKED, ${result.code || "check failed"}`}</p>
              <p className="mt-1 text-sm">{result.message}</p>
            </div>
          )}
          <div className="mt-6">
            <h3 className="font-semibold">Demo strings, click to fill the counter</h3>
            <div className="mt-2 space-y-2">
              {DEMO_STRINGS.map((d) => (
                <button key={d.label + d.gs1} type="button" onClick={() => { setGs1(d.gs1); setResult(null); }} className="block w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-left text-sm hover:border-emerald-600">
                  <span className="font-semibold">{d.label}</span>
                  <span className="mt-1 block font-mono text-xs text-slate-600">{d.gs1}</span>
                  <span className="mt-1 block text-xs text-slate-500">Expected: {d.expected}</span>
                </button>
              ))}
            </div>
          </div>
          {gs1.trim() && parsed && parsed.ok && (
            <div className="mt-6 max-w-xs">
              <DataMatrix text={gs1} label="DataMatrix code for this pack" />
            </div>
          )}
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-bold">FEFO suggestion</h2>
            <p className="mt-1 text-sm text-slate-600">Earliest-expiring eligible batch first. Expired, recalled, and quarantined batches are never suggested.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <select value={fefoMedicine} onChange={(e) => setFefoMedicine(e.target.value)} className="rounded-lg border border-slate-300 p-2 text-sm">
                {MEDICINES.map((m) => <option key={m.id} value={m.id}>{m.name}, {m.strength}</option>)}
              </select>
              <button type="button" onClick={showFefo} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Show FEFO batch</button>
            </div>
            {fefo ? (
              <p className="mt-4 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm">Dispense from <strong>{fefo.batchNo}</strong> first, expiry {formatDate(new Date(fefo.expiryDate))}, {fefo.remaining} packs left.</p>
            ) : (
              <p className="mt-4 text-sm text-slate-500">No FEFO suggestion shown yet. Select a medicine and press the button.</p>
            )}
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-bold">Register a batch</h2>
            <div className="mt-4 space-y-3 text-sm">
              <label className="block">Medicine
                <select value={reg.medicineId} onChange={(e) => setReg({ ...reg, medicineId: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 p-2">
                  {MEDICINES.map((m) => <option key={m.id} value={m.id}>{m.name}, GTIN {m.gtin}</option>)}
                </select>
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">Batch number<input value={reg.batchNo} onChange={(e) => setReg({ ...reg, batchNo: e.target.value })} placeholder="PAN-2609" className="mt-1 w-full rounded-lg border border-slate-300 p-2" /></label>
                <label className="block">Quantity<input type="number" min="1" value={reg.quantity} onChange={(e) => setReg({ ...reg, quantity: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 p-2" /></label>
                <label className="block">Expiry date<input type="date" value={reg.expiryDate} onChange={(e) => setReg({ ...reg, expiryDate: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 p-2" /></label>
                <label className="block">Manufacture date<input type="date" value={reg.manufactureDate} onChange={(e) => setReg({ ...reg, manufactureDate: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 p-2" /></label>
              </div>
              <label className="block">Supplier<input value={reg.supplier} onChange={(e) => setReg({ ...reg, supplier: e.target.value })} placeholder="Getz Pharma" className="mt-1 w-full rounded-lg border border-slate-300 p-2" /></label>
              <button type="button" onClick={register} className="rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white">Register batch</button>
              {regMsg && <p className="rounded-lg bg-slate-50 border border-slate-200 p-3">{regMsg}</p>}
            </div>
          </div>
        </section>

        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold">Batch registry</h2>
          {state.batches.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No batches registered yet. Register a batch above.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead><tr className="border-b text-slate-500"><th className="py-2 pr-3">Medicine</th><th className="py-2 pr-3">Batch</th><th className="py-2 pr-3">Expiry</th><th className="py-2 pr-3">Left</th><th className="py-2 pr-3">Status</th><th className="py-2">Supplier</th></tr></thead>
                <tbody>
                  {state.batches.map((b) => (
                    <tr key={b.id} className="border-b border-slate-100">
                      <td className="py-2 pr-3 font-semibold">{b.medicineName}</td>
                      <td className="py-2 pr-3 font-mono">{b.batchNo}{b.exempt ? " (Exempt)" : ""}</td>
                      <td className="py-2 pr-3">{formatDate(new Date(b.expiryDate))}{today ? ` (${daysUntil(new Date(b.expiryDate), today)} days)` : ""}</td>
                      <td className="py-2 pr-3">{b.remaining} / {b.quantity}</td>
                      <td className="py-2 pr-3"><span className={`rounded-full px-2 py-1 text-xs font-semibold ${b.status === "Active" ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>{b.status}</span></td>
                      <td className="py-2">{b.supplier}</td>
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
