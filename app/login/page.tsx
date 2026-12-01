"use client";

import { useRouter } from "next/navigation";
import SiteNav from "@/components/SiteNav";
import { setRole } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();

  function signIn(role: "pharmacist" | "auditor") {
    setRole(role);
    router.push(role === "pharmacist" ? "/pharmacist" : "/auditor");
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <SiteNav />
      <div className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-3xl font-bold">Demo login</h1>
        <p className="mt-2 text-slate-600">
          Select a demo role. Day 1 uses demo roles with no password. Day 2 connects Supabase Auth with email login.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => signIn("pharmacist")}
            className="rounded-xl border border-slate-200 bg-white p-6 text-left shadow-sm hover:border-emerald-600"
          >
            <p className="text-lg font-bold">Demo Pharmacist</p>
            <p className="mt-2 text-sm text-slate-600">Register batches, scan and dispense packs, view expiry risk and FEFO suggestions.</p>
            <p className="mt-3 text-sm font-semibold text-emerald-700">Enter pharmacist dashboard</p>
          </button>
          <button
            type="button"
            onClick={() => signIn("auditor")}
            className="rounded-xl border border-slate-200 bg-white p-6 text-left shadow-sm hover:border-emerald-600"
          >
            <p className="text-lg font-bold">Demo Auditor</p>
            <p className="mt-2 text-sm text-slate-600">Read the immutable audit log, run a batch recall, view quarantine and expiry risk.</p>
            <p className="mt-3 text-sm font-semibold text-emerald-700">Enter auditor dashboard</p>
          </button>
        </div>
        <p className="mt-6 rounded-lg bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">
          Demo accounts only. No real patient or pharmacy data is used. A pharmacist cannot open auditor pages, and an auditor cannot open pharmacist pages.
        </p>
      </div>
    </main>
  );
}
