"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import type { Role } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const [activeRole, setActiveRole] = useState<Role | null>(null);

  useEffect(() => {
    api.getSession().then((res) => {
      if (res.ok && res.data) setActiveRole(res.data.role);
    });
  }, []);

  async function signIn(role: "pharmacist" | "auditor") {
    const res = await api.login(role);
    if (!res.ok) return;
    router.push(role === "pharmacist" ? "/pharmacist" : "/auditor");
  }

  const card = (role: "pharmacist" | "auditor", title: string, text: string, cta: string, dark: boolean) => (
    <button
      type="button"
      onClick={() => signIn(role)}
      className={activeRole === role
        ? "w-full rounded-xl border-2 border-[var(--brand)] bg-[var(--card)] p-5 text-left"
        : "w-full rounded-xl border border-[var(--line)] bg-[var(--card)] p-5 text-left transition-colors hover:border-[var(--brand)]"}
    >
      <p className="text-base font-bold">
        {title}{" "}
        {activeRole === role && (
          <span className="ml-1 rounded-full bg-[var(--brand-soft)] px-2 py-0.5 align-middle text-[11px] font-bold text-[var(--on-brand-soft)]">Signed in</span>
        )}
      </p>
      <p className="mt-1 text-sm text-[var(--muted)]">{text}</p>
      <p className={dark
        ? "mt-3 rounded-lg bg-[var(--lime)] px-4 py-2 text-center text-sm font-semibold text-[var(--on-lime)]"
        : "mt-3 rounded-lg border border-[var(--foreground)] bg-[var(--card)] px-4 py-2 text-center text-sm font-semibold"}>
        {cta}
      </p>
    </button>
  );

  return (
    <div className="animate-fade-up flex min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <div className="hidden w-[46%] flex-col justify-between bg-[var(--panel)] p-10 text-white lg:flex">
        <div>
          <p className="flex items-center gap-2.5 text-lg font-bold">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--lime)] font-display text-lg text-[var(--on-lime)]">C</span>
            Codivaro Pharmacy
          </p>
          <p className="mt-16 text-[11px] font-semibold uppercase tracking-widest text-[#d8d3c5]">IntraTech 3.0, MedTech</p>
          <h1 className="font-display mt-4 text-[44px] font-bold leading-[1.05]">
            Every pack.
            <br />
            Every serial.
            <br />
            <span className="text-[var(--lime)]">Accounted for.</span>
          </h1>
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-[#d8d3c5]">
            Check a pack before it leaves the counter, not after the patient leaves.
          </p>
        </div>
        <div className="text-sm text-[#d8d3c5]">
          <p className="font-semibold text-white">Day 1 interactive demonstration</p>
          <p className="mt-1 text-xs">Codivaro Pharmacy, DRAP S.R.O. 963(I)/2026</p>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center px-6 py-10">
        <div className="w-full max-w-md">
          <p className="flex items-center gap-2.5 text-lg font-bold lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--lime)] font-display text-lg text-[var(--on-lime)]">C</span>
            Codivaro Pharmacy
          </p>
          <p className="mt-6 text-[11px] font-semibold uppercase tracking-widest text-[var(--muted)] lg:mt-0">Welcome back</p>
          <h2 className="font-display mt-2 text-[32px] font-bold leading-tight">Sign in to Codivaro Pharmacy</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">Use a demo role to explore the workspace.</p>
          <p className="mt-8 text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Quick demo access</p>
          <div className="mt-3 space-y-3">
            {card("pharmacist", "Demo Pharmacist", "Register, scan, dispense. Expiry risk and FEFO.", "Enter pharmacist dashboard", true)}
            {card("auditor", "Demo Auditor", "Audit log, batch recall, quarantine list.", "Enter auditor dashboard", false)}
          </div>
          <p className="mt-6 text-xs leading-relaxed text-[var(--muted)]">
            Demo roles only. No real patient data. Each role sees only its own pages. Day 2 connects Neon Auth with email login.
          </p>
        </div>
      </div>
    </div>
  );
}
