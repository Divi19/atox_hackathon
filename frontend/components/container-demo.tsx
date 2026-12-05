"use client";

import { useState } from "react";
import { Pallet } from "@/components/icons";

// SIMULATED illustration of the pooling mechanism: 10 pallet slots in a 20ft container.
// Other exporters' pallets are fixed demo data; the visitor chooses how many are theirs.
const OTHERS = [
  { name: "Biscuits", pallets: 3, tone: "bg-leaf-600" },
  { name: "Coffee mix", pallets: 2, tone: "bg-leaf-400 text-leaf-950" },
  { name: "Spice paste", pallets: 2, tone: "bg-pandan text-leaf-950" },
];
const TOTAL = 10;

export function ContainerDemo() {
  const [mine, setMine] = useState(3);
  // Whole shipments only: another exporter's group either fits entirely or waits for another sailing.
  let used = mine;
  const placed: typeof OTHERS = [];
  const waiting: typeof OTHERS = [];
  for (const o of OTHERS) {
    if (used + o.pallets <= TOTAL) { placed.push(o); used += o.pallets; } else waiting.push(o);
  }
  const others = placed.flatMap((o) => Array.from({ length: o.pallets }, () => o));
  const slots = Array.from({ length: TOTAL }, (_, i) => {
    if (i < mine) return { kind: "you" as const };
    const o = others[i - mine];
    return o ? { kind: "other" as const, o } : { kind: "empty" as const };
  });
  const filled = used;

  return (
    <figure className="w-full">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-white">
        <label className="flex items-center gap-3 text-sm font-semibold" htmlFor="pallets">
          <Pallet className="text-xl text-pandan" />
          My pallets
          <input id="pallets" type="range" min={1} max={8} value={mine} onChange={(e) => setMine(Number(e.target.value))}
            className="w-32 accent-pandan sm:w-44" aria-valuetext={`${mine} pallets`} />
          <output className="tnum display w-6 text-2xl font-bold text-pandan">{mine}</output>
        </label>
        <p aria-live="polite" className="tnum text-sm text-pandan-soft">
          {`${filled} of ${TOTAL} slots filled`}
          {waiting.length > 0 && ` · ${waiting.map((w) => w.name).join(", ")} would need another sailing`}
        </p>
      </div>

      <figcaption className="mb-3 text-xs text-pandan-soft">
        <span className="mr-1.5 rounded-sm border border-dashed border-kraft bg-kraft-soft px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#5e410c]">Simulated</span>
        Other exporters in this picture are demo data. Real pools only include halal-verified SMEs.
      </figcaption>

      {/* Container, plan view: corrugated shell, corner castings, ten slots */}
      <div className="relative rounded-md bg-[#d9d4c5] p-3 pr-6 shadow-[0_28px_50px_-20px_rgb(0_0_0/0.65)] sm:p-4 sm:pr-8">
        <div className="corrugated pointer-events-none absolute inset-0 rounded-md" />
        <div className="absolute left-0 top-0 h-4 w-4 rounded-tl-md bg-leaf-950/70" />
        <div className="absolute right-0 top-0 h-4 w-4 rounded-tr-md bg-leaf-950/70" />
        <div className="absolute bottom-0 left-0 h-4 w-4 rounded-bl-md bg-leaf-950/70" />
        <div className="absolute bottom-0 right-0 h-4 w-4 rounded-br-md bg-leaf-950/70" />
        <ul className="relative grid grid-cols-5 gap-2 rounded bg-leaf-950 p-2 sm:gap-2.5 sm:p-3">
          {slots.map((s, i) => (
            <li key={`${i}-${s.kind}-${mine}`}
              style={{ animationDelay: `${i * 55}ms` }}
              className={`pack-in flex aspect-[4/3] flex-col items-center justify-center rounded text-center text-[10px] font-bold leading-tight sm:text-xs ${
                s.kind === "you" ? "bg-sambal text-white ring-2 ring-white/80"
                : s.kind === "other" ? s.o.tone
                : "border-2 border-dashed border-leaf-600/70 text-leaf-400"}`}>
              {s.kind === "you" && <span>YOU</span>}
              {s.kind === "other" && <span className="px-1">{s.o.name}</span>}
              {s.kind === "empty" && <span>open</span>}
            </li>
          ))}
        </ul>
        <p className="relative mt-2 flex justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-leaf-900/70">
          <span>DEMO 000000 · 20G1</span>
          <span>Port Klang to Jakarta</span>
        </p>
      </div>
    </figure>
  );
}
