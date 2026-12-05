"use client";

import { useState } from "react";
import { ArrowRight } from "@/components/icons";
import { ExportSketch, MarketSketch, SailingSketch } from "@/components/landing-sketches";
import { LinkButton } from "@/components/ui";

const SERVICES = [
  {
    id: "market",
    name: "Market AI",
    kind: "Consulting · find a buyer",
    price: "RM249",
    unit: "report, buyer list and outreach",
    body: "Scores export markets from UN Comtrade data, matches importers already buying similar Malaysian food, and drafts outreach for you to approve. The market scan is free. Only needed when you have no buyer yet.",
    sketch: <MarketSketch />,
  },
  {
    id: "export",
    name: "Export AI",
    kind: "Consulting · prepare the paperwork",
    price: "RM299",
    unit: "checklist, label gap and documents",
    body: "Malaysian export and destination import rules as tasks, each with an owner and a source. Your label is checked against the destination's rules. Guidance only: confirm with the authority named on each task.",
    sketch: <ExportSketch />,
  },
  {
    id: "logistics",
    name: "Logistics AI",
    kind: "Logistics as a service · ship together",
    price: "RM60",
    unit: "per pallet, freight at cost",
    body: "An algorithm pools your pallets with other halal-certified SMEs going to the same country, then picks the sailing. Invoice and packing list are free. Pools, sailings and rates are simulated in this demo.",
    sketch: <SailingSketch />,
  },
];

export function Services() {
  const [open, setOpen] = useState(0);
  const active = SERVICES[open];
  return (
    <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
      <ul className="lg:col-span-6">
        {SERVICES.map((s, i) => {
          const on = i === open;
          return (
            <li key={s.id} className="border-t-2 border-dashed border-kraft/70 last:border-b-2">
              <button type="button" aria-expanded={on} aria-controls={`svc-${s.id}`} onClick={() => setOpen(i)}
                className="group flex w-full items-baseline justify-between gap-4 py-4 text-left">
                <span>
                  <span className={`display block text-3xl font-extrabold tracking-[-0.025em] transition-colors sm:text-4xl ${on ? "text-leaf-900" : "text-ink-mute group-hover:text-leaf-700"}`}>
                    {s.name}
                  </span>
                  <span className="mt-1 block text-sm font-semibold text-ink-soft">{s.kind}</span>
                </span>
                <span className="text-right">
                  <span className={`display block text-2xl font-extrabold tnum ${on ? "text-leaf-700" : "text-ink-mute"}`}>{s.price}</span>
                  <span className="block text-xs text-ink-mute">{s.unit}</span>
                </span>
              </button>
              <div id={`svc-${s.id}`} hidden={!on} className="pb-5">
                <p className="max-w-lg text-base leading-relaxed text-ink-soft">{s.body}</p>
                <div className="mt-4"><LinkButton href="/register" variant="secondary">Try {s.name} in the demo <ArrowRight className="text-base" /></LinkButton></div>
              </div>
            </li>
          );
        })}
      </ul>
      <div key={active.id} className="pack-in lg:col-span-6" aria-live="polite">{active.sketch}</div>
    </div>
  );
}
