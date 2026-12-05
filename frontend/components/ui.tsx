"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { API_URL, getUseCached, setUseCached } from "@/lib/api";

export function Tag({ kind }: { kind: "SIMULATED" | "INDICATIVE" | "SAMPLE DATA" | "UNVERIFIED" }) {
  const styles: Record<string, string> = {
    SIMULATED: "bg-violet-100 text-violet-800 border-violet-200",
    INDICATIVE: "bg-sky-100 text-sky-800 border-sky-200",
    "SAMPLE DATA": "bg-orange-100 text-orange-800 border-orange-200",
    UNVERIFIED: "bg-amber-100 text-amber-800 border-amber-200",
  };
  return <span className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold tracking-wide ${styles[kind]}`}>{kind}</span>;
}

export function StatusChip({ status }: { status: "done" | "pending" | "needs_review" }) {
  const map = {
    done: ["Done", "bg-emerald-100 text-emerald-800"],
    pending: ["Pending", "bg-slate-100 text-slate-700"],
    needs_review: ["Needs review", "bg-amber-100 text-amber-800"],
  } as const;
  const [label, cls] = map[status];
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>{label}</span>;
}

export function WhoBadge({ who }: { who: string }) {
  const map: Record<string, [string, string]> = {
    exporter: ["You (exporter)", "bg-teal-600 text-white"],
    importer: ["Importer", "bg-indigo-600 text-white"],
    both: ["You + importer", "bg-slate-700 text-white"],
    authority: ["Authority", "bg-slate-200 text-slate-800"],
  };
  const [label, cls] = map[who] || [who, "bg-slate-200"];
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${cls}`}>{label}</span>;
}

export function Loading({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
      <span>{text}</span>
    </div>
  );
}

export function ErrorBox({ error }: { error: string | null }) {
  if (!error) return null;
  return <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>{children}</div>;
}

export function Button({ children, onClick, disabled, variant = "primary", type = "button" }: {
  children: ReactNode; onClick?: () => void; disabled?: boolean; variant?: "primary" | "secondary" | "ghost"; type?: "button" | "submit";
}) {
  const v = {
    primary: "bg-emerald-700 text-white hover:bg-emerald-800 disabled:bg-slate-300",
    secondary: "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 disabled:text-slate-400",
    ghost: "text-slate-600 hover:text-slate-900",
  }[variant];
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`rounded-lg px-4 py-2 text-sm font-medium transition ${v}`}>
      {children}
    </button>
  );
}

export function GuidanceBanner({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900">⚠ {text}</div>
  );
}

function CachedToggle() {
  const on = useSyncExternalStore(
    (cb) => { window.addEventListener("halalship:cached", cb); return () => window.removeEventListener("halalship:cached", cb); },
    getUseCached,
    () => false,
  );
  return (
    <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600" title="Replay stored AI results for the same input (demo)">
      <input type="checkbox" checked={on} onChange={(e) => setUseCached(e.target.checked)} />
      Use cached result
    </label>
  );
}

function BackendStatus() {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    fetch(`${API_URL}/health`).then((r) => setOk(r.ok)).catch(() => setOk(false));
  }, []);
  const label = ok === null ? "checking backend…" : ok ? "backend ok" : "backend offline";
  const dot = ok === null ? "bg-slate-300" : ok ? "bg-emerald-500" : "bg-red-500";
  return <span className="flex items-center gap-1.5 text-xs text-slate-500"><span className={`h-2 w-2 rounded-full ${dot}`} />{label}</span>;
}

export function Header() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
          <span className="rounded bg-emerald-700 px-1.5 py-0.5 text-sm text-white">HS</span> HalalShip
        </Link>
        <div className="flex items-center gap-5">
          <BackendStatus />
          <CachedToggle />
        </div>
      </div>
    </header>
  );
}

export function Steps({ current }: { current: 1 | 2 | 3 | 4 }) {
  const steps = ["Register", "Market AI", "Export AI", "Logistics AI"];
  return (
    <ol className="mb-6 flex flex-wrap gap-2 text-xs">
      {steps.map((s, i) => (
        <li key={s} className={`rounded-full px-3 py-1 ${i + 1 === current ? "bg-emerald-700 text-white" : i + 1 < current ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500"}`}>
          {i + 1}. {s}
        </li>
      ))}
    </ol>
  );
}

export const usd = (n: number | null | undefined) => (n == null ? "–" : `USD ${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`);
export const myr = (n: number | null | undefined) => (n == null ? "" : `RM ${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`);
export const fmtDate = (s: string | null | undefined) => (s ? new Date(s + "T00:00:00").toLocaleDateString("en-MY", { day: "numeric", month: "short" }) : "–");
