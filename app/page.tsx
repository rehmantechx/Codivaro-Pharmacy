"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import DataMatrix from "@/components/DataMatrix";
import { PHARMACY_NAME } from "@/lib/demo-data";
import { daysUntil, formatDate, todayPKT } from "@/lib/gs1";
import { api } from "@/lib/api";
import { loadState, blockedSerialBreakdown, type StoreState } from "@/lib/store";

const GS1_DEMO = "(01)89640001234560(17)261231(10)PAN-2503(21)D4E5F6A7B8C9";

// Layout inspiration, not content: MarginGuard workbench (main standard),
// PrimeRx at-a-glance dashboard (all key metrics on one screen),
// PioneerRx station workflow (a pack journeys through stations, exceptions stay visible in queues),
// TraceLink serial event history (per-serial event history, event counts by action, search by lot and serial).
const STATIONS = [
  { n: "1", name: "Register", text: "Batch in. GTIN validated. Exempt flagged." },
  { n: "2", name: "Scan", text: "Paste the GS1 DataMatrix, or type a serial." },
  { n: "3", name: "Verify", text: "GTIN, batch, recall, duplicate, expiry." },
  { n: "4", name: "Dispense", text: "FEFO first. Serial marked Used." },
  { n: "5", name: "Audit", text: "Every event kept, newest first." },
];

// Audit pills show human labels, never raw database enum names.
const ACTION_LABELS: Record<string, string> = {
  BATCH_REGISTERED: "Registered",
  DISPENSED: "Dispensed",
  RECALL_RUN: "Recalled",
  BLOCKED_DUPLICATE: "Duplicate Blocked",
  BLOCKED_EXPIRED: "Expired Blocked",
  BLOCKED_EXPIRY_MISMATCH: "Expiry Mismatch",
  BLOCKED_FEFO: "FEFO Blocked",
  BLOCKED_FORMAT: "Format Blocked",
  BLOCKED_GTIN: "GTIN Blocked",
  BLOCKED_MISMATCH: "Mismatch Blocked",
  BLOCKED_OUT_OF_STOCK: "Out of Stock",
  BLOCKED_RECALLED: "Recalled Blocked",
  BLOCKED_UNKNOWN: "Unknown Blocked",
};
function humanActionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function Home() {
  const [state, setState] = useState<StoreState | null>(null);
  const [health, setHealth] = useState<{ livePostgres: boolean } | null>(null);
  const [today, setToday] = useState<Date | null>(null);

  useEffect(() => {
    // todayPKT() reads the current time, so it runs in useEffect, not at
    // render, or the Next.js prerender blocks it.
    setToday(todayPKT());
    api.getState().then((res) => {
      if (res.ok && res.data) setState(res.data);
      else setState(loadState());
    });
    fetch("/api/health")
      .then((r) => r.json())
      .then((j) => setHealth({ livePostgres: !!j.livePostgres }))
      .catch(() => setHealth(null));
    const onStorage = () => setState(loadState());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  if (!state || !today) {
    return (
      <AppShell>
        <div className="mx-auto max-w-6xl animate-fade-up">
          <div className="h-10 w-64 animate-pulse rounded bg-[var(--line)]" />
          <p className="mt-4 text-sm text-[var(--muted)]">Loading overview...</p>
        </div>
      </AppShell>
    );
  }

  const batches = state.batches;
  const serials = state.serials;
  const audit = state.audit;
  const active = batches.filter((b) => b.status === "Active");
  const nonRecalled = batches.filter((b) => b.status !== "Recalled");
  const expiring30 = active.filter((b) => { const d = daysUntil(new Date(b.expiryDate), today); return d >= 0 && d <= 30; });
  const expiring90 = active.filter((b) => { const d = daysUntil(new Date(b.expiryDate), today); return d > 30 && d <= 90; });
  const used = serials.filter((s) => s.status === "Used");
  // One shared helper computes the blocked count and its breakdown, so the
  // big number and the subtitle can never disagree. See lib/store.ts.
  const blocked = blockedSerialBreakdown(state);
  const blockedSerials = serials.filter((s) => {
    const batch = batches.find((b) => b.batchNo === s.batchNo);
    return s.status === "Quarantined" || batch?.status === "Expired" || batch?.status === "Recalled";
  });
  const blockedParts = [
    blocked.quarantined > 0 ? `${blocked.quarantined} quarantined` : null,
    blocked.expired > 0 ? `${blocked.expired} expired` : null,
    blocked.recalled > 0 ? `${blocked.recalled} recalled` : null,
  ].filter((p): p is string => p !== null);
  const expiryQueue = [...active].sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime()).slice(0, 5);
  const buckets = [
    { label: "Expired", count: batches.filter((b) => new Date(b.expiryDate) < today && b.status !== "Recalled").length, color: "var(--danger)" },
    { label: "0-30 days", count: expiring30.length, color: "#ea580c" },
    { label: "31-90 days", count: expiring90.length, color: "#eab308" },
    { label: "91-180 days", count: active.filter((b) => { const d = daysUntil(new Date(b.expiryDate), today); return d > 90 && d <= 180; }).length, color: "var(--brand)" },
    { label: "Over 180 days", count: active.filter((b) => daysUntil(new Date(b.expiryDate), today) > 180).length, color: "#5b7a68" },
  ];
  const maxBucket = Math.max(1, ...buckets.map((b) => b.count));
  // One pill for every action present in the log, so the pills always sum to Total.
  const eventCounts = Object.entries(
    audit.reduce<Record<string, number>>((acc, a) => {
      acc[a.action] = (acc[a.action] || 0) + 1;
      return acc;
    }, {}),
  )
    .map(([action, count]) => ({ action, count }))
    .sort((a, b) => b.count - a.count || a.action.localeCompare(b.action));
  const fefoPack = batches.find((b) => b.batchNo === "PAN-2503") || null;
  const demoSerial = serials.find((s) => s.serial === "D4E5F6A7B8C9");
  const counterBadge = demoSerial?.status === "Used" ? "DISPENSED" : demoSerial?.status === "Quarantined" ? "QUARANTINED" : "AVAILABLE";

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl animate-fade-up">
        {/* Page header, MarginGuard pattern: title, subtitle, actions right */}
        <header className="animate-fade-up flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-[34px] font-bold leading-tight sm:text-[40px]">Overview</h1>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Dispensing, expiry risk, and blocked packs for {PHARMACY_NAME}. DRAP S.R.O. 963(I)/2026, PKT (UTC+5).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/pharmacist" className="rounded-lg bg-[var(--lime)] px-4 py-2.5 text-sm font-semibold text-[var(--on-lime)] hover:bg-[var(--lime-dark)]">
              Open the counter
            </Link>
            <Link href="/auditor" className="rounded-lg border border-[var(--foreground)] bg-[var(--card)] px-4 py-2.5 text-sm font-semibold hover:bg-[var(--background)]">
              View audit log
            </Link>
          </div>
        </header>

        {/* Big numbers, serif display */}
        <section className="animate-fade-up mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" style={{ animationDelay: "60ms" }}>
          <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 transition-transform hover:-translate-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Serials dispensed</p>
            <p className="font-display mt-1 text-[42px] font-bold leading-none">{used.length}</p>
            <p className="mt-2 text-xs text-[var(--muted)]">of {serials.length} tracked serials, demo data</p>
          </div>
          <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 transition-transform hover:-translate-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Active batches</p>
            <p className="font-display mt-1 text-[42px] font-bold leading-none">{active.length}</p>
            <p className="mt-2 text-xs text-[var(--muted)]">{batches.length} batches registered in total</p>
          </div>
          <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 transition-transform hover:-translate-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Expiring in 30 days</p>
            <p className="font-display mt-1 text-[42px] font-bold leading-none text-[var(--amber)]">{expiring30.length}</p>
            <p className="mt-2 text-xs text-[var(--muted)]">{expiring90.length} more in 31-90 days</p>
          </div>
          <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 transition-transform hover:-translate-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Serials blocked</p>
            <p className="font-display mt-1 text-[42px] font-bold leading-none text-[var(--danger)]">{blocked.blocked}</p>
            <p className="mt-2 text-xs text-[var(--muted)]">{blockedParts.length > 0 ? blockedParts.join(", ") : "none"}</p>
          </div>
        </section>

        {/* Expiry chart + counter card */}
        <section className="animate-fade-up mt-6 grid gap-4 lg:grid-cols-2" style={{ animationDelay: "120ms" }}>
          <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 transition-transform hover:-translate-y-0.5">
            <h2 className="text-base font-bold">Expiry risk by bucket</h2>
            <p className="mt-0.5 text-xs text-[var(--muted)]">Batches by days to expiry. Expired and recalled are never suggested.</p>
            <div className="mt-5 space-y-3">
              {buckets.map((b) => (
                <div key={b.label} className="flex items-center gap-3 text-sm">
                  <span className="w-24 shrink-0 text-xs font-medium text-[var(--muted)]">{b.label}</span>
                  <span className="h-4 flex-1 rounded-full bg-[var(--line)]">
                    <span className="block h-4 rounded-full" style={{ width: `${(b.count / maxBucket) * 100}%`, background: b.color }} />
                  </span>
                  <span className="w-6 text-right font-mono text-xs font-bold">{b.count}</span>
                </div>
              ))}
            </div>
            <h3 className="mt-6 border-t border-[var(--line)] pt-4 text-sm font-bold">Serial events, audit log</h3>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {eventCounts.map((e) => (
                <span key={e.action} className="rounded-full border border-[var(--line)] bg-[var(--background)] px-3 py-1 font-semibold">
                  {humanActionLabel(e.action)}: {e.count}
                </span>
              ))}
              <span className="rounded-full border border-[var(--line)] bg-[var(--background)] px-3 py-1 font-semibold">Total: {audit.length}</span>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 transition-transform hover:-translate-y-0.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Counter, live demo</p>
                <h2 className="mt-1 text-lg font-bold">Panadol Extra 500mg</h2>
                <p className="text-xs text-[var(--muted)]">Batch PAN-2503, Haleon, Exempt, FEFO first</p>
              </div>
              <span className="rounded-full bg-[var(--brand-soft)] px-3 py-1 text-xs font-bold text-[var(--on-brand-soft)]">{counterBadge}</span>
            </div>
            <div className="mt-4 grid grid-cols-[176px_1fr] items-start gap-4">
              <div className="min-w-0">
                <DataMatrix text={GS1_DEMO} label="GS1 DataMatrix" />
              </div>
              <dl className="grid flex-1 grid-cols-2 content-start gap-2 self-start text-sm">
                <div className="rounded-lg bg-[var(--background)] p-3"><dt className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">GTIN (01)</dt><dd className="pr-3 font-mono text-[11px] font-semibold tabular-nums">89640001234560</dd></div>
                <div className="rounded-lg bg-[var(--background)] p-3"><dt className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">Expiry (17)</dt><dd className="text-xs font-semibold">{fefoPack ? formatDate(new Date(fefoPack.expiryDate)) : "31 Dec 2026"}</dd></div>
                <div className="rounded-lg bg-[var(--background)] p-3"><dt className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">Batch (10)</dt><dd className="font-mono text-xs font-semibold">PAN-2503</dd></div>
                <div className="rounded-lg bg-[var(--background)] p-3"><dt className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">Serial (21)</dt><dd className="font-mono text-xs font-semibold">D4E5F6A7B8C9</dd></div>
              </dl>
            </div>
            <p className="mt-4 rounded-lg bg-[var(--brand-soft)] px-3 py-2.5 text-sm text-[var(--on-brand-soft)]">Verified. GTIN check digit passed. FEFO first. Exempt batch, legal to dispense.</p>
          </div>
        </section>

        {/* Station workflow, PioneerRx pattern: a pack journeys through stations */}
        <section className="animate-fade-up mt-6 rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5" style={{ animationDelay: "180ms" }}>
          <h2 className="text-base font-bold">Counter stations, one pack, start to finish</h2>
          <ol className="mt-4 grid gap-4 md:grid-cols-5">
            {STATIONS.map((s, i) => (
              <li key={s.n} className="border-t-2 border-[var(--brand)] pt-3">
                <p className="font-mono text-xs font-bold text-[var(--link)]">{s.n}{i < STATIONS.length - 1 ? " →" : ""}</p>
                <h3 className="mt-1.5 text-sm font-bold">{s.name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Queues, PioneerRx pattern: exceptions stay visible in queues */}
        <section className="animate-fade-up mt-6 grid gap-4 lg:grid-cols-2" style={{ animationDelay: "240ms" }}>
          <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 transition-transform hover:-translate-y-0.5">
            <h2 className="text-base font-bold">Expiry queue, priority</h2>
            <p className="mt-0.5 text-xs text-[var(--muted)]">Active batches, earliest expiry first.</p>
            <table className="mt-3 w-full text-left text-[13px]">
              <thead><tr className="border-b border-[var(--line)] text-[11px] uppercase tracking-wider text-[var(--muted)]"><th className="py-2 pr-2">Batch</th><th className="py-2 pr-2">Medicine</th><th className="py-2 pr-2 text-right">Left</th><th className="py-2 text-right">Days</th></tr></thead>
              <tbody>
                {expiryQueue.map((b) => (
                  <tr key={b.id} className="border-b border-[var(--row-line)]">
                    <td className="py-2 pr-2 font-mono text-xs font-semibold">{b.batchNo}</td>
                    <td className="py-2 pr-2">{b.medicineName}</td>
                    <td className="py-2 pr-2 text-right font-mono">{b.remaining} / {b.quantity}</td>
                    <td className="py-2 text-right font-semibold">{daysUntil(new Date(b.expiryDate), today)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 transition-transform hover:-translate-y-0.5">
            <h2 className="text-base font-bold">Blocked queue</h2>
            <p className="mt-0.5 text-xs text-[var(--muted)]">Serials that must never dispense.</p>
            {blockedSerials.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--muted)]">No blocked serials.</p>
            ) : (
              <table className="mt-3 w-full text-left text-[13px]">
                <thead><tr className="border-b border-[var(--line)] text-[11px] uppercase tracking-wider text-[var(--muted)]"><th className="py-2 pr-2">Serial</th><th className="py-2 pr-2">Medicine</th><th className="py-2 text-right">Reason</th></tr></thead>
                <tbody>
                  {blockedSerials.map((s) => (
                    <tr key={s.serial} className="border-b border-[var(--row-line)]">
                      <td className="py-2 pr-2 font-mono text-xs font-semibold">{s.serial}</td>
                      <td className="py-2 pr-2">{s.medicineName}, {s.batchNo}</td>
                      <td className="py-2 text-right"><span className="rounded-full bg-[var(--danger-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--danger)]">{s.status === "Quarantined" ? "RECALLED" : "EXPIRED"}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/pharmacist" className="rounded-lg bg-[var(--lime)] text-[var(--on-lime)] px-4 py-2 text-sm font-semibold">Verify and dispense a pack</Link>
              <Link href="/auditor" className="rounded-lg border border-[var(--foreground)] bg-[var(--card)] px-4 py-2 text-sm font-semibold">Review open blocks</Link>
            </div>
          </div>
        </section>

        {/* Why pharmacy-side + roles */}
        <section className="animate-fade-up mt-6 grid gap-4 lg:grid-cols-5" style={{ animationDelay: "300ms" }}>
          <div className="rounded-xl bg-[var(--panel)] p-5 text-white sm:p-6 lg:col-span-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--lime)]">Why pharmacy-side, not another consumer scan</p>
            <h2 className="font-display mt-2 text-[22px] font-bold leading-snug">The check has to happen before dispensing, not after purchase.</h2>
            <p className="mt-3 text-sm leading-relaxed text-[#d8d3c5]">
              Mehfooz Dawa verifies medicine after purchase. Codivaro checks it before
              dispensing: duplicate blocking, FEFO, recall quarantine, and an immutable audit log.
              No live DRAP connection is claimed. The registry is seeded demo data in the DRAP GS1 format.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-[#d8d3c5]">
              DRAP S.R.O. 963(I)/2026, mandatory from 9 Oct 2026.
              GS1: (01) GTIN, (17) expiry, (10) batch, (21) serial.
              Pre-9 Oct 2026 batches are Exempt.
            </p>
          </div>
          <div className="grid gap-4 lg:col-span-2">
            <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 transition-transform hover:-translate-y-0.5">
              <h2 className="font-bold">Pharmacist</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">Register, scan, dispense. Expiry risk and FEFO.</p>
              <Link href="/login" className="mt-3 inline-block font-semibold text-[var(--link)] underline">Sign in as Demo Pharmacist</Link>
            </div>
            <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-5 transition-transform hover:-translate-y-0.5">
              <h2 className="font-bold">Medical Auditor</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">Audit log, batch recall, quarantine list.</p>
              <Link href="/login" className="mt-3 inline-block font-semibold text-[var(--link)] underline">Sign in as Demo Auditor</Link>
            </div>
          </div>
        </section>

        <p className="py-6 text-center text-xs text-[var(--muted)]">
          Demo data only. {PHARMACY_NAME}. Team Codivaro: Abdur Rehman, Fa25-BSCS-201, and M. Awais, Fa25-BSCS-227. Day 2 database: Neon Postgres.
        </p>
      </div>
    </AppShell>
  );
}
