"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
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

// Required-field marker: a red asterisk for sighted users, "(required)" for screen readers.
export function Req() {
  return (
    <>
      <span aria-hidden="true" className="ml-0.5 text-base font-black leading-none text-sambal-deep">*</span>
      <span className="sr-only"> (required)</span>
    </>
  );
}

export function RequiredNote() {
  return (
    <p className="mt-3 text-sm text-ink-soft">
      <span aria-hidden="true" className="font-black text-sambal-deep">*</span> Required
    </p>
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
    exporter: ["You do this", "bg-leaf-800 text-white"],
    importer: ["Your buyer does this", "bg-[#6b4a12] text-white"],
    both: ["You and your buyer", "bg-ink text-white"],
    authority: ["An authority does this", "border-2 border-leaf-800 bg-transparent text-leaf-900"],
  };
  const [label, cls] = map[who] || [who, "bg-paper-2 text-ink"];
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${cls}`}>{label}</span>;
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
    <div className={`paper rounded-lg border border-kraft/40 p-5 shadow-[0_16px_26px_-20px_rgb(12_51_36/0.65)] sm:p-6 ${className}`}>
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
    <div className="mb-8">
      <h1 className="display max-w-3xl text-[clamp(2rem,4.2vw,3.25rem)] font-extrabold leading-[1.04] tracking-[-0.03em] text-leaf-900">{title}</h1>
      <div className="rule-dash mt-4 w-20" />
      {children && <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-soft sm:text-lg">{children}</p>}
    </div>
  );
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1">
      <h2 className="display text-2xl font-extrabold tracking-[-0.02em] text-leaf-900">{children}</h2>
      {aside}
    </div>
  );
}

export function GuidanceBanner({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-lg border-2 border-dashed border-kraft bg-kraft-soft/70 px-4 py-3 text-sm font-semibold text-[#4d3508]">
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

// usePathname is request-time data, so it lives in its own component under Suspense and the header shell stays static.
function HomeLinks() {
  if (usePathname() !== "/") return null;
  return (
    <>
      {NAV.map(([label, href]) => (
        <a key={href} href={href} className="hidden rounded px-1 py-1 text-sm font-semibold text-pandan-soft no-underline transition-colors hover:text-white md:block">
          {label}
        </a>
      ))}
    </>
  );
}

export function Header() {
  return (
    <header className="leaf-ground on-leaf sticky top-0 z-40 h-16 text-white">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-5">
        <Link href="/" className="group flex items-center gap-2.5 text-white no-underline">
          <LeafMark className="text-[2rem] text-pandan transition-transform duration-300 group-hover:-rotate-6" />
          <span className="display text-xl font-bold tracking-[-0.02em]">HalalShip</span>
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-6">
          <Suspense fallback={null}>
            <HomeLinks />
          </Suspense>
          <LinkButton href="/register" className="px-4 py-2">
            Start your export
          </LinkButton>
        </nav>
      </div>
    </header>
  );
}

const STEPS = [
  ["Register", "Your product"],
  ["Find a market", "Market AI"],
  ["Prepare paperwork", "Export AI"],
  ["Ship together", "Logistics AI"],
] as const;

export function Steps({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <ol aria-label="Your route" className="leaf-ground on-leaf mb-8 grid grid-cols-4 gap-3 rounded-2xl px-4 py-4 text-white sm:px-6">
      {STEPS.map(([label, sub], i) => {
        const n = i + 1;
        const state = n === current ? "now" : n < current ? "done" : "next";
        return (
          <li key={label} aria-current={state === "now" ? "step" : undefined} className="relative min-w-0">
            {i < STEPS.length - 1 && (
              <span aria-hidden="true" className={`absolute left-8 right-1 top-[10px] border-t-2 border-dashed ${state === "done" ? "border-pandan" : "border-kraft/70"}`} />
            )}
            <span aria-hidden="true" className={`relative flex h-5 w-5 items-center justify-center rounded-full text-xs ${
              state === "now" ? "bg-pandan ring-4 ring-leaf-700"
              : state === "done" ? "bg-pandan text-leaf-950"
              : "border-2 border-pandan/70 bg-leaf-900"}`}>
              {state === "done" && <Check />}
            </span>
            <p className={`display mt-2 text-sm font-extrabold leading-tight tracking-[-0.01em] sm:text-base ${state === "next" ? "text-pandan-soft" : "text-white"}`}>
              {label}
              <span className="sr-only">{state === "now" ? " (you are here)" : state === "done" ? " (done)" : ""}</span>
            </p>
            <p className="hidden text-xs text-pandan-soft/90 sm:block">{sub}</p>
          </li>
        );
      })}
    </ol>
  );
}

export const usd = (n: number | null | undefined) => (n == null ? "–" : `USD ${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`);
export const myr = (n: number | null | undefined) => (n == null ? "" : `RM ${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`);
export const fmtDate = (s: string | null | undefined) => (s ? new Date(s + "T00:00:00").toLocaleDateString("en-MY", { day: "numeric", month: "short" }) : "–");
