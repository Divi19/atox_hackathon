"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { API_URL, getUseCached, setUseCached } from "@/lib/api";
import { Check, LeafMark, Warn } from "@/components/icons";

export function Tag({ kind }: { kind: "SIMULATED" | "INDICATIVE" | "SAMPLE DATA" | "UNVERIFIED" | "PROPOSED PRICE" }) {
  const styles: Record<string, string> = {
    SIMULATED: "bg-kraft-soft text-[#5e410c] border-kraft",
    INDICATIVE: "bg-pandan-soft text-leaf-800 border-leaf-400",
    "SAMPLE DATA": "bg-sambal-soft text-sambal-deep border-sambal/50",
    UNVERIFIED: "bg-[#fff0c2] text-[#5e4300] border-[#c9a227]",
    "PROPOSED PRICE": "bg-kraft-soft text-[#5e410c] border-kraft",
  };
  return (
    <span className={`inline-block whitespace-nowrap rounded-sm border border-dashed px-1.5 py-0.5 align-middle text-[10px] font-bold uppercase tracking-[0.08em] ${styles[kind]}`}>
      {kind}
    </span>
  );
}

export function StatusChip({ status }: { status: "done" | "pending" | "needs_review" }) {
  const map = {
    done: ["Done", "bg-pandan-soft text-leaf-800"],
    pending: ["Pending", "bg-paper-2 text-ink-soft"],
    needs_review: ["Needs review", "bg-kraft-soft text-[#5e410c]"],
  } as const;
  const [label, cls] = map[status];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {status === "done" && <Check className="text-sm" />}
      {label}
    </span>
  );
}

export function WhoBadge({ who }: { who: string }) {
  const map: Record<string, [string, string]> = {
    exporter: ["You (exporter)", "bg-leaf-800 text-white"],
    importer: ["Importer", "bg-[#6b4a12] text-white"],
    both: ["You + importer", "bg-ink text-white"],
    authority: ["Authority", "border border-line-strong bg-paper-2 text-ink"],
  };
  const [label, cls] = map[who] || [who, "bg-paper-2 text-ink"];
  return <span className={`rounded px-2 py-0.5 text-xs font-semibold ${cls}`}>{label}</span>;
}

export function Loading({ text }: { text: string }) {
  return (
    <div role="status" className="flex items-center gap-3 rounded-xl border border-leaf-400/60 bg-pandan-soft/70 p-4 text-sm font-medium text-leaf-900">
      <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-leaf-700 border-t-transparent" />
      <span>{text}</span>
    </div>
  );
}

export function ErrorBox({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-sambal/40 bg-sambal-soft p-3 text-sm font-medium text-sambal-deep">
      <Warn className="mt-0.5 shrink-0 text-base" />
      <span>{error}</span>
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-line bg-sheet p-5 shadow-[0_1px_0_rgb(255_255_255),0_14px_30px_-20px_rgb(12_51_36/0.45)] sm:p-6 ${className}`}>
      {children}
    </div>
  );
}

const BTN_BASE =
  "inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition duration-150 active:translate-y-px disabled:cursor-not-allowed";
const BTN_VARIANT = {
  primary:
    "bg-sambal text-white shadow-[0_8px_18px_-8px_rgb(168_36_17/0.7)] hover:bg-sambal-deep disabled:bg-line-strong disabled:text-ink-mute disabled:shadow-none",
  secondary:
    "border-2 border-leaf-700 bg-transparent text-leaf-800 hover:bg-leaf-800 hover:text-white disabled:border-line-strong disabled:text-ink-mute disabled:hover:bg-transparent",
  ghost: "text-ink-soft underline decoration-line-strong hover:text-ink hover:decoration-leaf-700 disabled:text-ink-mute",
} as const;

export const buttonClass = (variant: keyof typeof BTN_VARIANT = "primary", extra = "") =>
  `${BTN_BASE} ${BTN_VARIANT[variant]} ${extra}`;

export function Button({ children, onClick, disabled, variant = "primary", type = "button" }: {
  children: ReactNode; onClick?: () => void; disabled?: boolean; variant?: "primary" | "secondary" | "ghost"; type?: "button" | "submit";
}) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={buttonClass(variant)}>
      {children}
    </button>
  );
}

export function LinkButton({ href, children, variant = "primary", className = "" }: {
  href: string; children: ReactNode; variant?: "primary" | "secondary" | "ghost"; className?: string;
}) {
  return (
    <Link href={href} className={buttonClass(variant, className)}>
      {children}
    </Link>
  );
}

export function PageTitle({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-3xl font-bold leading-[1.1] tracking-[-0.02em] text-leaf-900 sm:text-4xl">{title}</h1>
      {children && <p className="mt-2 max-w-2xl text-base leading-relaxed text-ink-soft">{children}</p>}
    </div>
  );
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1">
      <h2 className="text-xl font-bold tracking-[-0.01em] text-leaf-900">{children}</h2>
      {aside}
    </div>
  );
}

export function GuidanceBanner({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border-2 border-kraft/70 bg-kraft-soft px-4 py-2.5 text-sm font-semibold text-[#4d3508]">
      <Warn className="mt-0.5 shrink-0 text-lg" />
      <span>{text}</span>
    </div>
  );
}

function CachedToggle() {
  const on = useSyncExternalStore(
    (cb) => { window.addEventListener("halalship:cached", cb); return () => window.removeEventListener("halalship:cached", cb); },
    getUseCached,
    () => false,
  );
  return (
    <label className="flex cursor-pointer items-center gap-2 text-xs text-pandan-soft" title="Replay stored AI results for the same input (demo)">
      <input type="checkbox" checked={on} onChange={(e) => setUseCached(e.target.checked)} className="accent-pandan" />
      Use cached result
    </label>
  );
}

function BackendStatus() {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    fetch(`${API_URL}/health`).then((r) => setOk(r.ok)).catch(() => setOk(false));
  }, []);
  const label = ok === null ? "checking backend" : ok ? "backend ok" : "backend offline";
  const dot = ok === null ? "bg-line-strong" : ok ? "bg-pandan" : "bg-[#ff8a75]";
  return (
    <span className="flex items-center gap-1.5 text-xs text-pandan-soft">
      <span className={`h-2 w-2 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

export function DemoTools() {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      <BackendStatus />
      <CachedToggle />
    </div>
  );
}

const NAV = [
  ["How it works", "#route"],
  ["Services", "#services"],
  ["Shipping", "#ship"],
  ["Pricing", "#start"],
] as const;

export function Header() {
  const home = usePathname() === "/";
  return (
    <header className="leaf-ground on-leaf sticky top-0 z-40 h-16 text-white">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-5">
        <Link href="/" className="group flex items-center gap-2.5 text-white no-underline">
          <LeafMark className="text-[2rem] text-pandan transition-transform duration-300 group-hover:-rotate-6" />
          <span className="display text-xl font-bold tracking-[-0.02em]">HalalShip</span>
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-6">
          {home && NAV.map(([label, href]) => (
            <a key={href} href={href} className="hidden rounded px-1 py-1 text-sm font-semibold text-pandan-soft no-underline transition-colors hover:text-white md:block">
              {label}
            </a>
          ))}
          <LinkButton href="/register" className="px-4 py-2">
            Start your export
          </LinkButton>
        </nav>
      </div>
    </header>
  );
}

export function Steps({ current }: { current: 1 | 2 | 3 | 4 }) {
  const steps = ["Register", "Market AI", "Export AI", "Logistics AI"];
  return (
    <ol aria-label="Progress" className="mb-8 flex items-start">
      {steps.map((s, i) => {
        const n = i + 1;
        const state = n === current ? "now" : n < current ? "done" : "next";
        return (
          <li key={s} aria-current={state === "now" ? "step" : undefined} className="relative flex flex-1 flex-col items-start last:flex-none">
            <div className="flex w-full items-center">
              <span className={`z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                state === "now" ? "bg-leaf-800 text-white ring-4 ring-pandan"
                : state === "done" ? "bg-leaf-600 text-white"
                : "border-2 border-line-strong bg-sheet text-ink-mute"}`}>
                {state === "done" ? <Check className="text-base" /> : n}
              </span>
              {i < steps.length - 1 && (
                <span className={`mx-1 h-0 flex-1 border-t-2 border-dashed ${n < current ? "border-leaf-600" : "border-kraft/60"}`} />
              )}
            </div>
            <span className={`mt-2 text-xs font-semibold sm:text-sm ${state === "now" ? "text-leaf-900" : state === "done" ? "text-leaf-700" : "text-ink-mute"}`}>
              {s}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export const usd = (n: number | null | undefined) => (n == null ? "–" : `USD ${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`);
export const myr = (n: number | null | undefined) => (n == null ? "" : `RM ${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`);
export const fmtDate = (s: string | null | undefined) => (s ? new Date(s + "T00:00:00").toLocaleDateString("en-MY", { day: "numeric", month: "short" }) : "–");
