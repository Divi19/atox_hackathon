import { ContainerDemo } from "@/components/container-demo";
import { ArrowRight, Compass, ListCheck, Sailing } from "@/components/icons";
import { LinkButton, Tag, WhoBadge } from "@/components/ui";

function MarketSketch() {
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

function ExportSketch() {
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

function SailingSketch() {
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

const AGENTS = [
  {
    icon: Compass,
    name: "Market AI",
    line: "finds you a buyer.",
    body: "Scores export markets from UN Comtrade data, matches importers already buying similar Malaysian food, and drafts one email per buyer. Nothing sends without your approval.",
    sketch: <MarketSketch />,
  },
  {
    icon: ListCheck,
    name: "Export AI",
    line: "tells you exactly what is missing and who fixes it.",
    body: "Malaysian export and destination import tasks, who is in charge of each, and a source on every line. Your label is checked against the destination's rules. Guidance only.",
    sketch: <ExportSketch />,
  },
  {
    icon: Sailing,
    name: "Logistics AI",
    line: "actually ships it.",
    body: "Join a shared 20ft container with other halal exporters. A scheduling agent weighs ready dates, certificate expiry, shelf life and cost, then picks the sailing that fills it.",
    sketch: <SailingSketch />,
  },
];

export default function Home() {
  return (
    <>
      {/* First viewport: the mechanism, not a claim about it */}
      <section className="leaf-ground on-leaf relative text-white">
        <div className="mx-auto grid max-w-6xl gap-x-10 px-5 pb-6 pt-10 lg:grid-cols-12 lg:pt-16">
          <h1 className="text-[clamp(2.6rem,7vw,6rem)] font-extrabold leading-[0.98] tracking-[-0.035em] lg:col-span-12">
            Share a container.
            <br />
            <span className="text-pandan">Ship your halal food.</span>
          </h1>
          <div className="mt-6 lg:col-span-5 lg:mt-10">
            <p className="max-w-xl text-lg leading-relaxed text-pandan-soft">
              Pool your pallets with other verified halal exporters into one 20ft container, on the sailing that fills it. Three AI agents find the buyer, list the paperwork and plan the sailing. Pools, sailings and rates are simulated in this demo.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton href="/register" className="px-6 py-3.5 text-base">
                Register your product <ArrowRight className="text-lg" />
              </LinkButton>
              <LinkButton href="/register?demo=aida" variant="secondary" className="border-pandan px-6 py-3.5 text-base text-pandan hover:bg-pandan hover:text-leaf-950">
                Try the demo with Puan Aida
              </LinkButton>
            </div>
          </div>
          <div className="relative z-10 mt-12 lg:col-span-7 lg:-mb-24 lg:mt-6 lg:-rotate-[1.5deg]">
            <ContainerDemo />
          </div>
        </div>
      </section>

      {/* Three agents, one parcel */}
      <section className="leaf-ground-soft pb-20 pt-16 lg:pt-44">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="max-w-3xl text-3xl font-bold leading-[1.05] tracking-[-0.025em] text-leaf-900 sm:text-5xl">
            One parcel, three hands to pass it through.
          </h2>
          <ol className="relative mt-14 space-y-16">
            <span aria-hidden="true" className="absolute bottom-0 left-[1.15rem] top-3 hidden border-l-2 border-dashed border-kraft/70 lg:block" />
            {AGENTS.map((a, i) => (
              <li key={a.name} className="relative grid items-center gap-8 lg:grid-cols-12 lg:pl-14">
                <span aria-hidden="true" className="absolute left-0 top-1 hidden h-9 w-9 items-center justify-center rounded-full bg-leaf-800 text-xl text-pandan ring-4 ring-paper lg:flex">
                  <a.icon />
                </span>
                <div className={`lg:col-span-5 ${i % 2 ? "lg:order-2 lg:col-start-8" : ""}`}>
                  <h3 className="text-2xl font-bold leading-tight tracking-[-0.015em] text-leaf-900 sm:text-3xl">
                    <span className="text-leaf-600">{a.name}</span> {a.line}
                  </h3>
                  <p className="mt-3 max-w-md text-base leading-relaxed text-ink-soft">{a.body}</p>
                </div>
                <div className={`lg:col-span-6 ${i % 2 ? "lg:order-1" : "lg:col-start-7"}`}>{a.sketch}</div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Halal checked once */}
      <section className="leaf-ground on-leaf text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="text-4xl font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-6xl">
              Halal is checked <span className="text-pandan">once</span>, at the door.
            </h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-pandan-soft">
              A valid JAKIM halal certificate is required to join. We check it at registration and we do not certify. Everyone you share a container with has passed the same check, so halal is never re-checked at the pool.
            </p>
          </div>
          <div className="flex justify-center lg:col-span-5">
            <div aria-label="Verified on registration" className="relative rotate-3">
              <span aria-hidden="true" className="absolute -top-14 left-1/2 h-16 w-px -translate-x-1/2 bg-kraft" />
              <div className="w-64 rounded-md bg-kraft-soft px-6 pb-7 pt-9 text-leaf-950 shadow-[0_26px_40px_-18px_rgb(0_0_0/0.6)] [clip-path:polygon(14%_0,86%_0,100%_14%,100%_100%,0_100%,0_14%)]">
                <span aria-hidden="true" className="absolute left-1/2 top-4 h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-leaf-900" />
                <p className="display text-3xl font-extrabold leading-none tracking-[-0.02em]">Verified on registration</p>
                <p className="mt-4 border-t-2 border-dashed border-kraft pt-3 text-sm font-semibold text-[#5e410c]">
                  Product, label and certificate read once. Status is re-checked by code when you confirm.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Close */}
      <section className="leaf-ground-soft">
        <div className="mx-auto max-w-6xl px-5 py-20 text-center">
          <h2 className="mx-auto max-w-3xl text-4xl font-extrabold leading-[1.02] tracking-[-0.03em] text-leaf-900 sm:text-6xl">
            Ready when your pallets are.
          </h2>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <LinkButton href="/register" className="px-6 py-3.5 text-base">
              Register your product <ArrowRight className="text-lg" />
            </LinkButton>
            <LinkButton href="/register?demo=aida" variant="secondary" className="px-6 py-3.5 text-base">
              Use demo SME (Aida)
            </LinkButton>
          </div>
          <p className="mx-auto mt-8 max-w-xl text-xs leading-relaxed text-ink-mute">
            Demo persona Puan Aida (Aida Premium Sambal, Kedah) is an illustrative composite.
          </p>
        </div>
      </section>
    </>
  );
}
