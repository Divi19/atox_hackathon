import { ContainerDemo } from "@/components/container-demo";
import { ArrowDown, ArrowRight, Compass, LeafMark, ListCheck, Sailing } from "@/components/icons";
import { Services } from "@/components/services";
import { SlideNav } from "@/components/slide-nav";
import { LinkButton, Tag } from "@/components/ui";

const SLIDE = "snap-slide flex min-h-[calc(100svh-4rem)] items-center";
const H2 = "display text-[clamp(2.2rem,min(6vw,10svh),4.75rem)] font-extrabold leading-[1.02] tracking-[-0.03em]";

const ROUTE = [
  { verb: "Find.", who: "Market AI", note: "Consulting" },
  { verb: "Prepare.", who: "Export AI", note: "Consulting" },
  { verb: "Ship.", who: "Logistics AI", note: "Pooled shipping" },
];

const LANES: { who: string; bar: string; cols: string; optional?: { text: string; cols: string }; note: string }[] = [
  { who: "New to export, no buyer yet", bar: "Market AI, then Export AI, then Logistics AI", cols: "col-start-1 col-span-3", note: "The full route. Small scale, so you always pool." },
  { who: "Have a buyer, stuck on the rules", bar: "Export AI", cols: "col-start-2 col-span-1", optional: { text: "Ship, if you want", cols: "col-start-3 col-span-1" }, note: "Checklist, label and documents." },
  { who: "Already exporting, volume too small", bar: "Logistics AI", cols: "col-start-3 col-span-1", note: "Pool 1 to 5 pallets with other halal SMEs." },
];

const GUARDRAILS = [
  { icon: Compass, who: "Market AI", rule: "Nothing is sent until you approve it." },
  { icon: ListCheck, who: "Export AI", rule: "Guidance only. Every task cites its rule." },
  { icon: Sailing, who: "Logistics AI", rule: "Halal-certified SMEs only, checked at sign-up." },
];

export default function Home() {
  return (
    <div className="snap-page">
      <SlideNav ids={["hero", "why", "route", "services", "ship", "trust", "start"]} />

      {/* 1. Hero: the whole route in one view */}
      <section id="hero" className="snap-slide leaf-ground on-leaf relative flex min-h-[calc(100svh-4rem)] flex-col justify-between overflow-hidden text-white">
        <div className="mx-auto w-full max-w-6xl px-5 pt-10 lg:pt-14">
          <h1 className="display text-[clamp(2.4rem,min(5.8vw,10svh),5.5rem)] font-extrabold leading-[0.98] tracking-[-0.035em]">
            From halal certificate
            <br />
            to <span className="text-pandan">first shipment.</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-pandan-soft sm:text-lg">
            HalalShip is built to take a halal-certified food SME from no buyer to a shipped container. The plan is separate services, used together or one at a time. The demo today runs only the full route.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <LinkButton href="/register" className="px-6 py-3.5 text-base">
              Start your export <ArrowRight className="text-lg" />
            </LinkButton>
            <LinkButton href="#services" variant="secondary" className="border-pandan px-6 py-3.5 text-base text-pandan hover:bg-pandan hover:text-leaf-950">
              See the services
            </LinkButton>
          </div>
        </div>

        <div className="mx-auto w-full max-w-6xl px-5 py-8">
          <ol className="relative grid grid-cols-3 gap-4">
            <span aria-hidden="true" className="absolute left-0 right-0 top-[7px] border-t-2 border-dashed border-kraft/80" />
            {ROUTE.map((r) => (
              <li key={r.verb} className="relative pt-6">
                <span aria-hidden="true" className="absolute left-0 top-0 h-4 w-4 rounded-full bg-pandan ring-4 ring-leaf-900" />
                <a href="#services" className="group block text-white no-underline">
                  <span className="display block text-[clamp(1.6rem,4vw,3.25rem)] font-extrabold leading-none tracking-[-0.03em] transition-colors group-hover:text-pandan">{r.verb}</span>
                  <span className="mt-2 block text-sm font-semibold text-pandan-soft">{r.who} · {r.note}</span>
                </a>
              </li>
            ))}
          </ol>
          <p className="mt-5 text-sm font-semibold text-pandan">Start anywhere. Planned: pay per service.</p>
        </div>

        <div aria-hidden="true" className="relative overflow-hidden border-t border-pandan/15 py-2">
          <div className="marquee flex w-max whitespace-nowrap">
            {[0, 1].map((k) => (
              <span key={k} className="display outline-text pr-10 text-[clamp(2.2rem,7svh,4rem)] font-extrabold uppercase leading-none">
                Find · Prepare · Ship · Find · Prepare · Ship · Find · Prepare · Ship ·
              </span>
            ))}
          </div>
        </div>
        <a href="#why" className="absolute bottom-[4.25rem] right-5 hidden items-center gap-1.5 text-xs font-semibold text-pandan-soft no-underline hover:text-white lg:flex">
          Scroll <ArrowDown className="text-base" />
        </a>
      </section>

      {/* 2. Why: the gap */}
      <section id="why" className={`${SLIDE} leaf-ground-soft`}>
        <div className="mx-auto w-full max-w-6xl px-5 py-12">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-6">
              <h2 className={`${H2} text-leaf-900`}>Most halal SMEs never export.</h2>
              <div className="rule-dash mt-5 w-24" />
              <p className="mt-5 max-w-lg text-base leading-relaxed text-ink-soft sm:text-lg">
                Malaysia has thousands of halal-certified SMEs and only a fraction sell abroad. Finding a buyer, learning the import rules and filling a container alone are three walls, and each one stops a different business.
              </p>
            </div>
            <div className="lg:col-span-6">
              <ul aria-label="1 in 8 halal-certified SMEs exports" className="grid grid-cols-4 gap-3">
                {Array.from({ length: 8 }, (_, i) => (
                  <li key={i} className={`flex aspect-square items-center justify-center rounded-2xl text-3xl sm:text-4xl ${i === 0 ? "bg-leaf-800 text-pandan shadow-[0_18px_28px_-16px_rgb(12_51_36/0.7)]" : "border-2 border-dashed border-line-strong text-line-strong"}`}>
                    <LeafMark />
                  </li>
                ))}
              </ul>
              <p className="display mt-4 text-2xl font-extrabold tracking-[-0.02em] text-leaf-900 sm:text-3xl">1 in 8 exports. <span className="text-ink-mute">The rest stay local.</span></p>
            </div>
          </div>
          <dl className="mt-10 grid gap-6 border-t-2 border-dashed border-kraft/70 pt-6 sm:grid-cols-3">
            {[
              ["7,306", "halal-certified SMEs (2023)"],
              ["~956", "SME halal exporters (2Q 2025)"],
              ["Oct 2028", "Indonesia mandates halal imports"],
            ].map(([n, l]) => (
              <div key={n}>
                <dt className="display text-3xl font-extrabold tracking-[-0.025em] text-leaf-800 tnum sm:text-4xl">{n}</dt>
                <dd className="mt-1 text-sm font-semibold text-ink-soft">{l}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-xs leading-relaxed text-ink-mute">
            Indicative: certified and exporter counts are from different years. Sources: Dewan Rakyat 2023; Malay Mail, 2Q 2025; Indonesia PP 40/2026.
          </p>
        </div>
      </section>

      {/* 3. Route: start where you are stuck */}
      <section id="route" className={`${SLIDE} leaf-ground on-leaf text-white`}>
        <div className="mx-auto w-full max-w-6xl px-5 py-8">
          <h2 className={`${H2} max-w-3xl`}>Start where you are stuck.</h2>
          <div className="rule-dash mt-5 w-24" />
          <p className="mt-5 max-w-xl text-base leading-relaxed text-pandan-soft sm:text-lg">
            Take the whole route or just one stage. Each stage is designed as its own service, so you can pay only for the help you need once pricing is live.
          </p>
          <div className="mt-6">
            <div className="grid grid-cols-3 gap-3 text-xs font-bold uppercase tracking-[0.12em] text-pandan">
              <span>Find</span><span>Prepare</span><span>Ship</span>
            </div>
            {LANES.map((l) => (
              <div key={l.who} className="mt-5">
                <p className="text-sm font-bold text-white sm:text-base">{l.who}</p>
                <div className="mt-2 grid grid-cols-3 gap-3">
                  <div className={`${l.cols} rounded-xl bg-pandan px-4 py-3 text-xs font-bold text-leaf-950 sm:text-sm`}>{l.bar}</div>
                  {l.optional && (
                    <div className={`${l.optional.cols} rounded-xl border-2 border-dashed border-pandan/70 px-4 py-3 text-xs font-semibold text-pandan sm:text-sm`}>{l.optional.text}</div>
                  )}
                </div>
                <p className="mt-1.5 text-sm text-pandan-soft">{l.note}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Services: a la carte, priced per service */}
      <section id="services" className={`${SLIDE} leaf-ground-soft`}>
        <div className="mx-auto w-full max-w-6xl px-5 py-8">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className={`${H2} text-leaf-900`}>One service. Or all three.</h2>
              <div className="rule-dash mt-5 w-24" />
            </div>
            <p className="flex items-center gap-2 text-sm font-semibold text-ink-soft">
              Charged per service <Tag kind="PROPOSED PRICE" /> The demo runs all three in one flow.
            </p>
          </div>
          <Services />
        </div>
      </section>

      {/* 5. Ship: logistics as a service */}
      <section id="ship" className={`${SLIDE} leaf-ground on-leaf text-white`}>
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 py-8 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <h2 className={`${H2} text-[clamp(1.9rem,min(4.2vw,8svh),3.4rem)]`}>
              Pooled by algorithm. <span className="text-pandan">Shipped halal-only.</span>
            </h2>
            <div className="rule-dash mt-5 w-24" />
            <ul className="mt-5 space-y-3 text-base leading-relaxed text-pandan-soft">
              <li>A pooling and scheduling algorithm fills the container and picks the sailing.</li>
              <li>Planned: we source a carrier with a pure-halal container going to your country.</li>
              <li>Only halal-certified SMEs share the box: no cross-contamination.</li>
            </ul>
            <div className="mt-6 grid grid-cols-2 gap-4 rounded-xl border border-pandan/25 p-4">
              <div>
                <p className="text-xs font-semibold text-pandan-soft">Alone, 3 of 10 slots</p>
                <p className="display text-xl font-extrabold tnum">USD 550–800</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-pandan-soft">Pooled, your 3 of 10</p>
                <p className="display text-xl font-extrabold text-pandan tnum">USD 165–240</p>
              </div>
              <p className="col-span-2 flex items-center gap-2 text-xs text-pandan-soft"><Tag kind="INDICATIVE" /> Not a quote. The pool, other SMEs and sailings are simulated.</p>
            </div>
          </div>
          <div className="lg:col-span-7 lg:-rotate-[1.5deg]">
            <ContainerDemo />
          </div>
        </div>
      </section>

      {/* 6. Trust: you stay in control */}
      <section id="trust" className={`${SLIDE} leaf-ground-soft`}>
        <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 py-12 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-6">
            <h2 className={`${H2} text-leaf-900`}>You approve every step.</h2>
            <div className="rule-dash mt-5 w-24" />
            <p className="mt-5 max-w-lg text-base leading-relaxed text-ink-soft sm:text-lg">
              The AI does the research and the maths. A valid JAKIM halal certificate is checked once at sign-up, we do not certify, and everyone you share a container with has passed the same check.
            </p>
            <div className="relative mt-10 inline-block rotate-[-2deg]">
              <span aria-hidden="true" className="absolute -top-8 left-1/2 h-9 w-px bg-kraft" />
              <div className="rounded-md bg-leaf-800 px-6 py-5 text-white shadow-[0_22px_34px_-18px_rgb(12_51_36/0.8)] [clip-path:polygon(10%_0,90%_0,100%_22%,100%_100%,0_100%,0_22%)]">
                <span aria-hidden="true" className="mb-2 block h-3 w-3 rounded-full bg-paper" />
                <p className="display text-2xl font-extrabold tracking-[-0.02em]">Verified at sign-up</p>
              </div>
            </div>
          </div>
          <ul className="lg:col-span-6">
            {GUARDRAILS.map((g) => (
              <li key={g.who} className="flex items-start gap-4 border-t-2 border-dashed border-kraft/70 py-6 last:border-b-2">
                <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-leaf-800 text-xl text-pandan"><g.icon /></span>
                <div>
                  <p className="display text-2xl font-extrabold tracking-[-0.02em] text-leaf-900">{g.who}</p>
                  <p className="mt-1 text-base text-ink-soft">{g.rule}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 7. Close */}
      <section id="start" className={`${SLIDE} leaf-ground on-leaf text-white`}>
        <div className="mx-auto w-full max-w-6xl px-5 py-12">
          <h2 className="display max-w-4xl text-[clamp(2.4rem,min(6.4vw,11svh),5.5rem)] font-extrabold leading-[1] tracking-[-0.035em]">
            Your first export, <span className="text-pandan">RM728 plus freight.</span>
          </h2>
          <div className="rule-dash mt-5 w-24" />
          <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-base leading-relaxed text-pandan-soft sm:text-lg">
            <Tag kind="PROPOSED PRICE" />
            <span className="tnum">RM249 Market AI + RM299 Export AI + 3 pallets at RM60.</span>
          </p>
          <p className="mt-2 max-w-xl text-sm text-pandan-soft/90">
            For comparison, a halal-certification consultant charges RM5k to RM25k (FMT). One service or all three, once pricing is live.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton href="/register" className="px-6 py-3.5 text-base">
              Start your export <ArrowRight className="text-lg" />
            </LinkButton>
            <LinkButton href="/register?demo=aida" variant="secondary" className="border-pandan px-6 py-3.5 text-base text-pandan hover:bg-pandan hover:text-leaf-950">
              Try the demo with Puan Aida
            </LinkButton>
          </div>
          <p className="mt-8 max-w-xl text-xs leading-relaxed text-pandan-soft/80">
            Demo persona Puan Aida (Aida Premium Sambal, Kedah) is an illustrative composite. Prices are proposed, not final.
          </p>
        </div>
      </section>
    </div>
  );
}
