import { ContainerDemo } from "@/components/container-demo";
import { ArrowDown, ArrowRight, Compass, ListCheck, Sailing } from "@/components/icons";
import { SlideNav } from "@/components/slide-nav";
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
    id: "market",
    dark: false,
    icon: Compass,
    name: "Market AI",
    line: "finds you a buyer.",
    body: "Scores export markets from UN Comtrade data, matches importers already buying similar Malaysian food, and drafts one email per buyer. Nothing sends without your approval.",
    sketch: <MarketSketch />,
  },
  {
    id: "export",
    dark: true,
    icon: ListCheck,
    name: "Export AI",
    line: "tells you exactly what is missing and who fixes it.",
    body: "Malaysian export and destination import tasks, who is in charge of each, and a source on every line. Your label is checked against the destination's rules. Guidance only.",
    sketch: <ExportSketch />,
  },
  {
    id: "logistics",
    dark: false,
    icon: Sailing,
    name: "Logistics AI",
    line: "plans the sailing that fills your container.",
    body: "Join a shared 20ft container with other halal exporters. A scheduling agent weighs ready dates, certificate expiry, shelf life and cost, then recommends the sailing. Pools, sailings and rates are simulated in this demo.",
    sketch: <SailingSketch />,
  },
];

const SLIDE = "snap-slide flex min-h-svh items-center";

export default function Home() {
  return (
    <div className="snap-page">
      <SlideNav ids={["hero", "market", "export", "logistics", "halal", "start"]} />

      {/* 1. First screen: the mechanism, not a claim about it */}
      <section id="hero" className="snap-slide leaf-ground on-leaf relative flex min-h-[calc(100svh-4rem)] items-center text-white [scroll-margin-top:4rem]">
        <div className="mx-auto grid w-full max-w-6xl gap-x-10 px-5 pb-16 pt-6 lg:grid-cols-12">
          <h1 className="text-[clamp(2.6rem,min(7vw,11svh),6rem)] font-extrabold leading-[0.98] tracking-[-0.035em] lg:col-span-12">
            Share a container.
            <br />
            <span className="text-pandan">Ship your halal food.</span>
          </h1>
          <div className="mt-6 lg:col-span-5 lg:mt-8">
            <p className="max-w-xl text-base leading-relaxed text-pandan-soft sm:text-lg">
              Pool your pallets with other verified halal exporters into one 20ft container. Three AI agents find the buyer, list the paperwork and plan the sailing (simulated in this demo).
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <LinkButton href="/register" className="px-6 py-3.5 text-base">
                Register your product <ArrowRight className="text-lg" />
              </LinkButton>
              <LinkButton href="/register?demo=aida" variant="secondary" className="border-pandan px-6 py-3.5 text-base text-pandan hover:bg-pandan hover:text-leaf-950">
                Try the demo with Puan Aida
              </LinkButton>
            </div>
          </div>
          <div className="relative z-10 mt-10 lg:col-span-7 lg:mt-4 lg:-rotate-[1.5deg]">
            <ContainerDemo />
          </div>
        </div>
        <a href="#market" className="absolute bottom-5 left-1/2 hidden -translate-x-1/2 items-center gap-1.5 text-xs font-semibold text-pandan-soft no-underline hover:text-white lg:flex">
          Scroll <ArrowDown className="text-base" />
        </a>
      </section>

      {/* 2-4. One agent per screen */}
      {AGENTS.map((a, i) => (
        <section key={a.id} id={a.id} className={`${SLIDE} ${a.dark ? "leaf-ground on-leaf text-white" : "leaf-ground-soft"}`}>
          <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 py-20 lg:grid-cols-12 lg:gap-14">
            <div className={`lg:col-span-5 ${i % 2 ? "lg:order-2 lg:col-start-8" : ""}`}>
              <span aria-hidden="true" className={`mb-5 flex h-12 w-12 items-center justify-center rounded-full text-2xl ${a.dark ? "bg-pandan text-leaf-950" : "bg-leaf-800 text-pandan"}`}>
                <a.icon />
              </span>
              <h2 className={`text-4xl font-extrabold leading-[1.04] tracking-[-0.03em] sm:text-5xl ${a.dark ? "text-white" : "text-leaf-900"}`}>
                <span className={a.dark ? "text-pandan" : "text-leaf-600"}>{a.name}</span> {a.line}
              </h2>
              <p className={`mt-5 max-w-md text-base leading-relaxed sm:text-lg ${a.dark ? "text-pandan-soft" : "text-ink-soft"}`}>{a.body}</p>
            </div>
            <div className={`lg:col-span-6 ${i % 2 ? "lg:order-1" : "lg:col-start-7"} text-ink`}>{a.sketch}</div>
          </div>
        </section>
      ))}

      {/* 5. Halal checked once */}
      <section id="halal" className={`${SLIDE} leaf-ground on-leaf text-white`}>
        <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="text-[clamp(2.4rem,min(7vw,12svh),5.5rem)] font-extrabold leading-[1.02] tracking-[-0.03em]">
              Halal is checked <span className="text-pandan">once</span>, at the door.
            </h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-pandan-soft">
              A valid JAKIM halal certificate is required to join. We check it at registration and we do not certify. Everyone you share a container with has passed the same check, so halal is never re-checked at the pool.
            </p>
          </div>
          <div className="flex justify-center pt-14 lg:col-span-5">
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

      {/* 6. Close */}
      <section id="start" className={`${SLIDE} leaf-ground-soft`}>
        <div className="mx-auto w-full max-w-6xl px-5 py-20 text-center">
          <h2 className="mx-auto max-w-3xl text-[clamp(2.6rem,min(8vw,13svh),5.5rem)] font-extrabold leading-[1.02] tracking-[-0.03em] text-leaf-900">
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
    </div>
  );
}
