"use client";

import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import { setRole } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();

  function signIn(role: "pharmacist" | "auditor") {
    setRole(role);
    router.push(role === "pharmacist" ? "/pharmacist" : "/auditor");
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        <h1 className="font-display text-[34px] font-bold leading-tight sm:text-[40px]">Sign in</h1>
        <p className="mt-1 text-sm text-[#5f5c52]">
          Select a demo role. Day 1 uses demo roles with no password. Day 2 connects Neon Auth with email login.
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => signIn("pharmacist")}
            className="rounded-xl border border-[#16161a]/15 bg-white p-6 text-left hover:border-[#1e4d2b]"
          >
            <p className="text-lg font-bold">Demo Pharmacist</p>
            <p className="mt-2 text-sm text-[#5f5c52]">Register batches, scan and dispense packs, view expiry risk and FEFO suggestions.</p>
            <p className="mt-4 rounded-lg bg-[#c8f04a] px-4 py-2 text-center text-sm font-semibold text-[#16161a]">Enter pharmacist dashboard</p>
          </button>
          <button
            type="button"
            onClick={() => signIn("auditor")}
            className="rounded-xl border border-[#16161a]/15 bg-white p-6 text-left hover:border-[#1e4d2b]"
          >
            <p className="text-lg font-bold">Demo Auditor</p>
            <p className="mt-2 text-sm text-[#5f5c52]">Read the immutable audit log, run a batch recall, view quarantine and expiry risk.</p>
            <p className="mt-4 rounded-lg border border-[#16161a] bg-white px-4 py-2 text-center text-sm font-semibold">Enter auditor dashboard</p>
          </button>
        </div>
        <p className="mt-6 rounded-lg border border-[#e8c97a] bg-[#fdf6e3] p-4 text-sm text-[#6b4a00]">
          Demo accounts only. No real patient or pharmacy data is used. A pharmacist cannot open auditor pages, and an auditor cannot open pharmacist pages.
        </p>
      </div>
    </AppShell>
  );
}
