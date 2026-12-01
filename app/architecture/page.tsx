import Link from "next/link";

const endpoints = [
  { method: "GET", path: "/api/medicines", purpose: "List medicines with GTIN and stock", auth: "Pharmacist, Auditor" },
  { method: "POST", path: "/api/batches", purpose: "Register a batch, validate GTIN and expiry", auth: "Pharmacist only" },
  { method: "GET", path: "/api/batches", purpose: "List batches with expiry risk", auth: "Pharmacist, Auditor" },
  { method: "GET", path: "/api/batches?medicine_id=...&fefo=true", purpose: "FEFO suggestion, earliest expiry first", auth: "Pharmacist only" },
  { method: "POST", path: "/api/dispense", purpose: "Dispense one pack, atomic serial check", auth: "Pharmacist only" },
  { method: "GET", path: "/api/serials/:serial", purpose: "Verify one serial, Used or Available", auth: "Pharmacist, Auditor" },
  { method: "POST", path: "/api/recall", purpose: "Recall a batch, quarantine its serials", auth: "Auditor only" },
  { method: "GET", path: "/api/quarantine", purpose: "List quarantined serials and batches", auth: "Auditor only" },
  { method: "GET", path: "/api/audit-log", purpose: "Immutable audit log, newest first", auth: "Auditor, pharmacist sees own only" },
  { method: "GET", path: "/api/expiry-risk", purpose: "Expiring in 30, 60, 90 days, value at risk", auth: "Pharmacist, Auditor" },
];

const tables = [
  { name: "medicines", columns: "id, name, gtin (unique), strength, form", note: "GTIN check digit validated on insert." },
  { name: "batches", columns: "id, medicine_id, batch_no, expiry_date, manufacture_date, quantity, quantity_remaining, supplier, status, exempt", note: "Exempt is true when manufacture date is before 9 Oct 2026." },
  { name: "serials", columns: "id, batch_id, gtin, serial (unique), status, dispensed_at, dispensed_by", note: "Unique serial is the duplicate block." },
  { name: "dispenses", columns: "id, serial_id, batch_id, medicine_id, pharmacist_id, dispensed_at", note: "Server time only, never client time." },
  { name: "recalls", columns: "id, batch_id, reason, recalled_by, recalled_at, serials_quarantined", note: "Auditor only, reason required." },
  { name: "audit_log", columns: "id, actor_id, actor_role, action, serial, batch_no, reason, created_at", note: "Append-only, no UPDATE, no DELETE." },
];

export default function ArchitecturePage() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <Link href="/" className="text-lg font-bold tracking-tight">
            Codivaro <span className="text-emerald-700">Pharmacy</span>
          </Link>
          <nav className="flex flex-wrap gap-4 text-sm font-medium">
            <Link href="/" className="text-slate-600 hover:text-slate-900">Home</Link>
            <Link href="/login" className="text-slate-600 hover:text-slate-900">Login</Link>
            <Link href="/pharmacist" className="text-slate-600 hover:text-slate-900">Pharmacist</Link>
            <Link href="/auditor" className="text-slate-600 hover:text-slate-900">Auditor</Link>
            <Link href="/architecture" className="text-emerald-700">Architecture</Link>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-10">
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">Day 1, P2, Architecture and Security</p>
        <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Architecture, stack, and API flow</h1>
        <p className="mt-3 max-w-3xl text-slate-600">
          Codivaro Pharmacy is a pharmacy-side dispensing hub for DRAP S.R.O. 963(I)/2026.
          Day 1 is frontend, demo data, and a clean API client. Day 2 connects the live
          Supabase backend. This page shows the same architecture that is documented in
          ARCHITECTURE.md in the repository.
        </p>

        <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold">System flow</h2>
          <ol className="mt-4 space-y-2 text-sm text-slate-700">
            <li><span className="font-semibold">1. Browser, Next.js:</span> pharmacist pastes a GS1 string at the counter.</li>
            <li><span className="font-semibold">2. GS1 parser, lib/gs1.ts:</span> reads (01) GTIN, (17) expiry, (10) batch, (21) serial, validates the GTIN check digit.</li>
            <li><span className="font-semibold">3. API client, lib/api.ts:</span> request interceptor adds the demo role, response interceptor maps success and failure to one result shape.</li>
            <li><span className="font-semibold">4. Day 2 Route Handler:</span> validates the payload again and checks the role claim from Supabase Auth.</li>
            <li><span className="font-semibold">5. Postgres function:</span> locks the serial row, checks recalled, duplicate, and expired, all in one transaction, then marks the serial Used and writes the audit log.</li>
            <li><span className="font-semibold">6. Counter:</span> shows DISPENSED, or BLOCKED with the exact reason.</li>
          </ol>
        </section>

        <section className="mt-8 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-bold">Frontend</h2>
            <p className="mt-2 text-sm text-slate-600">Next.js 16, App Router, TypeScript, React 19, Tailwind CSS 4. Responsive desktop and mobile.</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-bold">Hosting</h2>
            <p className="mt-2 text-sm text-slate-600">Vercel, free tier. HTTPS, preview deployments, environment variables in the dashboard only.</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-bold">Backend, Day 2</h2>
            <p className="mt-2 text-sm text-slate-600">Supabase, Postgres, Auth, Row-Level Security. Free tier. No paid service anywhere.</p>
          </div>
        </section>

        <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold">API endpoints</h2>
          <p className="mt-1 text-sm text-slate-600">Day 1 endpoints run through the frontend API client against demo data. Day 2 moves the same endpoints to Next.js Route Handlers backed by Supabase.</p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Method</th>
                  <th className="py-2 pr-3">Path</th>
                  <th className="py-2 pr-3">Purpose</th>
                  <th className="py-2">Auth</th>
                </tr>
              </thead>
              <tbody>
                {endpoints.map((e) => (
                  <tr key={e.path} className="border-b border-slate-100 align-top">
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

        <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold">Security boundaries</h2>
          <div className="mt-4 grid gap-4 text-sm md:grid-cols-2">
            <div>
              <h3 className="font-semibold">Environment isolation</h3>
              <p className="mt-1 text-slate-600">Secrets live only in .env.local, never committed. .gitignore covers .env files and allows only .env.example, which holds placeholders. The service role key never reaches the browser.</p>
            </div>
            <div>
              <h3 className="font-semibold">Auth guards</h3>
              <p className="mt-1 text-slate-600">Day 1 demo roles with route guards. Day 2 Supabase Auth, JWT role claim checked on every Route Handler request. The frontend guard is a second layer, never the only layer.</p>
            </div>
            <div>
              <h3 className="font-semibold">Row-Level Security, Day 2</h3>
              <p className="mt-1 text-slate-600">Pharmacist reads medicines and batches, inserts batches, dispenses through the dispense function only. Auditor reads the audit log and quarantine, inserts recalls only. No role can UPDATE or DELETE the audit log.</p>
            </div>
            <div>
              <h3 className="font-semibold">Server-side rules</h3>
              <p className="mt-1 text-slate-600">FEFO, serial uniqueness, duplicate, expired, and recalled checks run in a Postgres transaction with a row lock. Client-side validation is a user experience aid, never a security boundary.</p>
            </div>
          </div>
        </section>

        <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold">Data model</h2>
          <div className="mt-4 space-y-3">
            {tables.map((t) => (
              <div key={t.name} className="rounded-lg bg-slate-50 p-4">
                <p className="font-mono text-sm font-semibold">{t.name}</p>
                <p className="mt-1 font-mono text-xs text-slate-600">{t.columns}</p>
                <p className="mt-1 text-sm text-slate-600">{t.note}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-8 rounded-xl border border-emerald-200 bg-emerald-50 p-6">
          <h2 className="text-xl font-bold">Regulatory note</h2>
          <p className="mt-2 text-sm text-slate-700">
            DRAP S.R.O. 963(I)/2026, dated 9 June 2026, mandatory from 9 October 2026.
            GS1 DataMatrix, (01) GTIN, (17) expiry, (10) batch, (21) serial.
            Pre-9 October 2026 batches are Exempt and remain legal, shown as Exempt, never as fake.
            No live DRAP connection is claimed. The registry here is demo and seeded, mirroring the DRAP format.
            The Government consumer app is Mehfooz Dawa, drugtrace.dra.gov.pk, a separate consumer product.
          </p>
          <p className="mt-3 text-sm">
            <Link href="/" className="font-semibold text-emerald-700 underline">Back to home</Link>
            {" | "}
            <Link href="/login" className="font-semibold text-emerald-700 underline">Open the demo login</Link>
          </p>
        </section>
      </div>
    </main>
  );
}
