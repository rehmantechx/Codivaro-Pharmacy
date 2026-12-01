"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import DataMatrix from "@/components/DataMatrix";
import { api } from "@/lib/api";
import { getRole } from "@/lib/auth";
import { DEMO_STRINGS, MEDICINES, PHARMACY_NAME, type Batch } from "@/lib/demo-data";
import { daysUntil, formatDate, isValidGtin, parseGs1, todayPKT } from "@/lib/gs1";
import { loadState, type StoreState } from "@/lib/store";

const STATIONS = ["Register", "Scan", "Verify", "Dispense", "Audit"];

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
  // The station strip follows the last action the pharmacist took, it is
  // not stuck on Scan. Register is 0, Scan 1, Verify 2, Dispense 3, Audit 4.
  const [station, setStation] = useState(1);

  useEffect(() => {
    setToday(todayPKT());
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

  async function dispense() {
    setBusy(true);
    setResult(null);
    const res = await api.dispense(gs1);
    setBusy(false);
    if (!res.ok || !res.data) {
      setResult({ ok: false, message: res.error || "Dispense failed." });
      return;
    }
    // The API returns the fresh state with the result, so the counters on
    // this page update on the same click, no second round-trip.
    setState(res.data.state);
    const d = res.data.result;
    if (d.ok) {
      setResult({ ok: true, message: d.message });
      setStation(3);
    } else {
      setResult({ ok: false, code: d.code, message: d.message });
      setStation(2);
    }
  }

  async function showFefo() {
    const res = await api.fefo(fefoMedicine);
    if (res.ok) {
      setFefo(res.data);
      setStation(2);
    }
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
    if (!res.ok || !res.data) setRegMsg(res.error || "Registration failed.");
    else {
      setState(res.data.state);
      setRegMsg(`Batch ${batch.batchNo} registered${batch.exempt ? ", marked Exempt (manufactured before 9 Oct 2026)" : ""}.`);
      setReg({ ...reg, batchNo: "", supplier: "" });
      setStation(0);
    }
  }

  const parsed = gs1.trim() ? parseGs1(gs1) : null;
  const risk30 = state && today ? state.batches.filter((b) => b.status === "Active" && daysUntil(new Date(b.expiryDate), today) >= 0 && daysUntil(new Date(b.expiryDate), today) <= 30).length : 0;
  const risk90 = state && today ? state.batches.filter((b) => b.status === "Active" && daysUntil(new Date(b.expiryDate), today) >= 0 && daysUntil(new Date(b.expiryDate), today) <= 90).length : 0;
  const usedCount = state ? state.serials.filter((s) => s.status === "Used").length : 0;

  if (loading) {
    return (
      <AppShell>
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="h-8 w-64 animate-pulse rounded bg-[#d9d4c5]" />
          <p className="mt-4 text-sm text-[#5f5c52]">Loading pharmacist dashboard...</p>
        </div>
      </AppShell>
    );
  }

  if (role !== "pharmacist") {
    return (
      <AppShell>
        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
          <h1 className="font-display text-[34px] font-bold">Blocked</h1>
          <p className="mt-2 text-sm text-[#5f5c52]">Sign in required. Choose a role to access this workbench. This page is for a Pharmacist only.</p>
          <Link href="/login" className="mt-4 inline-block rounded-lg bg-[#c8f04a] px-5 py-3 text-sm font-semibold text-[#16161a]">Go to login</Link>
        </div>
      </AppShell>
    );
  }

  if (loadError || !state) {
    return (
      <AppShell>
        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
          <h1 className="font-display text-[34px] font-bold">Could not load the dashboard</h1>
          <p className="mt-2 text-sm text-[#5f5c52]">{loadError || "Demo data did not load."}</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-lg bg-[#c8f04a] px-5 py-3 text-sm font-semibold text-[#16161a]">Retry</button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-[34px] font-bold leading-tight sm:text-[40px]">Pharmacist dashboard</h1>
            <p className="mt-1 text-sm text-[#5f5c52]">{PHARMACY_NAME}, Demo Data. Station {station + 1} of 5: {STATIONS[station]}.</p>
          </div>
          <button
            type="button"
            onClick={async () => { await api.resetDemo(); window.location.reload(); }}
            className="rounded-lg border border-[#16161a] bg-white px-4 py-2.5 text-sm font-semibold"
          >
            Reset demo data
          </button>
        </header>

        {/* Station strip, PioneerRx pattern */}
        <ol className="mt-5 flex flex-wrap gap-2 text-xs font-semibold">
          {STATIONS.map((s, i) => (
            <li key={s} className={i === station ? "rounded-full bg-[#c8f04a] px-3 py-1.5" : "rounded-full border border-[#d9d4c5] bg-white px-3 py-1.5 text-[#5f5c52]"}>
              {i + 1}. {s}{i === station ? " (you are here)" : ""}
            </li>
          ))}
        </ol>

        <section className="mt-5 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[#16161a]/15 bg-white p-5"><p className="font-display text-[36px] font-bold leading-none">{state.batches.filter((b) => b.status === "Active").length}</p><p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-[#5f5c52]">Active batches</p></div>
          <div className="rounded-xl border border-[#16161a]/15 bg-white p-5"><p className="font-display text-[36px] font-bold leading-none">{risk30} <span className="text-[18px] text-[#5f5c52]">in 30 days, {risk90} in 90 days</span></p><p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-[#5f5c52]">Batches expiring soon</p></div>
          <div className="rounded-xl border border-[#16161a]/15 bg-white p-5"><p className="font-display text-[36px] font-bold leading-none">{usedCount}</p><p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-[#5f5c52]">Serials dispensed in demo</p></div>
        </section>

        <section className="mt-4 rounded-xl border border-[#16161a]/15 bg-white p-5 sm:p-6">
          <h2 className="text-lg font-bold">Dispensing counter</h2>
          <p className="mt-0.5 text-sm text-[#5f5c52]">Paste a GS1 DataMatrix string, or type a serial. Manual entry is always available if camera scanning fails.</p>
          <label className="mt-4 block text-sm font-semibold" htmlFor="gs1">GS1 string</label>
          <textarea
            id="gs1"
            value={gs1}
            onChange={(e) => setGs1(e.target.value)}
            rows={3}
            placeholder="(01)89640001234560(17)261231(10)PAN-2503(21)D4E5F6A7B8C9"
            className="mt-1 w-full rounded-lg border border-[#d9d4c5] bg-white p-3 font-mono text-sm"
          />
          {parsed && parsed.ok && (
            <div className="mt-3 grid gap-2 text-sm sm:grid-cols-4">
              <div className="rounded-lg bg-[#f3f0e8] p-3"><p className="text-[11px] font-semibold uppercase tracking-wider text-[#5f5c52]">GTIN (01)</p><p className="font-mono font-semibold">{parsed.data.gtin}</p></div>
              <div className="rounded-lg bg-[#f3f0e8] p-3"><p className="text-[11px] font-semibold uppercase tracking-wider text-[#5f5c52]">Expiry (17)</p><p className="font-semibold">{formatDate(parsed.data.expiryDate)}</p></div>
              <div className="rounded-lg bg-[#f3f0e8] p-3"><p className="text-[11px] font-semibold uppercase tracking-wider text-[#5f5c52]">Batch (10)</p><p className="font-semibold">{parsed.data.batchNo}</p></div>
              <div className="rounded-lg bg-[#f3f0e8] p-3"><p className="text-[11px] font-semibold uppercase tracking-wider text-[#5f5c52]">Serial (21)</p><p className="font-mono font-semibold">{parsed.data.serial}</p></div>
            </div>
          )}
          {parsed && !parsed.ok && (
            <p className="mt-3 rounded-lg bg-[#fdecea] border border-[#f0c4c0] p-3 text-sm text-[#b42318]">{parsed.error.message}</p>
          )}
          <button type="button" onClick={dispense} disabled={busy || !gs1.trim()} className="mt-4 rounded-lg bg-[#c8f04a] px-5 py-3 text-sm font-semibold text-[#16161a] hover:bg-[#a8d92e] disabled:opacity-50">
            {busy ? "Checking..." : "Verify and dispense"}
          </button>
          {result && (
            <div className={`mt-4 rounded-lg border p-4 ${result.ok ? "border-[#b8d9a8] bg-[#e4efe3] text-[#1e4d2b]" : "border-[#f0c4c0] bg-[#fdecea] text-[#b42318]"}`}>
              <p className="font-bold">{result.ok ? "DISPENSED" : `BLOCKED, ${result.code || "check failed"}`}</p>
              <p className="mt-1 text-sm">{result.message}</p>
            </div>
          )}
          <div className="mt-6">
            <h3 className="font-semibold">Demo strings, click to fill the counter</h3>
            <div className="mt-2 space-y-2">
              {DEMO_STRINGS.map((d) => (
                <button key={d.label + d.gs1} type="button" onClick={() => { setGs1(d.gs1); setResult(null); }} className="block w-full rounded-lg border border-[#d9d4c5] bg-[#f3f0e8] p-3 text-left text-sm hover:border-[#1e4d2b]">
                  <span className="font-semibold">{d.label}</span>
                  <span className="mt-1 block font-mono text-xs text-[#5f5c52]">{d.gs1}</span>
                  <span className="mt-1 block text-xs text-[#5f5c52]">Expected: {d.expected}</span>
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

        <section className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-[#16161a]/15 bg-white p-5 sm:p-6">
            <h2 className="text-lg font-bold">FEFO suggestion</h2>
            <p className="mt-0.5 text-sm text-[#5f5c52]">Earliest-expiring eligible batch first. Expired, recalled, and quarantined batches are never suggested.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <select value={fefoMedicine} onChange={(e) => setFefoMedicine(e.target.value)} className="rounded-lg border border-[#d9d4c5] bg-white p-2 text-sm">
                {MEDICINES.map((m) => <option key={m.id} value={m.id}>{m.name}, {m.strength}</option>)}
              </select>
              <button type="button" onClick={showFefo} className="rounded-lg bg-[#16161a] px-4 py-2 text-sm font-semibold text-white">Show FEFO batch</button>
            </div>
            {fefo ? (
              <p className="mt-4 rounded-lg bg-[#e4efe3] border border-[#b8d9a8] p-3 text-sm">Dispense from <strong>{fefo.batchNo}</strong> first, expiry {formatDate(new Date(fefo.expiryDate))}, {fefo.remaining} packs left.</p>
            ) : (
              <p className="mt-4 text-sm text-[#5f5c52]">No FEFO suggestion shown yet. Select a medicine and press the button.</p>
            )}
          </div>
          <div className="rounded-xl border border-[#16161a]/15 bg-white p-5 sm:p-6">
            <h2 className="text-lg font-bold">Register a batch</h2>
            <div className="mt-4 space-y-3 text-sm">
              <label className="block">Medicine
                <select value={reg.medicineId} onChange={(e) => setReg({ ...reg, medicineId: e.target.value })} className="mt-1 w-full rounded-lg border border-[#d9d4c5] bg-white p-2">
                  {MEDICINES.map((m) => <option key={m.id} value={m.id}>{m.name}, GTIN {m.gtin}</option>)}
                </select>
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">Batch number<input value={reg.batchNo} onChange={(e) => setReg({ ...reg, batchNo: e.target.value })} placeholder="PAN-2609" className="mt-1 w-full rounded-lg border border-[#d9d4c5] bg-white p-2" /></label>
                <label className="block">Quantity<input type="number" min="1" value={reg.quantity} onChange={(e) => setReg({ ...reg, quantity: e.target.value })} className="mt-1 w-full rounded-lg border border-[#d9d4c5] bg-white p-2" /></label>
                <label className="block">Expiry date<input type="date" value={reg.expiryDate} onChange={(e) => setReg({ ...reg, expiryDate: e.target.value })} className="mt-1 w-full rounded-lg border border-[#d9d4c5] bg-white p-2" /></label>
                <label className="block">Manufacture date<input type="date" value={reg.manufactureDate} onChange={(e) => setReg({ ...reg, manufactureDate: e.target.value })} className="mt-1 w-full rounded-lg border border-[#d9d4c5] bg-white p-2" /></label>
              </div>
              <label className="block">Supplier<input value={reg.supplier} onChange={(e) => setReg({ ...reg, supplier: e.target.value })} placeholder="Haleon" className="mt-1 w-full rounded-lg border border-[#d9d4c5] bg-white p-2" /></label>
              <button type="button" onClick={register} className="rounded-lg bg-[#c8f04a] px-4 py-2 text-sm font-semibold text-[#16161a]">Register batch</button>
              {regMsg && <p className="rounded-lg bg-[#f3f0e8] border border-[#d9d4c5] p-3">{regMsg}</p>}
            </div>
          </div>
        </section>

        <section className="mt-4 rounded-xl border border-[#16161a]/15 bg-white p-5 sm:p-6">
          <h2 className="text-lg font-bold">Batch registry</h2>
          {state.batches.length === 0 ? (
            <p className="mt-3 text-sm text-[#5f5c52]">No batches registered yet. Register a batch above.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-[13px]">
                <thead><tr className="border-b border-[#d9d4c5] text-[11px] uppercase tracking-wider text-[#5f5c52]"><th className="py-2 pr-3">Medicine</th><th className="py-2 pr-3">Batch</th><th className="py-2 pr-3">Expiry</th><th className="py-2 pr-3 text-right">Left</th><th className="py-2 pr-3">Status</th><th className="py-2">Supplier</th></tr></thead>
                <tbody>
                  {state.batches.map((b) => (
                    <tr key={b.id} className="border-b border-[#f0ede4]">
                      <td className="py-2 pr-3 font-semibold">{b.medicineName}</td>
                      <td className="py-2 pr-3 font-mono text-xs">{b.batchNo}{b.exempt ? " (Exempt)" : ""}</td>
                      <td className="py-2 pr-3">{formatDate(new Date(b.expiryDate))}{today ? ` (${daysUntil(new Date(b.expiryDate), today)} days)` : ""}</td>
                      <td className="py-2 pr-3 text-right font-mono">{b.remaining} / {b.quantity}</td>
                      <td className="py-2 pr-3"><span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${b.status === "Active" ? "bg-[#e4efe3] text-[#1e4d2b]" : "bg-[#fdecea] text-[#b42318]"}`}>{b.status}</span></td>
                      <td className="py-2">{b.supplier}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
