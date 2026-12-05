import { Tag, WhoBadge } from "@/components/ui";

export function MarketSketch() {
  const rows = [
    ["Indonesia", 86, true],
    ["Singapore", 71, false],
    ["Brunei", 44, false],
    ["Saudi Arabia", 38, false],
  ] as const;
  return (
    <div className="rounded-2xl border border-line bg-sheet p-5 shadow-[0_14px_30px_-22px_rgb(12_51_36/0.5)]">
      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="text-sm font-bold text-leaf-900">Where to sell</p>
        <Tag kind="SAMPLE DATA" />
      </div>
      <ul className="space-y-3">
        {rows.map(([c, s, rec]) => (
          <li key={c}>
            <div className="flex items-center justify-between text-sm font-semibold">
              <span>
                {c}
                {rec && <span className="ml-2 rounded-full bg-leaf-800 px-2 py-0.5 text-[11px] font-bold text-white">Recommended</span>}
              </span>
              <span className="tnum text-ink-soft">{s}</span>
            </div>
            <div className="mt-1 h-2.5 rounded-full bg-paper-2">
              <div className={`h-2.5 rounded-full ${rec ? "bg-leaf-700" : "bg-leaf-400"}`} style={{ width: `${s}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ExportSketch() {
  const rows: [string, string, boolean][] = [
    ["Halal certificate accepted at destination", "exporter", true],
    ["Importer registration and permits", "importer", false],
    ["Label language and required elements", "both", false],
  ];
  return (
    <div className="rounded-2xl border border-line bg-sheet p-5 shadow-[0_14px_30px_-22px_rgb(12_51_36/0.5)]">
      <p className="mb-3 text-sm font-bold text-leaf-900">Export task list</p>
      <ul className="divide-y divide-line">
        {rows.map(([t, who, done]) => (
          <li key={t} className="flex items-start gap-3 py-3">
            <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 ${done ? "border-leaf-700 bg-leaf-700 text-white" : "border-line-strong"}`}>
              {done && <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.500l5 5 9-10" /></svg>}
            </span>
            <div>
              <p className="text-sm font-semibold">{t}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <WhoBadge who={who} />
                <span className="text-xs text-ink-mute">Source and authority on every line</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SailingSketch() {
  const rows = [
    ["S1", 60, false],
    ["S2", 90, true],
    ["S3", 40, false],
  ] as const;
  return (
    <div className="rounded-2xl border border-line bg-sheet p-5 shadow-[0_14px_30px_-22px_rgb(12_51_36/0.5)]">
      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="text-sm font-bold text-leaf-900">Sailings</p>
        <Tag kind="SIMULATED" />
      </div>
      <ul className="grid gap-3 sm:grid-cols-3">
        {rows.map(([id, pct, rec]) => (
          <li key={id} className={`rounded-xl border-2 p-3 ${rec ? "border-leaf-700 bg-pandan-soft/50" : "border-line"}`}>
            <p className="flex items-center justify-between text-sm font-bold">
              {id}
              {rec && <span className="rounded-full bg-leaf-800 px-2 py-0.5 text-[11px] font-bold text-white">Best fill</span>}
            </p>
            <div className="mt-3 h-14 overflow-hidden rounded bg-paper-2">
              <div className="corrugated h-full bg-leaf-600" style={{ width: `${pct}%` }} />
            </div>
            <p className="tnum mt-2 text-xs font-semibold text-ink-soft">{pct / 10} of 10 pallets</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

