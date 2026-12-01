"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";

const endpoints = [
  { method: "GET", path: "/api/health", purpose: "Live backend status, latency, row counts, RLS and audit immutability", auth: "Public, no role" },
  { method: "GET", path: "/api/medicines", purpose: "List medicines with GTIN and stock", auth: "Pharmacist, Auditor" },
  { method: "POST", path: "/api/batches", purpose: "Register a batch, validate GTIN and expiry", auth: "Pharmacist only" },
  { method: "GET", path: "/api/batches", purpose: "List batches with expiry risk", auth: "Pharmacist, Auditor" },
  { method: "GET", path: "/api/batches?medicine_id=...&fefo=true", purpose: "FEFO suggestion, earliest expiry first", auth: "Pharmacist only" },
  { method: "POST", path: "/api/dispense", purpose: "Dispense one pack, atomic serial check", auth: "Pharmacist only" },
  { method: "GET", path: "/api/serials/:serial", purpose: "Verify one serial, Used or Available", auth: "Pharmacist, Auditor" },
  { method: "POST", path: "/api/recall", purpose: "Recall a batch, quarantine its serials", auth: "Auditor only" },
  { method: "GET", path: "/api/quarantine", purpose: "List quarantined serials and batches", auth: "Auditor only" },
  { method: "GET", path: "/api/audit-log", purpose: "Immutable audit log, newest first", auth: "Auditor, pharmacist sees own only" },
  { method: "GET", path: "/api/expiry-risk", purpose: "Expiring in 30, 60, 90 days", auth: "Pharmacist, Auditor" },
];

const tables = [
  { name: "medicines", columns: "id, name, gtin (unique), strength, form", note: "GTIN check digit validated on insert." },
  { name: "batches", columns: "id, medicine_id, batch_no, expiry_date, manufacture_date, quantity, quantity_remaining, supplier, status, exempt", note: "Exempt is true when manufacture date is before 9 Oct 2026." },
  { name: "serials", columns: "id, batch_id, gtin, serial (unique), status, dispensed_at, dispensed_by", note: "Unique serial is the duplicate block." },
  { name: "dispenses", columns: "id, serial_id, batch_id, medicine_id, pharmacist_id, dispensed_at", note: "Server time only, never client time." },
  { name: "recalls", columns: "id, batch_id, reason, recalled_by, recalled_at, serials_quarantined", note: "Auditor only, reason required." },
  { name: "audit_log", columns: "id, actor_id, actor_role, action, serial, batch_no, reason, created_at", note: "Append-only, no UPDATE, no DELETE." },
];

const CANVAS_FILTERS: Record<string, string[]> = {
  all: ["counter", "gs1", "api", "auth", "postgres", "audit"],
  fefo: ["gs1", "api", "postgres"],
  recall: ["auth", "postgres", "audit"],
  audit: ["audit"],
};

function FlowBox({ id, eyebrow, name, filter }: { id: string; eyebrow: string; name: string; filter: string }) {
  const highlight = filter === "all" ? id === "api" : (CANVAS_FILTERS[filter] || []).includes(id);
  const dim = filter !== "all" && !(CANVAS_FILTERS[filter] || []).includes(id);
  return (
    <div className={`flex-1 rounded-xl border bg-[var(--card)] p-4 transition-all hover:-translate-y-0.5 ${highlight ? "border-[var(--brand)] ring-1 ring-[var(--brand)]" : "border-[var(--line)]"} ${dim ? "opacity-40" : ""}`}>
      <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--muted)]">{eyebrow}</p>
      <p className="mt-1 font-bold">{name}</p>
    </div>
  );
}

export default function ArchitecturePage() {
  const [health, setHealth] = useState<Record<string, unknown> | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [tab, setTab] = useState("system");
  const [canvasFilter, setCanvasFilter] = useState("all");

  useEffect(() => {
    const started = performance.now();
    fetch("/api/health")
      .then((r) => r.json())
      .then((j) => {
        setLatencyMs(Math.round(performance.now() - started));
        setHealth(j as Record<string, unknown>);
      })
      .catch(() => setHealth(null));
  }, []);

  const counts = (health?.rowCounts as Record<string, number> | undefined) || null;
  const rls = typeof health?.rls === "string" ? health.rls : null;

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl animate-fade-up">
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--link)]">Day 1, P2, Architecture and Security</p>
        <h1 className="mt-2 font-display text-[34px] font-bold sm:text-[40px]">Architecture, stack, and API flow</h1>
        <p className="mt-3 max-w-3xl text-[var(--muted)]">
          Codivaro Pharmacy is a pharmacy-side dispensing hub for DRAP S.R.O. 963(I)/2026.
          Day 1 is frontend, demo data, and a clean API client. Day 2 connects the live
          Neon backend. This page shows the same architecture that is documented in
          ARCHITECTURE.md in the repository.
        </p>

        <div className="mt-6 flex gap-1 border-b border-[var(--line)] text-sm font-semibold" role="tablist">
          {([["system", "System map", "system-map"], ["api", "API explorer", "api-explorer"], ["data", "Data model", "data-model"], ["security", "Security", "security"]] as const).map(([key, label, id]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key}
              onClick={() => { setTab(key); document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }); }}
              className={tab === key ? "-mb-px border-b-2 border-[var(--brand)] px-3 py-2 text-[var(--link)]" : "-mb-px border-b-2 border-transparent px-3 py-2 text-[var(--muted)] hover:text-[var(--foreground)]"}>
              {label}
            </button>
          ))}
        </div>

        <section id="system-map" className="animate-fade-up mt-8 rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-6" style={{ animationDelay: "40ms" }}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[var(--muted)]">Request lifecycle</p>
              <h2 className="mt-1 text-lg font-bold">Workflow canvas</h2>
            </div>
            <a href="/pharmacist" className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-sm font-semibold">Open the counter</a>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {([["all", "Dispense"], ["fefo", "FEFO block"], ["recall", "Recall"], ["audit", "Audit"]] as const).map(([key, label]) => (
              <button key={key} type="button" onClick={() => setCanvasFilter(key)}
                className={canvasFilter === key ? "rounded-full bg-[var(--lime)] px-3 py-1 text-xs font-bold text-[var(--on-lime)]" : "rounded-full border border-[var(--line)] px-3 py-1 text-xs font-semibold text-[var(--muted)]"}>
                {label}
              </button>
            ))}
          </div>
          <div className="mt-4 overflow-x-auto">
            <div className="min-w-[720px] rounded-xl border border-[var(--line)] p-5" style={{ backgroundImage: "radial-gradient(var(--line) 1px, transparent 1px)", backgroundSize: "16px 16px" }}>
              <div className="flex items-stretch gap-2">
                <FlowBox id="counter" eyebrow="Presentation" name="Counter form" filter={canvasFilter} />
                <span className="self-center text-[var(--muted)]">→</span>
                <FlowBox id="gs1" eyebrow="Parser" name="GS1 parser" filter={canvasFilter} />
                <span className="self-center text-[var(--muted)]">→</span>
                <FlowBox id="api" eyebrow="Client middleware" name="API client" filter={canvasFilter} />
              </div>
              <div className="flex justify-end py-1 pr-2"><span className="text-[var(--muted)]">↓</span></div>
              <div className="flex items-stretch gap-2">
                <FlowBox id="audit" eyebrow="Outcome" name="Audit event" filter={canvasFilter} />
                <span className="self-center text-[var(--muted)]">←</span>
                <FlowBox id="postgres" eyebrow="Domain service" name="Dispense function" filter={canvasFilter} />
                <span className="self-center text-[var(--muted)]">←</span>
                <FlowBox id="auth" eyebrow="Authentication" name="Authorize role" filter={canvasFilter} />
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs text-[var(--muted)]">One pack, start to finish. The API client is the frontend middleware, lib/api.ts, so Day 1 works with no backend.</p>
        </section>

        <section className="animate-fade-up mt-8 rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-6" style={{ animationDelay: "60ms" }}>
          <h2 className="text-lg font-bold">Live backend status, GET /api/health</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">Day 1 is honest demo status. Day 2 shows the live Neon connection.</p>
          {!health ? (
            <p className="mt-4 text-sm text-[var(--muted)]">Checking /api/health...</p>
          ) : (
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
              <div className="rounded-lg bg-[var(--background)] p-3"><dt className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Status</dt><dd className="mt-1 font-semibold">{String(health.status || "unknown")}</dd><dd className="text-xs text-[var(--muted)]">Backend: {String(health.backend || "unknown")}</dd></div>
              <div className="rounded-lg bg-[var(--background)] p-3"><dt className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Response latency</dt><dd className="mt-1 font-semibold">{latencyMs === null ? "not measured" : `${latencyMs} ms`}</dd><dd className="text-xs text-[var(--muted)]">Live Postgres: {health.livePostgres ? "yes" : "no"}</dd></div>
              <div className="rounded-lg bg-[var(--background)] p-3"><dt className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">RLS, audit log</dt><dd className="mt-1 font-semibold">{rls || "not connected"}</dd><dd className="text-xs text-[var(--muted)]">Audit immutability: Day 2 trigger, Day 1 append-only store</dd></div>
              {counts && (
                <>
                  <div className="rounded-lg bg-[var(--background)] p-3"><dt className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Batches, seeded</dt><dd className="mt-1 font-semibold">{counts.batches ?? "not reported"}</dd></div>
                  <div className="rounded-lg bg-[var(--background)] p-3"><dt className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Serials, seeded</dt><dd className="mt-1 font-semibold">{counts.serials ?? "not reported"}</dd></div>
                  <div className="rounded-lg bg-[var(--background)] p-3"><dt className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Audit entries, seeded</dt><dd className="mt-1 font-semibold">{counts.auditEntries ?? "not reported"}</dd></div>
                </>
              )}
            </dl>
          )}
        </section>

        <section className="animate-fade-up mt-8 rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-6" style={{ animationDelay: "120ms" }}>
          <h2 className="text-lg font-bold">System flow</h2>
          <ol className="mt-4 space-y-2 text-sm text-[var(--ink-soft)]">
            <li><span className="font-semibold">1. Browser, Next.js:</span> pharmacist pastes a GS1 string at the counter.</li>
            <li><span className="font-semibold">2. GS1 parser, lib/gs1.ts:</span> reads (01) GTIN, (17) expiry, (10) batch, (21) serial, validates the GTIN check digit.</li>
            <li><span className="font-semibold">3. API client, lib/api.ts:</span> request interceptor adds the demo role, response interceptor maps success and failure to one result shape.</li>
            <li><span className="font-semibold">4. Day 2 Route Handler:</span> validates the payload again and checks the role claim from Neon Auth.</li>
            <li><span className="font-semibold">5. Postgres function:</span> locks the serial row, runs every check in one transaction, then marks the serial Used and writes the audit log.</li>
            <li><span className="font-semibold">6. Counter:</span> shows DISPENSED, or BLOCKED with the exact reason.</li>
          </ol>
        </section>

        <section className="animate-fade-up mt-8 grid gap-4 md:grid-cols-3" style={{ animationDelay: "200ms" }}>
          <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-6">
            <h2 className="font-bold">Frontend</h2>
            <p className="mt-2 text-sm text-[var(--muted)]">Next.js 16, App Router, TypeScript, React 19, Tailwind CSS 4. Responsive desktop and mobile.</p>
          </div>
          <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-6">
            <h2 className="font-bold">Hosting</h2>
            <p className="mt-2 text-sm text-[var(--muted)]">Vercel, free tier. HTTPS, preview deployments, environment variables in the dashboard only.</p>
          </div>
          <div className="rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-6">
            <h2 className="font-bold">Backend, Day 2</h2>
            <p className="mt-2 text-sm text-[var(--muted)]">Neon Postgres, Neon Auth, Row-Level Security. Free tier. No paid service anywhere.</p>
          </div>
        </section>

        <section id="api-explorer" className="animate-fade-up mt-8 rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-6" style={{ animationDelay: "180ms" }}>
          <h2 className="text-lg font-bold">API endpoints</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">Day 1 endpoints run through the frontend API client against demo data. Day 2 moves the same endpoints to Next.js Route Handlers backed by Neon.</p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--line)] text-[var(--muted)]">
                  <th className="py-2 pr-3">Method</th>
                  <th className="py-2 pr-3">Path</th>
                  <th className="py-2 pr-3">Purpose</th>
                  <th className="py-2">Auth</th>
                </tr>
              </thead>
              <tbody>
                {endpoints.map((e) => (
                  <tr key={e.path} className="border-b border-[var(--row-line)] align-top">
                    <td className="py-2 pr-3 font-mono text-xs font-semibold">{e.method}</td>
                    <td className="py-2 pr-3 font-mono text-xs">{e.path}</td>
                    <td className="py-2 pr-3">{e.purpose}</td>
                    <td className="py-2">{e.auth}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section id="security" className="animate-fade-up mt-8 rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-6" style={{ animationDelay: "240ms" }}>
          <h2 className="text-lg font-bold">Security boundaries</h2>
          <div className="mt-4 grid gap-4 text-sm md:grid-cols-2">
            <div>
              <h3 className="font-semibold">Environment isolation</h3>
              <p className="mt-1 text-[var(--muted)]">Secrets live only in .env.local, never committed. DATABASE_URL never reaches the browser.</p>
            </div>
            <div>
              <h3 className="font-semibold">Auth guards</h3>
              <p className="mt-1 text-[var(--muted)]">Day 1 demo roles with route guards. Day 2 Neon Auth, JWT role claim checked on every request.</p>
            </div>
            <div>
              <h3 className="font-semibold">Row-Level Security, Day 2</h3>
              <p className="mt-1 text-[var(--muted)]">Pharmacist dispenses through the dispense function only. Auditor recalls only. No role can UPDATE or DELETE the audit log.</p>
            </div>
            <div>
              <h3 className="font-semibold">Server-side rules</h3>
              <p className="mt-1 text-[var(--muted)]">FEFO, duplicate, expired, and recalled checks run in a Postgres transaction with a row lock. Client-side validation is never a security boundary.</p>
            </div>
          </div>
        </section>

        <section id="data-model" className="animate-fade-up mt-8 rounded-xl border border-[var(--foreground)]/15 bg-[var(--card)] p-6" style={{ animationDelay: "300ms" }}>
          <h2 className="text-lg font-bold">Data model</h2>
          <div className="mt-4 space-y-3">
            {tables.map((t) => (
              <div key={t.name} className="rounded-lg bg-[var(--background)] p-4">
                <p className="font-mono text-sm font-semibold">{t.name}</p>
                <p className="mt-1 font-mono text-xs text-[var(--muted)]">{t.columns}</p>
                <p className="mt-1 text-sm text-[var(--muted)]">{t.note}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="animate-fade-up mt-8 rounded-xl border border-[var(--success-border)] bg-[var(--brand-soft)] p-6" style={{ animationDelay: "340ms" }}>
          <h2 className="text-lg font-bold">Regulatory note</h2>
          <p className="mt-2 text-sm text-[var(--ink-soft)]">
            DRAP S.R.O. 963(I)/2026, dated 9 June 2026, mandatory from 9 October 2026.
            GS1 DataMatrix, (01) GTIN, (17) expiry, (10) batch, (21) serial.
            Pre-9 October 2026 batches are Exempt and remain legal, shown as Exempt, never as fake.
            No live DRAP connection is claimed. The registry here is demo and seeded, mirroring the DRAP format.
            The Government consumer app is Mehfooz Dawa, drugtrace.dra.gov.pk, a separate consumer product.
          </p>
          <p className="mt-3 text-sm">
            <Link href="/" className="font-semibold text-[var(--link)] underline">Back to home</Link>
            {" | "}
            <Link href="/login" className="font-semibold text-[var(--link)] underline">Open the demo login</Link>
          </p>
        </section>
      </div>
    </AppShell>
  );
}
