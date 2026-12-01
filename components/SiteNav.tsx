"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { clearRole, getRole, roleLabel, type Role } from "@/lib/auth";

export default function SiteNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [role, setRoleState] = useState<Role | null>(null);

  useEffect(() => {
    setRoleState(getRole());
  }, [pathname]);

  const link = (href: string, label: string) => (
    <Link
      key={href}
      href={href}
      className={pathname === href ? "text-emerald-700 font-semibold" : "text-slate-600 hover:text-slate-900"}
    >
      {label}
    </Link>
  );

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
        <Link href="/" className="text-lg font-bold tracking-tight text-slate-900">
          Codivaro <span className="text-emerald-700">Pharmacy</span>
        </Link>
        <nav className="flex flex-wrap items-center gap-4 text-sm font-medium">
          {link("/", "Home")}
          {link("/pharmacist", "Pharmacist")}
          {link("/auditor", "Auditor")}
          {link("/architecture", "Architecture")}
          {role ? (
            <>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                {roleLabel(role)}
              </span>
              <button
                type="button"
                onClick={() => {
                  clearRole();
                  setRoleState(null);
                  router.push("/login");
                }}
                className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Sign out
              </button>
            </>
          ) : (
            link("/login", "Login")
          )}
        </nav>
      </div>
    </header>
  );
}
