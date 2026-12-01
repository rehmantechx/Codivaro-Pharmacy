"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import DataMatrix from "@/components/DataMatrix";
import { PHARMACY_NAME } from "@/lib/demo-data";
import { daysUntil, formatDate, todayPKT } from "@/lib/gs1";
import { loadState, blockedSerialBreakdown, type StoreState } from "@/lib/store";

const GS1_DEMO = "(01)89640001234560(17)261231(10)PAN-2503(21)D4E5F6A7B8C9";

// Layout inspiration, not content: MarginGuard workbench (main standard),
// PrimeRx at-a-glance dashboard (all key metrics on one screen),
// PioneerRx station workflow (a pack journeys through stations, exceptions stay visible in queues),
// TraceLink serial event history (per-serial event history, event counts by action, search by lot and serial).
const STATIONS = [
  { n: "1", name: "Register", text: "Batch in, GTIN check digit validated, Exempt flagged." },
  { n: "2", name: "Scan", text: "GS1 DataMatrix pasted at the counter, or a serial typed." },
  { n: "3", name: "Verify", text: "GTIN, batch, recalled, duplicate, expiry, checked in order." },
  { n: "4", name: "Dispense", text: "FEFO first, serial marked Used, audit entry written." },
  { n: "5", name: "Audit", text: "Every event kept, newest first, nothing edited or deleted." },
];

export default function Home() {
  const [state, setState] = useState<StoreState | null>(null);
  const [health, setHealth] = useState<{ livePostgres: boolean } | null>(null);
  const [today, setToday] = useState<Date | null>(null);

  useEffect(() => {
    // todayPKT() reads the current time, so it runs in useEffect, not at
    // render, or the Next.js prerender blocks it.
    setToday(todayPKT());
    setState(loadState());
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
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <div className="h-10 w-64 animate-pulse rounded bg-[#d9d4c5]" />
          <p className="mt-4 text-sm text-[#5f5c52]">Loading overview...</p>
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
    { label: "Expired", count: batches.filter((b) => new Date(b.expiryDate) < today && b.status !== "Recalled").length, color: "#b42318" },
    { label: "0-30 days", count: expiring30.length, color: "#b45309" },
    { label: "31-90 days", count: expiring90.length, color: "#d9a441" },
    { label: "91-180 days", count: active.filter((b) => { const d = daysUntil(new Date(b.expiryDate), today); return d > 90 && d <= 180; }).length, color: "#1e4d2b" },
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

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {/* Page header, MarginGuard pattern: title, subtitle, actions right */}
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-[34px] font-bold leading-tight sm:text-[40px]">Overview</h1>
            <p className="mt-1 text-sm text-[#5f5c52]">
              Dispensing, expiry risk, and blocked packs for {PHARMACY_NAME}. DRAP S.R.O. 963(I)/2026, PKT (UTC+5).
            </p>
            <p className="mt-2">
              <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${health?.livePostgres ? "bg-[#e4efe3] text-[#1e4d2b]" : "bg-[#f3f0e8] text-[#5f5c52]"}`}>
                {health?.livePostgres ? "Live Postgres" : "Demo Mode"}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/pharmacist" className="rounded-lg bg-[#c8f04a] px-4 py-2.5 text-sm font-semibold text-[#16161a] hover:bg-[#a8d92e]">
              Open the counter
            </Link>
            <Link href="/auditor" className="rounded-lg border border-[#16161a] bg-white px-4 py-2.5 text-sm font-semibold hover:bg-[#f3f0e8]">
              View audit log
            </Link>
          </div>
        </header>

        {/* Big numbers, serif display */}
        <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[#16161a]/15 bg-white p-5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5f5c52]">Serials dispensed</p>
            <p className="font-display mt-1 text-[42px] font-bold leading-none">{used.length}</p>
            <p className="mt-2 text-xs text-[#5f5c52]">of {serials.length} tracked serials, demo data</p>
          </div>
          <div className="rounded-xl border border-[#16161a]/15 bg-white p-5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5f5c52]">Active batches</p>
            <p className="font-display mt-1 text-[42px] font-bold leading-none">{active.length}</p>
            <p className="mt-2 text-xs text-[#5f5c52]">{batches.length} batches registered in total</p>
          </div>
          <div className="rounded-xl border border-[#16161a]/15 bg-white p-5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5f5c52]">Expiring in 30 days</p>
            <p className="font-display mt-1 text-[42px] font-bold leading-none text-[#b45309]">{expiring30.length}</p>
            <p className="mt-2 text-xs text-[#5f5c52]">{expiring90.length} more in 31-90 days</p>
          </div>
          <div className="rounded-xl border border-[#16161a]/15 bg-white p-5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5f5c52]">Serials blocked</p>
            <p className="font-display mt-1 text-[42px] font-bold leading-none text-[#b42318]">{blocked.blocked}</p>
            <p className="mt-2 text-xs text-[#5f5c52]">{blockedParts.length > 0 ? blockedParts.join(", ") : "none"}</p>
          </div>
        </section>

        {/* Expiry chart + counter card */}
        <section className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-[#16161a]/15 bg-white p-5">
            <h2 className="text-base font-bold">Expiry risk by bucket</h2>
            <p className="mt-0.5 text-xs text-[#5f5c52]">Batches by days to expiry, {nonRecalled.length} non-recalled batches. Expired and recalled are never suggested for FEFO.</p>
            <div className="mt-5 space-y-3">
              {buckets.map((b) => (
                <div key={b.label} className="flex items-center gap-3 text-sm">
                  <span className="w-24 shrink-0 text-xs font-medium text-[#5f5c52]">{b.label}</span>
                  <span className="h-5 flex-1 rounded-sm bg-[#f3f0e8]">
                    <span className="block h-5 rounded-sm" style={{ width: `${(b.count / maxBucket) * 100}%`, background: b.color }} />
                  </span>
                  <span className="w-6 text-right font-mono text-xs font-bold">{b.count}</span>
                </div>
              ))}
            </div>
            <h3 className="mt-6 text-sm font-bold">Serial events, audit log</h3>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {eventCounts.map((e) => (
                <span key={e.action} className="rounded-full border border-[#d9d4c5] bg-[#f3f0e8] px-3 py-1 font-mono font-semibold">
                  {e.action}: {e.count}
                </span>
              ))}
              <span className="rounded-full border border-[#d9d4c5] bg-[#f3f0e8] px-3 py-1 font-mono font-semibold">Total: {audit.length}</span>
            </div>
          </div>

          <div className="rounded-xl border border-[#16161a]/15 bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5f5c52]">Counter, live demo</p>
                <h2 className="mt-1 text-lg font-bold">Panadol Extra 500mg</h2>
                <p className="text-xs text-[#5f5c52]">Batch PAN-2503, Haleon, Exempt, FEFO first</p>
              </div>
              <span className="rounded-full bg-[#e4efe3] px-3 py-1 text-xs font-bold text-[#1e4d2b]">DISPENSED</span>
            </div>
            <div className="mt-4 flex gap-4">
              <div className="w-32 shrink-0">
                <DataMatrix text={GS1_DEMO} label="GS1 DataMatrix, pack PAN-2503" />
              </div>
              <dl className="grid flex-1 grid-cols-2 gap-2 text-sm">
                <div className="rounded-lg bg-[#f3f0e8] p-2.5"><dt className="text-[10px] font-semibold uppercase tracking-wider text-[#5f5c52]">GTIN (01)</dt><dd className="font-mono text-xs font-semibold">89640001234560</dd></div>
                <div className="rounded-lg bg-[#f3f0e8] p-2.5"><dt className="text-[10px] font-semibold uppercase tracking-wider text-[#5f5c52]">Expiry (17)</dt><dd className="text-xs font-semibold">{fefoPack ? formatDate(new Date(fefoPack.expiryDate)) : "31 Dec 2026"}</dd></div>
                <div className="rounded-lg bg-[#f3f0e8] p-2.5"><dt className="text-[10px] font-semibold uppercase tracking-wider text-[#5f5c52]">Batch (10)</dt><dd className="font-mono text-xs font-semibold">PAN-2503</dd></div>
                <div className="rounded-lg bg-[#f3f0e8] p-2.5"><dt className="text-[10px] font-semibold uppercase tracking-wider text-[#5f5c52]">Serial (21)</dt><dd className="font-mono text-xs font-semibold">D4E5F6A7B8C9</dd></div>
              </dl>
            </div>
            <p className="mt-4 rounded-lg bg-[#e4efe3] px-3 py-2.5 text-sm text-[#1e4d2b]">Verified, GTIN check digit passed. FEFO first, earliest expiry in stock. Exempt batch, manufactured before 9 Oct 2026, legal to dispense. Serial marked Used, audit entry written.</p>
          </div>
        </section>

        {/* Station workflow, PioneerRx pattern: a pack journeys through stations */}
        <section className="mt-4 rounded-xl border border-[#16161a]/15 bg-white p-5">
          <h2 className="text-base font-bold">Counter stations, one pack, start to finish</h2>
          <ol className="mt-4 grid gap-4 md:grid-cols-5">
            {STATIONS.map((s, i) => (
              <li key={s.n} className="border-t-2 border-[#1e4d2b] pt-3">
                <p className="font-mono text-xs font-bold text-[#1e4d2b]">{s.n}{i < STATIONS.length - 1 ? " →" : ""}</p>
                <h3 className="mt-1.5 text-sm font-bold">{s.name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#5f5c52]">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Queues, PioneerRx pattern: exceptions stay visible in queues */}
        <section className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-[#16161a]/15 bg-white p-5">
            <h2 className="text-base font-bold">Expiry queue, priority</h2>
            <p className="mt-0.5 text-xs text-[#5f5c52]">Active batches, earliest expiry first. This is the FEFO order.</p>
            <table className="mt-3 w-full text-left text-[13px]">
              <thead><tr className="border-b border-[#d9d4c5] text-[11px] uppercase tracking-wider text-[#5f5c52]"><th className="py-2 pr-2">Batch</th><th className="py-2 pr-2">Medicine</th><th className="py-2 pr-2 text-right">Left</th><th className="py-2 text-right">Days</th></tr></thead>
              <tbody>
                {expiryQueue.map((b) => (
                  <tr key={b.id} className="border-b border-[#f0ede4]">
                    <td className="py-2 pr-2 font-mono text-xs font-semibold">{b.batchNo}</td>
                    <td className="py-2 pr-2">{b.medicineName}</td>
                    <td className="py-2 pr-2 text-right font-mono">{b.remaining} / {b.quantity}</td>
                    <td className="py-2 text-right font-semibold">{daysUntil(new Date(b.expiryDate), today)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="rounded-xl border border-[#16161a]/15 bg-white p-5">
            <h2 className="text-base font-bold">Blocked queue</h2>
            <p className="mt-0.5 text-xs text-[#5f5c52]">Serials that must never dispense. Quarantined, expired, or recalled.</p>
            {blockedSerials.length === 0 ? (
              <p className="mt-3 text-sm text-[#5f5c52]">No blocked serials.</p>
            ) : (
              <table className="mt-3 w-full text-left text-[13px]">
                <thead><tr className="border-b border-[#d9d4c5] text-[11px] uppercase tracking-wider text-[#5f5c52]"><th className="py-2 pr-2">Serial</th><th className="py-2 pr-2">Medicine</th><th className="py-2 text-right">Reason</th></tr></thead>
                <tbody>
                  {blockedSerials.map((s) => (
                    <tr key={s.serial} className="border-b border-[#f0ede4]">
                      <td className="py-2 pr-2 font-mono text-xs font-semibold">{s.serial}</td>
                      <td className="py-2 pr-2">{s.medicineName}, {s.batchNo}</td>
                      <td className="py-2 text-right"><span className="rounded-full bg-[#fdecea] px-2.5 py-0.5 text-[11px] font-bold text-[#b42318]">{s.status === "Quarantined" ? "RECALLED" : "EXPIRED"}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/pharmacist" className="rounded-lg bg-[#c8f04a] px-4 py-2 text-sm font-semibold">Verify and dispense a pack</Link>
              <Link href="/auditor" className="rounded-lg border border-[#16161a] bg-white px-4 py-2 text-sm font-semibold">Review open blocks</Link>
            </div>
          </div>
        </section>

        {/* Why pharmacy-side + roles */}
        <section className="mt-4 grid gap-4 lg:grid-cols-5">
          <div className="rounded-xl bg-[#16161a] p-5 text-white sm:p-6 lg:col-span-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#c8f04a]">Why pharmacy-side, not another consumer scan</p>
            <h2 className="font-display mt-2 text-[22px] font-bold leading-snug">The check has to happen before dispensing, not after purchase.</h2>
            <p className="mt-3 text-sm leading-relaxed text-[#d8d3c5]">
              The Government of Pakistan launched the Mehfooz Dawa consumer app on 26 November 2026,
              with verification through drugtrace.dra.gov.pk. That serves the consumer after purchase.
              Codivaro Pharmacy serves the pharmacist at the counter, before dispensing, with duplicate
              blocking, FEFO, recall quarantine, and an immutable audit log. No live DRAP connection
              is claimed. The registry here is demo and seeded data, mirroring the DRAP GS1 format.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-[#d8d3c5]">
              Regulation: DRAP S.R.O. 963(I)/2026, dated 9 June 2026, mandatory from 9 October 2026.
              GS1 DataMatrix: (01) GTIN, (17) expiry, (10) batch, (21) serial.
              Pre-9 October 2026 batches are Exempt and remain legal, shown as Exempt, never as fake.
            </p>
          </div>
          <div className="grid gap-4 lg:col-span-2">
            <div className="rounded-xl border border-[#16161a]/15 bg-white p-5">
              <h2 className="font-bold">Pharmacist</h2>
              <p className="mt-1 text-sm text-[#5f5c52]">Register batches, scan and dispense packs, view expiry risk and FEFO suggestions.</p>
              <Link href="/login" className="mt-3 inline-block font-semibold text-[#1e4d2b] underline">Sign in as Demo Pharmacist</Link>
            </div>
            <div className="rounded-xl border border-[#16161a]/15 bg-white p-5">
              <h2 className="font-bold">Medical Auditor</h2>
              <p className="mt-1 text-sm text-[#5f5c52]">Read the immutable audit log, run a batch recall, view quarantine and expiry risk.</p>
              <Link href="/login" className="mt-3 inline-block font-semibold text-[#1e4d2b] underline">Sign in as Demo Auditor</Link>
            </div>
          </div>
        </section>

        <p className="py-6 text-center text-xs text-[#5f5c52]">
          Demo data only. {PHARMACY_NAME}. Team Codivaro: Abdur Rehman, Fa25-BSCS-201, and M. Awais, Fa25-BSCS-227. Day 2 database: Neon Postgres.
        </p>
      </div>
    </AppShell>
  );
}
