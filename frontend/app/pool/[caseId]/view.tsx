"use client";

import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api, MY_STATES, type CaseView, type PoolView, type Recommendation, type SailingOption } from "@/lib/api";
import { Docket } from "@/components/shell";
import { Button, Card, ErrorBox, fmtDate, Loading, PageTitle, Req, RequiredNote, Steps, Tag, usd } from "@/components/ui";

const PALETTE = ["bg-[#2f7f9c]", "bg-kraft", "bg-[#7a5ab0]", "bg-[#c0577a]", "bg-[#6f8f1f]", "bg-[#0f7f86]", "bg-[#a14fa0]", "bg-[#d4772a]"];

function isoPlus(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

// A 20ft container seen from the side: steel frame, corner castings, cargo bay with pallets on a wooden base,
// and the door end. Hovering or focusing a pallet (or a member in the list) lifts that SME's pallets and dims the rest.
function Container({ option, colors, alias, port, hover, setHover }: {
  option: SailingOption; colors: Record<string, string>; alias: Record<string, string>; port: string; hover: string | null; setHover: (id: string | null) => void;
}) {
  return (
    <figure>
      <div className="drop-shadow-[0_22px_22px_rgb(12_51_36/0.35)]">
        <div className="relative rounded-xl bg-[#c9c3b1] p-3">
          <div className="corrugated pointer-events-none absolute inset-0 rounded-xl opacity-60" />
          {["left-1 top-1", "right-1 top-1", "bottom-1 left-1", "bottom-1 right-1"].map((c) => (
            <span key={c} aria-hidden="true" className={`absolute ${c} h-3.5 w-3.5 rounded-[3px] bg-[#7d775f] shadow-inner`} />
          ))}
          <div className="relative flex items-stretch gap-2">
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex items-center justify-between px-1 text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#4f4a3a]">
                <span>HalalShip · 20G1</span>
                <span>Port Klang to {port}</span>
              </div>
              <div className="relative grid grid-cols-5 gap-2.5 rounded-md bg-leaf-950 p-3 shadow-[inset_0_6px_14px_rgb(0_0_0/0.55)] sm:gap-3 sm:p-4">
                {option.layout.map((s) => {
                  const id = s.sme_id;
                  const dimmed = hover !== null && id !== hover;
                  const lifted = hover !== null && id === hover;
                  if (!id) {
                    return (
                      <div key={s.slot} className="flex aspect-[4/3] items-center justify-center rounded border-2 border-dashed border-leaf-600/60 text-[11px] font-semibold uppercase tracking-wide text-leaf-400/80">
                        empty
                      </div>
                    );
                  }
                  const label = s.is_user ? "YOU" : alias[id]?.replace("Exporter ", "") ?? "?";
                  return (
                    <button key={s.slot} type="button"
                      aria-label={`${s.is_user ? "Your pallet" : alias[id] ?? "Another exporter"}${s.is_simulated ? ", simulated" : ""}`}
                      onMouseEnter={() => setHover(id)} onMouseLeave={() => setHover(null)}
                      onFocus={() => setHover(id)} onBlur={() => setHover(null)}
                      className={`relative flex aspect-[4/3] min-w-0 flex-col rounded text-white outline-none transition duration-200 ease-out focus-visible:ring-4 focus-visible:ring-pandan ${dimmed ? "scale-95 opacity-35 saturate-50" : ""} ${lifted ? "z-10 -translate-y-2 scale-[1.06]" : ""}`}>
                      <span style={{ animationDelay: `${s.slot * 45}ms` }} className="pack-in flex h-full min-h-0 flex-col">
                        <span className={`relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden rounded-t-[5px] px-1 text-center ${s.is_user ? "bg-sambal" : colors[id]} ${lifted ? "shadow-[0_14px_22px_-6px_rgb(0_0_0/0.6)] ring-2 ring-white" : "ring-1 ring-black/20"}`}>
                          <span aria-hidden="true" className="absolute inset-y-0 left-[28%] w-1.5 bg-black/20" />
                          <span aria-hidden="true" className="absolute inset-y-0 right-[28%] w-1.5 bg-black/20" />
                          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-white/25 to-transparent" />
                          <span className="relative max-w-full truncate text-[11px] font-extrabold leading-tight sm:text-xs">{label}</span>
                          {s.is_simulated && <span className="relative text-[9px] font-semibold uppercase tracking-wider opacity-80">sample</span>}
                        </span>
                        <span aria-hidden="true" className="flex h-2 items-end justify-between rounded-b-[3px] bg-[#a47c44] px-1 shadow-[0_2px_0_rgb(0_0_0/0.35)]">
                          <i className="mb-px h-1 w-3 rounded-sm bg-black/30" /><i className="mb-px h-1 w-3 rounded-sm bg-black/30" /><i className="mb-px h-1 w-3 rounded-sm bg-black/30" />
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div aria-hidden="true" className="relative hidden w-[4.5rem] shrink-0 grid-cols-2 gap-px self-stretch overflow-hidden rounded-r-md bg-[#8d8771] p-1 sm:grid">
              {[0, 1].map((d) => (
                <div key={d} className="relative rounded-sm bg-[#bdb7a4]">
                  <span className="absolute inset-y-1 left-1/2 w-0.5 -translate-x-1/2 bg-[#7d775f]" />
                  <span className="absolute inset-y-1 left-[30%] w-px bg-[#7d775f]/70" />
                  <span className="absolute inset-y-1 right-[30%] w-px bg-[#7d775f]/70" />
                  <span className={`absolute top-1/2 h-5 w-1.5 -translate-y-1/2 rounded bg-[#4f4a3a] ${d === 0 ? "right-0.5" : "left-0.5"}`} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-xs text-ink-soft">20ft container, 10 pallet slots · schematic, not to scale. Hover a pallet to see whose it is.</figcaption>
    </figure>
  );
}

// Other SMEs are shown as "Exporter A, B, C…": one SME never sees another's name, even in the agent's own text.
function makeAliases(members: PoolView["members"]) {
  const alias: Record<string, string> = {};
  members.filter((m) => !m.is_user).forEach((m, i) => (alias[m.sme_id] = `Exporter ${String.fromCharCode(65 + (i % 26))}${i >= 26 ? Math.floor(i / 26) + 1 : ""}`));
  const pairs = members.filter((m) => !m.is_user && m.name.trim())
    .sort((a, b) => b.name.length - a.name.length)
    .map((m) => [new RegExp(m.name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), alias[m.sme_id]] as const);
  const anonymise = (text: string) => pairs.reduce((t, [re, a]) => t.replace(re, a), text);
  return { alias, clean: (text: string) => tidy(anonymise(text)) };
}

// The agent writes money as "$600.0 USD" and fill as "0.9 utilisation"; show them the way the rest of the page does.
function tidy(text: string) {
  return text
    .replace(/(?:USD\s*)?\$\s?(\d[\d,]*(?:\.\d+)?)(?:\s*USD)?/g, (_, n: string) => {
      const v = Number(n.replace(/,/g, ""));
      return `USD ${Number.isInteger(v) ? v.toLocaleString() : v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    })
    .replace(/(\d(?:\.\d+)?)\s+utili[sz]ation/gi, (_, n: string) => `${Math.round(Number(n) * 100)}% full`);
}

const money = (n: number | null | undefined) =>
  n == null ? "–" : `USD ${n.toLocaleString(undefined, { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;

// What one SME sees: their own sailing, dates, deadline and money. Other exporters appear only as counts.
function YourShipment({ pool, rec, clean }: { pool: PoolView; rec: Recommendation; clean: (t: string) => string }) {
  const me = pool.members.find((m) => m.is_user);
  if (!me) return null;
  const mine = rec.assignments.find((a) => a.sme_id === me.sme_id);
  const sailing = pool.options.find((o) => o.sailing_id === mine?.sailing_id);
  const cost = sailing?.cost_per_sme.find((c) => c.sme_id === me.sme_id);
  const others = rec.assignments.filter((a) => a.sme_id !== me.sme_id);
  const sharing = sailing ? others.filter((a) => a.sailing_id === sailing.sailing_id).length : 0;
  const waiting = others.filter((a) => !a.sailing_id).length;
  const sailingsUsed = new Set(rec.assignments.map((a) => a.sailing_id).filter(Boolean)).size;
  const plannedPallets = sailing
    ? rec.assignments.filter((a) => a.sailing_id === sailing.sailing_id)
        .reduce((s, a) => s + (pool.members.find((m) => m.sme_id === a.sme_id)?.pallets ?? 0), 0)
    : 0;

  if (!sailing || !mine) {
    return (
      <div className="rounded-lg border-2 border-kraft/60 bg-kraft-soft/60 p-5">
        <p className="field-label">Your shipment</p>
        <p className="display mt-1 text-2xl font-extrabold text-leaf-900">Not on this round</p>
        {mine?.note && <p className="mt-2 text-base text-ink">{clean(mine.note)}</p>}
        <p className="mt-2 text-sm text-ink-soft">Fix the issue above and update your pallets to be considered for the next sailing.</p>
      </div>
    );
  }

  const deadline = me.importer_deadline;
  const onTime = deadline ? sailing.eta <= deadline : null;
  const alone = cost?.alone_lcl_usd ?? null;
  const pooled = cost?.pooled_usd ?? null;
  const saving = alone && pooled != null && alone > pooled ? Math.round(((alone - pooled) / alone) * 100) : null;

  return (
    <div className="grid gap-5 rounded-lg border-2 border-leaf-700/40 bg-white/60 p-5 md:grid-cols-[1.2fr_1fr]">
      <div>
        <p className="field-label">Your shipment</p>
        <p className="display mt-1 text-3xl font-extrabold tracking-[-0.02em] text-leaf-900">Sailing {sailing.sailing_id}</p>
        <p className="mt-1 text-base text-ink">Leaves {fmtDate(sailing.etd)} · arrives {fmtDate(sailing.eta)}</p>
        {onTime !== null && (
          <p className={`mt-2 text-sm font-semibold ${onTime ? "text-leaf-700" : "text-sambal"}`}>
            {onTime ? "✓ Arrives before" : "✗ Arrives after"} your importer deadline ({fmtDate(deadline)})
          </p>
        )}
        <div className="mt-4">
          <div className="h-3 overflow-hidden rounded-full bg-kraft/25">
            <div className="h-3 rounded-full bg-leaf-600" style={{ width: `${Math.min(100, (plannedPallets / sailing.capacity_pallets) * 100)}%` }} />
          </div>
          <p className="mt-1.5 text-sm text-ink-soft">
            {plannedPallets}/{sailing.capacity_pallets} pallets · you + {sharing} other {sharing === 1 ? "exporter" : "exporters"}
          </p>
        </div>
      </div>
      <div className="rounded-md bg-leaf-900/5 p-4">
        <p className="field-label">Your cost</p>
        <p className="display mt-1 text-3xl font-extrabold text-leaf-900">{money(pooled)}</p>
        <p className="text-sm text-ink-soft">shared container, {me.pallets} {me.pallets === 1 ? "pallet" : "pallets"}</p>
        {alone != null && <p className="mt-2 text-sm text-ink">vs {money(alone)} shipping alone (LCL)</p>}
        {saving != null && <p className="mt-1 text-base font-bold text-leaf-700">You save {saving}%</p>}
      </div>
      <p className="text-sm text-ink-soft md:col-span-2">
        Plan uses {sailingsUsed} {sailingsUsed === 1 ? "sailing" : "sailings"}
        {waiting > 0 ? ` · ${waiting} other ${waiting === 1 ? "exporter waits" : "exporters wait"} for a later sailing` : ""}.
      </p>
    </div>
  );
}

export default function View() {
  const { caseId } = useParams<{ caseId: string }>()!;
  const [caseView, setCaseView] = useState<CaseView | null>(null);
  const [pallets, setPallets] = useState(3);
  const [pickupState, setPickupState] = useState("Kedah");
  const [pickupAddress, setPickupAddress] = useState("");
  const [readyDate, setReadyDate] = useState(isoPlus(2));
  const [storage, setStorage] = useState("ambient");
  const [weight, setWeight] = useState("");
  const [pool, setPool] = useState<PoolView | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);

  useEffect(() => {
    api<CaseView>(`/api/export-cases/${caseId}`).then((c) => {
      setCaseView(c);
      const sc = c.product.storage_class;
      if (sc === "chilled" || sc === "frozen") setStorage(sc);
    }).catch((e) => setError(e.message));
  }, [caseId]);

  const colors = useMemo(() => {
    const m: Record<string, string> = {};
    (pool?.members || []).filter((x) => !x.is_user).forEach((x, i) => (m[x.sme_id] = PALETTE[i % PALETTE.length]));
    return m;
  }, [pool]);

  async function join() {
    setBusy("Placing your pallets in the shared container…");
    setError(null);
    setNotice(null);
    try {
      const r = await api<PoolView>("/api/pool/join", {
        body: { case_id: caseId, pallets, pickup_state: pickupState, pickup_address: pickupAddress, ready_date: readyDate, storage,
          gross_weight_kg: weight ? Number(weight) : null },
      });
      if (r.status !== "joined") {
        setNotice(r.message ?? "No pool available.");
        setPool(null);
      } else {
        setPool(r);
        setSelected(r.options[0]?.sailing_id ?? null);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function schedule() {
    if (!pool) return;
    setBusy("Scheduling agent is weighing ready dates, certificate expiry, shelf life, importer deadlines and cost… (up to 30 s)");
    setError(null);
    try {
      const r = await api<PoolView>(`/api/pool/${pool.pool.id}/schedule`, { method: "POST", ai: true });
      setPool(r);
      setSelected(r.recommendation?.recommended_sailing_id ?? selected);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const rec = pool?.recommendation;
  const option = pool?.options.find((o) => o.sailing_id === selected) ?? pool?.options[0];
  const port = caseView?.case.destination === "SG" ? "Singapore" : "Jakarta (Tanjung Priok)";
  const memberInfo = (id: string) => pool?.members.find((m) => m.sme_id === id);
  const { alias, clean } = useMemo(() => makeAliases(pool?.members || []), [pool]);

  return (
    <div className="space-y-8">
      <Steps current={4} />
      <PageTitle title={<>Share a container to {port}</>}>
        Your pallets go into a 20ft container with other verified halal exporters. Halal was checked at registration, so it isn&apos;t re-checked here.
      </PageTitle>

      <Docket title="Your shipment" aside="Step 4 of 4">
        <RequiredNote />
        <div className="mt-5 grid gap-x-6 gap-y-6 sm:grid-cols-3">
          <label><span className="field-label">Pallets<Req /></span>
            <select className="field" value={pallets} onChange={(e) => setPallets(Number(e.target.value))}>
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n}>{n}</option>)}
            </select></label>
          <label><span className="field-label">Pickup state<Req /></span>
            <select className="field" value={pickupState} onChange={(e) => setPickupState(e.target.value)}>
              {MY_STATES.map((s) => <option key={s}>{s}</option>)}
            </select></label>
          <label><span className="field-label">Ready date<Req /></span>
            <input type="date" required className="field" value={readyDate} onChange={(e) => setReadyDate(e.target.value)} /></label>
          <label className="sm:col-span-2"><span className="field-label">Pickup address</span>
            <input className="field" value={pickupAddress} onChange={(e) => setPickupAddress(e.target.value)} /></label>
          <label><span className="field-label">Storage<Req /></span>
            <select className="field" value={storage} onChange={(e) => setStorage(e.target.value)}>
              <option>ambient</option><option>chilled</option><option>frozen</option>
            </select></label>
          <label><span className="field-label">Gross weight kg (optional)</span>
            <input type="number" className="field" value={weight} onChange={(e) => setWeight(e.target.value)} /></label>
          <label className="sm:col-span-2"><span className="field-label">Destination port</span>
            <input disabled className="field" value={`Port Klang to ${port}`} /></label>
        </div>
        <div className="mt-7"><Button onClick={join} disabled={!!busy}>{pool ? "Update my pallets" : "Join the pool"}</Button></div>
      </Docket>

      {busy && <Loading text={busy} />}
      <ErrorBox error={error} />
      {notice && <div className="rounded-lg border-2 border-kraft/60 bg-kraft-soft/60 p-4 text-sm">{notice}</div>}

      {pool && option && (
        <>
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="display flex flex-wrap items-center gap-3 text-2xl font-extrabold tracking-[-0.02em] text-leaf-900">Pick a sailing <Tag kind="SIMULATED" /></h2>
              <Button onClick={schedule} disabled={!!busy}>{rec ? "Re-run scheduling agent" : "Find best sailing"}</Button>
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {pool.options.map((o) => {
                const isRec = rec?.recommended_sailing_id === o.sailing_id;
                const on = selected === o.sailing_id;
                return (
                  <button key={o.sailing_id} type="button" onClick={() => setSelected(o.sailing_id)} aria-pressed={on}
                    className={`rounded-lg border-2 bg-white/50 p-4 text-left transition hover:-translate-y-0.5 hover:bg-white/80 ${on ? "border-leaf-700 ring-4 ring-pandan/70" : "border-kraft/40"}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="display text-xl font-extrabold tracking-[-0.01em] text-leaf-900">{o.sailing_id}</span>
                      {isRec && <span className="rounded-full bg-leaf-800 px-2.5 py-0.5 text-xs font-bold text-white">Recommended</span>}
                    </div>
                    <p className="mt-1 text-sm text-ink-soft">Cutoff {fmtDate(o.cutoff_date)} · ETD {fmtDate(o.etd)} · ETA {fmtDate(o.eta)}</p>
                    <div className="mt-3 h-3 overflow-hidden rounded-full bg-kraft/25">
                      <div className="h-3 rounded-full bg-leaf-600" style={{ width: `${o.utilisation * 100}%` }} />
                    </div>
                    <p className="mt-2 text-base font-bold text-ink">{o.pallets_loaded}/{o.capacity_pallets} pallets · {usd(o.cost_per_pallet_usd)}/pallet</p>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 border-t-2 border-dashed border-kraft/50 pt-5">
              {rec ? (
                <div className="space-y-5">
                  <YourShipment pool={pool} rec={rec} clean={clean} />
                  <details className="group rounded-lg border-2 border-kraft/30 bg-white/40 p-4">
                    <summary className="cursor-pointer text-sm font-bold text-leaf-900">How the scheduling agent decided</summary>
                    <div className="mt-4 grid gap-x-10 gap-y-5 md:grid-cols-2">
                      <div>
                        <h3 className="field-label">Reasoning</h3>
                        <p className="mt-2 text-sm leading-relaxed text-ink">{clean(rec.rationale)}</p>
                        {rec.adjusted_by_rules && (
                          <p className="mt-3 rounded-md bg-[#f7d678]/50 p-3 text-sm text-[#4d3508]">
                            Adjusted by rules: the agent&apos;s plan broke a constraint, so code replaced it with the best feasible option. {rec.rule_problems.join("; ")}. The explanation above was written for its own pick ({rec.agent_recommended_sailing_id}).
                          </p>
                        )}
                      </div>
                      <div>
                        <h3 className="field-label">Trade-offs</h3>
                        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink">{rec.tradeoffs.map((t) => <li key={t}>{clean(t)}</li>)}</ul>
                        <h3 className="field-label mt-5">Full plan</h3>
                        <ul className="mt-2 text-sm">
                          {rec.assignments.map((a) => (
                            <li key={a.sme_id} className="border-b border-kraft/40 py-1.5">
                              <span className="font-semibold text-ink">{pool.members.find((m) => m.sme_id === a.sme_id)?.is_user ? `You (${a.sme})` : alias[a.sme_id] ?? "Another exporter"}</span>
                              <span className="text-ink-soft"> · {a.sailing_id ?? "next round"}</span>
                              {a.note && <span className="block text-xs text-ink-mute">{clean(a.note)}</span>}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </details>
                </div>
              ) : (
                <p className="text-base text-ink-soft">Press <b>Find best sailing</b> and the scheduling agent compares the sailings and explains the trade-off here.</p>
              )}
            </div>
          </Card>

          <Card>
            <h2 className="display text-2xl font-extrabold tracking-[-0.02em] text-leaf-900">Container arrangement · {option.sailing_id}</h2>
            <div className="mt-5 grid items-start gap-8 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <Container option={option} colors={colors} alias={alias} port={port} hover={hover} setHover={setHover} />
              </div>
              <div className="lg:col-span-4">
                <h3 className="field-label">Who is in this container</h3>
                <ul className="mt-3 space-y-2">
                  {option.loaded.map((l) => {
                    const m = memberInfo(l.sme_id);
                    const on = hover === l.sme_id;
                    return (
                      <li key={l.sme_id} tabIndex={0}
                        onMouseEnter={() => setHover(l.sme_id)} onMouseLeave={() => setHover(null)}
                        onFocus={() => setHover(l.sme_id)} onBlur={() => setHover(null)}
                        className={`flex items-start gap-3 rounded-lg border-2 p-3 outline-none transition focus-visible:ring-4 focus-visible:ring-pandan ${on ? "border-leaf-700 bg-white/80" : "border-kraft/30 bg-white/40"}`}>
                        <span aria-hidden="true" className={`mt-1 h-4 w-4 shrink-0 rounded ${l.is_user ? "bg-sambal" : colors[l.sme_id]}`} />
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-ink">{l.is_user ? `You (${l.sme})` : alias[l.sme_id] ?? "Another exporter"}</p>
                          <p className="text-sm text-ink-soft">
                            {l.pallets} {l.pallets === 1 ? "pallet" : "pallets"}{m?.product ? ` · ${m.product}` : ""}
                          </p>
                          {m && <p className="text-xs text-ink-mute">Ready {fmtDate(m.ready_date)}</p>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-3 text-sm font-semibold text-ink-soft">
                  {option.pallets_loaded} of {option.capacity_pallets} slots filled · {option.capacity_pallets - option.pallets_loaded} free
                </p>
              </div>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
