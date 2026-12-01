import Link from "next/link";
import SiteNav from "@/components/SiteNav";

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <SiteNav />
      <div className="mx-auto max-w-6xl px-4 py-12">
        <p className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
          IntraTech 3.0, Problem 6, MedTech, Team Codivaro
        </p>
        <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">
          Every pack checked at the counter, before it reaches a patient.
        </h1>
        <p className="mt-4 max-w-3xl text-lg text-slate-600">
          Codivaro Pharmacy is the pharmacy-side hub for DRAP S.R.O. 963(I)/2026.
          A pharmacist scans a GS1 DataMatrix pack, the system verifies its serial,
          blocks duplicates, expired packs, and recalled batches, and dispenses
          the earliest-expiring eligible stock first.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/login" className="rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800">
            Open the demo counter
          </Link>
          <Link href="/architecture" className="rounded-lg border border-slate-300 bg-white px-5 py-3 font-semibold hover:bg-slate-50">
            View architecture
          </Link>
        </div>

        <section className="mt-12 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <p className="text-2xl font-bold text-emerald-700">1. Scan</p>
            <h2 className="mt-2 font-bold">Verify the serial</h2>
            <p className="mt-1 text-sm text-slate-600">Paste a GS1 string. The parser reads GTIN, expiry, batch, and serial, and validates the GTIN check digit.</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <p className="text-2xl font-bold text-emerald-700">2. Block</p>
            <h2 className="mt-2 font-bold">Stop the bad pack</h2>
            <p className="mt-1 text-sm text-slate-600">A duplicate serial, an expired pack, or a recalled batch is blocked with the exact reason, never a generic error.</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <p className="text-2xl font-bold text-emerald-700">3. Dispense FEFO</p>
            <h2 className="mt-2 font-bold">First expired, first out</h2>
            <p className="mt-1 text-sm text-slate-600">The earliest-expiring eligible batch is suggested first, so good stock does not expire on the shelf.</p>
          </div>
        </section>

        <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold">Why pharmacy-side, not another consumer scan</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            The Government of Pakistan launched the Mehfooz Dawa consumer app on 26 November 2026,
            with verification through drugtrace.dra.gov.pk. That serves the consumer after purchase.
            Codivaro Pharmacy serves the pharmacist at the counter, before dispensing, with duplicate
            blocking, FEFO, recall quarantine, and an immutable audit log. No live DRAP connection
            is claimed. The registry here is demo and seeded data, mirroring the DRAP GS1 format.
          </p>
          <p className="mt-3 text-sm text-slate-600">
            Regulation: DRAP S.R.O. 963(I)/2026, dated 9 June 2026, mandatory from 9 October 2026.
            GS1 DataMatrix: (01) GTIN, (17) expiry, (10) batch, (21) serial.
            Pre-9 October 2026 batches are Exempt and remain legal, shown as Exempt, never as fake.
          </p>
        </section>

        <section className="mt-8 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-bold">Pharmacist</h2>
            <p className="mt-1 text-sm text-slate-600">Register batches, scan and dispense packs, view expiry risk and FEFO suggestions.</p>
            <Link href="/login" className="mt-3 inline-block font-semibold text-emerald-700 underline">Sign in as Demo Pharmacist</Link>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-bold">Medical Auditor</h2>
            <p className="mt-1 text-sm text-slate-600">Read the immutable audit log, run a batch recall, view quarantine and expiry risk.</p>
            <Link href="/login" className="mt-3 inline-block font-semibold text-emerald-700 underline">Sign in as Demo Auditor</Link>
          </div>
        </section>

        <p className="mt-8 text-center text-xs text-slate-500">
          Demo data only. Al-Shifa Medical Store, Lahore. Team Codivaro: Abdur Rehman, Fa25-BSCS-201, and M. Awais, Fa25-BSCS-227.
        </p>
      </div>
    </main>
  );
}
