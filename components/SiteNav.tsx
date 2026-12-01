"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { roleLabel, type Role } from "@/lib/auth";

// Logo mark: a DataMatrix-style grid in a deep green square.
function LogoMark() {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--lime)] font-display text-lg font-bold text-[var(--on-lime)]">
      C
    </span>
  );
}

export default function SiteNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [role, setRoleState] = useState<Role | null>(null);

  useEffect(() => {
    api.getSession().then((res) => { if (res.ok && res.data) setRoleState(res.data.role); });
  }, [pathname]);

  const link = (href: string, label: string) => (
    <Link
      key={href}
      href={href}
      className={
        pathname === href
          ? "rounded-full bg-[#e6f2eb] px-3 py-1.5 font-semibold text-[#0a5c36]"
          : "rounded-full px-3 py-1.5 text-[#5b6b62] hover:bg-white hover:text-[#12211b]"
      }
    >
      {label}
    </Link>
  );

  return (
    <header className="sticky top-0 z-10 border-b border-[#e3e6e1] bg-[#f6f7f4]/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-3">
          <LogoMark />
          <span className="leading-tight">
            <span className="block text-[17px] font-bold tracking-tight text-[#12211b]">
              Codivaro <span className="text-[#0a5c36]">Pharmacy</span>
            </span>
            <span className="block text-[11px] font-medium tracking-wide text-[#5b6b62]">
              Al-Shifa Medical Store, Lahore, DRAP S.R.O. 963(I)/2026
            </span>
          </span>
        </Link>
        <nav className="flex flex-wrap items-center gap-1 text-sm font-medium">
          {link("/", "Home")}
          {link("/pharmacist", "Pharmacist")}
          {link("/auditor", "Auditor")}
          {link("/architecture", "Architecture")}
          {role ? (
            <>
              <span className="ml-1 rounded-full bg-[#0a5c36] px-3 py-1.5 text-xs font-semibold text-white">
                {roleLabel(role)}
              </span>
              <button
                type="button"
                onClick={() => {
                  api.logout().then(() => setRoleState(null));
                  router.push("/login");
                }}
                className="ml-1 rounded-full border border-[#e3e6e1] bg-white px-3 py-1.5 text-xs font-semibold text-[#12211b] hover:bg-[#f6f7f4]"
              >
                Sign out
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="ml-1 rounded-full bg-[#0a5c36] px-4 py-1.5 font-semibold text-white hover:bg-[#084a2c]"
            >
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
