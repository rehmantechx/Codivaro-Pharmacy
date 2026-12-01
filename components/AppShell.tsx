"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { clearRole, getRole, roleLabel, type Role } from "@/lib/auth";

function LogoMark() {
  const cells = [1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 0, 1];
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--brand)]">
      <span className="dm-grid" aria-hidden="true">
        {cells.map((c, i) => (
          <span key={i} className={c ? "on" : ""} />
        ))}
      </span>
    </span>
  );
}

const NAV = [
  { href: "/", label: "Overview", icon: "▦" },
  { href: "/pharmacist", label: "Counter", icon: "▤" },
  { href: "/auditor", label: "Auditor", icon: "✚" },
  { href: "/architecture", label: "Architecture", icon: "⌘" },
  { href: "/login", label: "Sign in", icon: "→" },
];

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [role, setRoleState] = useState<Role | null>(null);
  const [livePostgres, setLivePostgres] = useState<boolean | null>(null);
  const [theme, setThemeState] = useState<"light" | "dark">("light");

  function setTheme(next: "light" | "dark") {
    setThemeState(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      window.localStorage.setItem("codivaro-theme", next);
    } catch {
      // storage unavailable, theme still applies for this visit
    }
  }

  useEffect(() => {
    try {
      if (window.localStorage.getItem("codivaro-theme") === "dark") {
        setThemeState("dark");
      }
    } catch {
      // storage unavailable, stay on the light default
    }
  }, []);

  useEffect(() => {
    setRoleState(getRole());
  }, [pathname]);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((j) => setLivePostgres(!!j.livePostgres))
      .catch(() => setLivePostgres(null));
  }, []);

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] lg:flex">
      {/* Left sidebar, desktop. MarginGuard standard: brand, nav, store at the bottom. */}
      <aside className="hidden w-[228px] shrink-0 flex-col border-r border-[var(--line)] bg-[var(--background)] px-4 py-5 lg:flex lg:sticky lg:top-0 lg:h-screen">
        <Link href="/" className="flex items-center gap-3 px-1">
          <LogoMark />
          <span className="leading-tight">
            <span className="block whitespace-nowrap text-[16px] font-bold tracking-tight">Codivaro Pharmacy</span>
            <span className="block text-[11px] text-[var(--muted)]">Dispensing Workbench</span>
          </span>
        </Link>
        <nav className="mt-6 space-y-1 text-sm font-medium">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={
                  active
                    ? "flex items-center gap-3 rounded-lg bg-[var(--lime)] px-3 py-2 font-semibold text-[var(--on-lime)] transition-colors"
                    : "flex items-center gap-3 rounded-lg px-3 py-2 text-[var(--ink-soft)] transition-colors hover:bg-[var(--card)]"
                }
              >
                <span className="w-4 text-center text-[13px]" aria-hidden="true">{item.icon}</span>
                {item.href === "/login" && role ? "Switch role" : item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto space-y-4 border-t border-[var(--line)] pt-4">
          <div className="flex rounded-lg border border-[var(--line)] bg-[var(--card)] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTheme("light")}
              aria-pressed={theme === "light"}
              className={theme === "light" ? "flex-1 rounded-md bg-[var(--lime)] px-2 py-1.5 text-[var(--on-lime)] transition-colors" : "flex-1 rounded-md px-2 py-1.5 text-[var(--muted)] transition-colors"}
            >
              Light
            </button>
            <button
              type="button"
              onClick={() => setTheme("dark")}
              aria-pressed={theme === "dark"}
              className={theme === "dark" ? "flex-1 rounded-md bg-[var(--lime)] px-2 py-1.5 text-[var(--on-lime)] transition-colors" : "flex-1 rounded-md px-2 py-1.5 text-[var(--muted)] transition-colors"}
            >
              Dark
            </button>
          </div>
          <div>
            <p className="text-[13px] font-semibold leading-snug">Al-Shifa Medical Store</p>
            <p className="mt-0.5 text-xs text-[var(--muted)]">Lahore, Demo data</p>
          </div>
          <div className="space-y-1 text-xs text-[var(--muted)]">
            <p className="flex items-center gap-2 font-medium text-[var(--ink-soft)]">
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${livePostgres ? "bg-[#1e7d3a]" : "bg-[#c98a1b]"}`}
              />
              {livePostgres ? "Live Postgres" : "Demo Mode"}
            </p>
            <p>DRAP S.R.O. 963(I)/2026, PKT (UTC+5)</p>
          </div>
          {role ? (
            <div className="flex items-center gap-2.5 rounded-xl bg-[var(--card)] px-3 py-2.5 ring-1 ring-[var(--line)]">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--brand)] text-xs font-bold text-white">
                {role === "auditor" ? "MA" : "PH"}
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-[13px] font-semibold">{roleLabel(role)}</span>
                <span className="block text-[11px] text-[var(--muted)]">
                  Signed in ·{" "}
                  <button
                    type="button"
                    onClick={() => {
                      clearRole();
                      setRoleState(null);
                      router.push("/login");
                    }}
                    className="font-semibold text-[var(--ink-soft)] underline-offset-2 hover:text-[var(--foreground)] hover:underline"
                  >
                    Sign out
                  </button>
                </span>
              </span>
            </div>
          ) : (
            <Link
              href="/login"
              className="block rounded-xl bg-[var(--brand)] px-3 py-2.5 text-center text-[13px] font-semibold text-white hover:bg-[#163d21]"
            >
              Sign in
            </Link>
          )}
        </div>
      </aside>

      {/* Top bar, mobile only */}
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--background)] px-3 py-3 lg:hidden">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <LogoMark />
          <span className="whitespace-nowrap text-[14px] font-bold tracking-tight">Codivaro</span>
        </Link>
        <nav className="flex min-w-0 items-center gap-1 overflow-x-auto text-[13px] font-medium">
          {NAV.slice(0, 4).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={pathname === item.href ? "rounded-full bg-[var(--lime)] text-[var(--on-lime)] px-2.5 py-1 font-semibold transition-colors" : "px-2 py-1 text-[var(--ink-soft)] transition-colors"}
            >
              {item.label}
            </Link>
          ))}
          {role ? (
            <button
              type="button"
              onClick={() => {
                clearRole();
                setRoleState(null);
                router.push("/login");
              }}
              className="rounded-full border border-[var(--line)] bg-[var(--card)] px-2.5 py-1 text-xs font-semibold"
            >
              Sign out
            </button>
          ) : (
            <Link href="/login" className="rounded-full bg-[var(--lime)] text-[var(--on-lime)] px-3 py-1 font-semibold">Sign in</Link>
          )}
          <button
            type="button"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="shrink-0 rounded-full border border-[var(--line)] bg-[var(--card)] px-2.5 py-1 text-xs font-semibold"
          >
            {theme === "dark" ? "Light" : "Dark"}
          </button>
        </nav>
      </header>

      <main className="min-w-0 flex-1 px-6 py-8 lg:px-10">{children}</main>
    </div>
  );
}
