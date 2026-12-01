"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import DataMatrix from "@/components/DataMatrix";
import { api } from "@/lib/api";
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
    api.getSession().then((session) => {
      const r = session.ok && session.data ? session.data.role : null;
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

  // The FEFO suggestion loads itself on open and whenever the medicine
  // changes, so the card never sits empty waiting for a button press.
  useEffect(() => {
    if (role !== "pharmacist" || !state) return;
    api.fefo(fefoMedicine).then((res) => {
      if (res.ok) setFefo(res.data);
    });
  }, [fefoMedicine, role, state]);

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
        <div className="mx-auto max-w-6xl animate-fade-up">
          <div className="h-8 w-64 animate-pulse rounded bg-[var(--line)]" />
          <p className="mt-4 text-sm text-[var(--muted)]">Loading pharmacist dashboard...</p>
        </div>
      </AppShell>
    );
  }

  if (role !== "pharmacist") {
    return (
      <AppShell>
        <div className="animate-fade-up mx-auto flex min-h-[60vh] max-w-md items-center">
          <div className="w-full rounded-xl border border-[var(--line)] bg-[var(--card)] p-8 text-center shadow-sm">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#fee2e2] text-[#b91c1c]"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg></span>
            <h1 className="font-display mt-4 text-[26px] font-bold">Blocked</h1>
            <p className="mt-2 text-sm text-[var(--muted)]">{role ? "Wrong role: This page is for a Pharmacist only." : "Sign in required. Choose a role to access this workbench."}</p>
            {role ? <p className="mt-1 text-xs text-[var(--muted)]">You are signed in as Medical Auditor.</p> : null}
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
          <p className="mt-2 text-sm text-[var(--muted)]">{loadError || "Demo data did not load."}</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-lg bg-[var(--lime)] px-5 py-3 text-sm font-semibold text-[var(--on-lime)]">Retry</button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl animate-fade-up">
        <header className="animate-fade-up flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-[34px] font-bold leading-tight sm:text-[40px]">Pharmacist dashboard</h1>
            <p className="mt-1 text-sm text-[var(--muted)]">Station {station + 1} of 5: {STATIONS[station]}.</p>
          </div>
          <button
            type="button"
            onClick={async () => { await api.resetDemo(); window.location.reload(); }}
            className="rounded-lg border border-[var(--foreground)] bg-[var(--card)] px-4 py-2.5 text-sm font-semibold"
          >
            Reset demo data
          </button>
        </header>

        {/* Station strip, PioneerRx pattern */}
        <ol className="mt-5 flex flex-wrap gap-2 text-xs font-semibold">
          {STATIONS.map((s, i) => (
            <li key={s} className={i === station ? "rounded-full bg-[var(--lime)] text-[var(--on-lime)] px-3 py-1.5" : "rounded-full border border-[var(--line)] bg-[var(--card)] px-3 py-1.5 text-[var(--muted)]"}>
              {i + 1}. {s}{i === station ? " (you are here)" : ""}
            </li>
          ))}
        </ol>

        <section className="animate-fade-up mt-5 grid gap-4 sm:grid-cols-3" style={{ animationDelay: "60ms" }}>
          <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 transition-transform hover:-translate-y-0.5"><p className="font-display text-[36px] font-bold leading-none">{state.batches.filter((b) => b.status === "Active").length}</p><p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Active batches</p></div>
          <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 transition-transform hover:-translate-y-0.5"><p className="font-display text-[36px] font-bold leading-none">{risk30} <span className="text-[18px] text-[var(--muted)]">in 30 days, {risk90} in 90 days</span></p><p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Batches expiring soon</p></div>
          <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 transition-transform hover:-translate-y-0.5"><p className="font-display text-[36px] font-bold leading-none">{usedCount}</p><p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Serials dispensed in demo</p></div>
        </section>

        <section className="animate-fade-up mt-6 rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 sm:p-6" style={{ animationDelay: "120ms" }}>
          <h2 className="text-lg font-bold">Dispensing counter</h2>
          <p className="mt-0.5 text-sm text-[var(--muted)]">Paste a GS1 DataMatrix string, or type a serial. Manual entry is always available if camera scanning fails.</p>
          <label className="mt-4 block text-sm font-semibold" htmlFor="gs1">GS1 string</label>
          <textarea
            id="gs1"
            value={gs1}
            onChange={(e) => setGs1(e.target.value)}
            rows={3}
            placeholder="(01)89640001234560(17)261231(10)PAN-2503(21)D4E5F6A7B8C9"
            className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--card)] p-3 font-mono text-sm"
          />
          {parsed && parsed.ok && (
            <div className="mt-3 grid gap-2 text-sm sm:grid-cols-4">
              <div className="rounded-lg bg-[var(--background)] p-3"><p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">GTIN (01)</p><p className="font-mono font-semibold">{parsed.data.gtin}</p></div>
              <div className="rounded-lg bg-[var(--background)] p-3"><p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Expiry (17)</p><p className="font-semibold">{formatDate(parsed.data.expiryDate)}</p></div>
              <div className="rounded-lg bg-[var(--background)] p-3"><p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Batch (10)</p><p className="font-semibold">{parsed.data.batchNo}</p></div>
              <div className="rounded-lg bg-[var(--background)] p-3"><p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Serial (21)</p><p className="font-mono font-semibold">{parsed.data.serial}</p></div>
            </div>
          )}
          {parsed && !parsed.ok && (
            <p className="mt-3 rounded-lg bg-[var(--danger-soft)] border border-[var(--danger-border)] p-3 text-sm text-[var(--danger)]">{parsed.error.message}</p>
          )}
          <button type="button" onClick={dispense} disabled={busy || !gs1.trim()} className="mt-4 rounded-lg bg-[var(--lime)] px-5 py-3 text-sm font-semibold text-[var(--on-lime)] hover:bg-[var(--lime-dark)] disabled:opacity-50">
            {busy ? "Checking..." : "Verify and dispense"}
          </button>
          {result && (
            <div className={`mt-4 animate-fade-up rounded-lg border p-4 ${result.ok ? "border-[var(--success-border)] bg-[var(--brand-soft)] text-[var(--on-brand-soft)]" : "border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger)]"}`}>
              <p className="font-bold">{result.ok ? "DISPENSED" : `BLOCKED, ${result.code || "check failed"}`}</p>
              <p className="mt-1 text-sm">{result.message}</p>
            </div>
          )}
          <div className="mt-6">
            <h3 className="font-semibold">Demo strings, click to fill the counter</h3>
            <div className="mt-2 space-y-2">
              {DEMO_STRINGS.map((d) => (
                <button key={d.label + d.gs1} type="button" onClick={() => { setGs1(d.gs1); setResult(null); }} className="block w-full rounded-lg border border-[var(--line)] bg-[var(--background)] p-3 text-left text-sm hover:border-[var(--brand)]">
                  <span className="font-semibold">{d.label}</span>
                  <span className="mt-1 block font-mono text-xs text-[var(--muted)]">{d.gs1}</span>
                  <span className="mt-1 block text-xs text-[var(--muted)]">Expected: {d.expected}</span>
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

        <section className="animate-fade-up mt-6 grid items-start gap-4 lg:grid-cols-2" style={{ animationDelay: "150ms" }}>
          <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 sm:p-6">
            <h2 className="text-lg font-bold">FEFO suggestion</h2>
            <p className="mt-0.5 text-sm text-[var(--muted)]">Earliest-expiring eligible batch first.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <select value={fefoMedicine} onChange={(e) => setFefoMedicine(e.target.value)} className="rounded-lg border border-[var(--line)] bg-[var(--card)] p-2 text-sm">
                {MEDICINES.map((m) => <option key={m.id} value={m.id}>{m.name}, {m.strength}</option>)}
              </select>
            </div>
            {fefo ? (
              <p className="mt-4 rounded-lg bg-[var(--brand-soft)] border border-[var(--success-border)] p-3 text-sm">Dispense from <strong>{fefo.batchNo}</strong> first, expiry {formatDate(new Date(fefo.expiryDate))}, {fefo.remaining} packs left.</p>
            ) : (
              <p className="mt-4 text-sm text-[var(--muted)]">No eligible batch for this medicine right now.</p>
            )}
          </div>
          <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 sm:p-6">
            <h2 className="text-lg font-bold">Register a batch</h2>
            <div className="mt-4 space-y-3 text-sm">
              <label className="block">Medicine
                <select value={reg.medicineId} onChange={(e) => setReg({ ...reg, medicineId: e.target.value })} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--card)] p-2">
                  {MEDICINES.map((m) => <option key={m.id} value={m.id}>{m.name}, GTIN {m.gtin}</option>)}
                </select>
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">Batch number<input type="text" autoComplete="off" value={reg.batchNo} onChange={(e) => setReg({ ...reg, batchNo: e.target.value })} placeholder="PAN-2609" className="no-text-security mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--card)] p-2" /></label>
                <label className="block">Quantity<input type="number" min="1" value={reg.quantity} onChange={(e) => setReg({ ...reg, quantity: e.target.value })} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--card)] p-2" /></label>
                <label className="block">Expiry date<input type="date" value={reg.expiryDate} onChange={(e) => setReg({ ...reg, expiryDate: e.target.value })} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--card)] p-2" /></label>
                <label className="block">Manufacture date<input type="date" value={reg.manufactureDate} onChange={(e) => setReg({ ...reg, manufactureDate: e.target.value })} className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--card)] p-2" /></label>
              </div>
              <label className="block">Supplier<input value={reg.supplier} onChange={(e) => setReg({ ...reg, supplier: e.target.value })} placeholder="Haleon" className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--card)] p-2" /></label>
              <button type="button" onClick={register} className="rounded-lg bg-[var(--lime)] px-4 py-2 text-sm font-semibold text-[var(--on-lime)]">Register batch</button>
              {regMsg && <p className="rounded-lg bg-[var(--background)] border border-[var(--line)] p-3">{regMsg}</p>}
            </div>
          </div>
        </section>

        <section className="animate-fade-up mt-6 rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 sm:p-6" style={{ animationDelay: "180ms" }}>
          <h2 className="text-lg font-bold">Batch registry</h2>
          {state.batches.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--muted)]">No batches registered yet. Register a batch above.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-[13px]">
                <thead><tr className="border-b border-[var(--line)] text-[11px] uppercase tracking-wider text-[var(--muted)]"><th className="py-2 pr-3">Medicine</th><th className="py-2 pr-3">Batch</th><th className="py-2 pr-3">Expiry</th><th className="py-2 pr-6 text-right">Left</th><th className="py-2 pr-3">Status</th><th className="py-2">Supplier</th></tr></thead>
                <tbody>
                  {state.batches.map((b) => (
                    <tr key={b.id} className="border-b border-[var(--row-line)]">
                      <td className="py-2 pr-3 font-semibold">{b.medicineName}</td>
                      <td className="py-2 pr-3 font-mono text-xs">{b.batchNo}{b.exempt ? " (Exempt)" : ""}</td>
                      <td className="py-2 pr-3">{formatDate(new Date(b.expiryDate))}{today ? ` (${daysUntil(new Date(b.expiryDate), today)} days)` : ""}</td>
                      <td className="py-2 pr-6 text-right font-mono">{b.remaining} / {b.quantity}</td>
                      <td className="py-2 pr-3"><span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${b.status === "Active" ? "bg-[var(--brand-soft)] text-[var(--on-brand-soft)]" : "bg-[var(--danger-soft)] text-[var(--danger)]"}`}>{b.status}</span></td>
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
