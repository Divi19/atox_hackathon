"use client";

import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api, MY_STATES, type CaseView, type PoolView, type SailingOption } from "@/lib/api";
import { Cross } from "@/components/icons";
import { Button, Card, ErrorBox, fmtDate, Loading, myr, Steps, Tag, usd } from "@/components/ui";

const PALETTE = ["bg-[#2f7f9c]", "bg-kraft", "bg-[#7a5ab0]", "bg-[#c0577a]", "bg-[#6f8f1f]", "bg-[#0f7f86]", "bg-[#a14fa0]", "bg-[#d4772a]"];

function isoPlus(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function Container({ option, colors }: { option: SailingOption; colors: Record<string, string> }) {
  return (
    <div>
      <div className="relative block w-full max-w-[34rem] rounded-md bg-[#d9d4c5] p-3 pr-5 shadow-[0_18px_30px_-16px_rgb(12_51_36/0.55)]">
      <div className="corrugated pointer-events-none absolute inset-0 rounded-md" />
      <div className="relative grid w-full grid-cols-5 gap-1.5 rounded bg-leaf-950 p-2">
        {option.layout.map((s) => (
          <div key={s.slot} title={s.sme ?? "empty"}
            className={`flex aspect-[4/3] min-w-0 flex-col items-center justify-center overflow-hidden rounded text-center text-[10px] leading-tight ${
              s.sme_id ? `${s.is_user ? "bg-sambal ring-2 ring-white/80" : colors[s.sme_id]} text-white` : "border-2 border-dashed border-leaf-600/70 text-leaf-400"}`}>
            {s.sme_id ? <><span className="font-semibold">{s.is_user ? "YOU" : s.sme?.split(" ")[0]}</span>{s.is_simulated && <span className="opacity-80">simulated</span>}</> : "empty"}
          </div>
        ))}
      </div>
      </div>
      <p className="mt-1 text-xs text-ink-mute">20ft container, 10 pallet slots · schematic, not to scale</p>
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
  const [sent, setSent] = useState<Record<string, string>>({});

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

  async function send(sme_id: string, subject: string, body: string) {
    if (!pool) return;
    try {
      const r = await api<{ sent_to: string }>(`/api/pool/${pool.pool.id}/messages/send`, { body: { sme_id, subject, body } });
      setSent({ ...sent, [sme_id]: `Sent to demo inbox (${r.sent_to})` });
    } catch (e) {
      setSent({ ...sent, [sme_id]: `Failed: ${(e as Error).message}` });
    }
  }

  const rec = pool?.recommendation;
  const option = pool?.options.find((o) => o.sailing_id === selected) ?? pool?.options[0];
  const userRow = option?.cost_per_sme.find((c) => pool?.members.find((m) => m.sme_id === c.sme_id)?.is_user);
  const port = caseView?.case.destination === "SG" ? "Singapore" : "Jakarta (Tanjung Priok)";

  return (
    <div className="space-y-6">
      <Steps current={4} />
      <div>
        <h1 className="mb-1 text-3xl font-bold leading-[1.1] tracking-[-0.02em] text-leaf-900 sm:text-4xl">Logistics AI · share a container to {port}</h1>
        <p className="text-sm text-ink-soft">Your pallets go into a 20ft container with other verified halal exporters. Halal was checked at registration, so it isn&apos;t re-checked here.</p>
      </div>

      <Card>
        <h2 className="mb-3 text-xl font-bold tracking-[-0.01em] text-leaf-900">Your shipment</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <label><span className="field-label">Pallets</span>
            <select className="field" value={pallets} onChange={(e) => setPallets(Number(e.target.value))}>
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n}>{n}</option>)}
            </select></label>
          <label><span className="field-label">Pickup state</span>
            <select className="field" value={pickupState} onChange={(e) => setPickupState(e.target.value)}>
              {MY_STATES.map((s) => <option key={s}>{s}</option>)}
            </select></label>
          <label><span className="field-label">Ready date</span>
            <input type="date" className="field" value={readyDate} onChange={(e) => setReadyDate(e.target.value)} /></label>
          <label className="sm:col-span-2"><span className="field-label">Pickup address</span>
            <input className="field" value={pickupAddress} onChange={(e) => setPickupAddress(e.target.value)} /></label>
          <label><span className="field-label">Storage</span>
            <select className="field" value={storage} onChange={(e) => setStorage(e.target.value)}>
              <option>ambient</option><option>chilled</option><option>frozen</option>
            </select></label>
          <label><span className="field-label">Gross weight kg (optional)</span>
            <input type="number" className="field" value={weight} onChange={(e) => setWeight(e.target.value)} /></label>
          <label className="sm:col-span-2"><span className="field-label">Destination port</span>
            <input disabled className="field" value={`Port Klang to ${port}`} /></label>
        </div>
        <div className="mt-4"><Button onClick={join} disabled={!!busy}>{pool ? "Update my pallets" : "Join the pool"}</Button></div>
      </Card>

      {busy && <Loading text={busy} />}
      <ErrorBox error={error} />
      {notice && <div className="rounded-xl border border-line-strong bg-sheet p-4 text-sm">{notice}</div>}

      {pool && option && (
        <>
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold tracking-[-0.01em] text-leaf-900">Sailings <Tag kind="SIMULATED" /></h2>
              <Button onClick={schedule} disabled={!!busy}>{rec ? "Re-run scheduling agent" : "Find best sailing"}</Button>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {pool.options.map((o) => {
                const isRec = rec?.recommended_sailing_id === o.sailing_id;
                return (
                  <button key={o.sailing_id} onClick={() => setSelected(o.sailing_id)}
                    className={`rounded-lg border p-3 text-left ${selected === o.sailing_id ? "border-leaf-700 ring-2 ring-pandan" : "border-line"}`}>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{o.sailing_id}</span>
                      {isRec && <span className="rounded-full bg-leaf-800 px-2 py-0.5 text-xs text-white">Recommended</span>}
                    </div>
                    <p className="text-xs text-ink-soft">Cutoff {fmtDate(o.cutoff_date)} · ETD {fmtDate(o.etd)} · ETA {fmtDate(o.eta)}</p>
                    <div className="mt-2 h-3 rounded-full bg-paper-2">
                      <div className="h-3 rounded-full bg-leaf-600" style={{ width: `${o.utilisation * 100}%` }} />
                    </div>
                    <p className="mt-1 text-sm font-medium">{o.pallets_loaded}/{o.capacity_pallets} pallets · {usd(o.cost_per_pallet_usd)}/pallet</p>
                    {o.excluded.length > 0 && (
                      <ul className="mt-1 text-xs text-ink-mute">
                        {o.excluded.map((e) => <li key={e.sme_id} className="flex items-start gap-1"><Cross className="mt-0.5 shrink-0 text-sm text-sambal-deep" /> {e.sme}: {e.reason_text}</li>)}
                      </ul>
                    )}
                  </button>
                );
              })}
            </div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="mb-3 text-xl font-bold tracking-[-0.01em] text-leaf-900">Container arrangement · {option.sailing_id}</h2>
              <Container option={option} colors={colors} />
              <ul className="mt-3 flex flex-wrap gap-3 text-xs">
                {option.loaded.map((l) => (
                  <li key={l.sme_id} className="flex items-center gap-1.5">
                    <span className={`h-3 w-3 rounded ${l.is_user ? "bg-sambal" : colors[l.sme_id]}`} />
                    {l.is_user ? `You (${l.sme})` : l.sme} · {l.pallets}
                  </li>
                ))}
              </ul>
            </Card>
            {rec ? (
              <Card>
                <h2 className="text-xl font-bold tracking-[-0.01em] text-leaf-900">Scheduling agent: {rec.recommended_sailing_id}</h2>
                {rec.adjusted_by_rules && (
                  <p className="mt-1 rounded bg-[#fbf3e2] p-2 text-xs text-[#5e410c]">Adjusted by rules: the agent&apos;s plan broke a constraint, so code replaced it with the best feasible option. {rec.rule_problems.join("; ")}. The agent&apos;s explanation below was written for its own pick ({rec.agent_recommended_sailing_id}).</p>
                )}
                <p className="mt-2 text-sm text-ink-soft">{rec.rationale}</p>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">{rec.tradeoffs.map((t) => <li key={t}>{t}</li>)}</ul>
                <h3 className="mt-4 text-sm font-semibold">Plan per SME</h3>
                <ul className="mt-1 text-sm">
                  {rec.assignments.map((a) => (
                    <li key={a.sme_id} className="flex justify-between border-b border-line py-1">
                      <span>{a.sme}</span><span className="text-ink-soft">{a.sailing_id ?? "not this round"} {a.note && <span className="text-xs text-ink-mute">· {a.note}</span>}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : (
              <Card><p className="text-sm text-ink-soft">Press <b>Find best sailing</b> to let the scheduling agent compare S1–S3 and explain the trade-off.</p></Card>
            )}
          </div>

          <Card>
            <h2 className="text-xl font-bold tracking-[-0.01em] text-leaf-900">Cost on {option.sailing_id}: alone vs pooled <Tag kind="INDICATIVE" /></h2>
            {userRow && (
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {[["Own 20ft container", userRow.alone_own_20ft_usd, userRow.alone_own_20ft_myr], ["Shared container (LCL) estimate", userRow.alone_lcl_usd, userRow.alone_lcl_myr], ["HalalShip pool", userRow.pooled_usd, userRow.pooled_myr]].map(([l, u, m]) => (
                  <div key={l as string} className="rounded-lg bg-paper-2/70 p-3">
                    <p className="text-xs text-ink-mute">{l as string}</p>
                    <p className="text-xl font-semibold">{usd(u as number)}</p>
                    <p className="text-xs text-ink-mute">{myr(m as number | undefined)}</p>
                  </div>
                ))}
              </div>
            )}
            <table className="mt-4 w-full text-sm">
              <thead><tr className="text-left text-xs text-ink-mute"><th>SME</th><th>Pallets</th><th>Own 20ft</th><th>LCL estimate</th><th>Pooled</th></tr></thead>
              <tbody>
                {option.cost_per_sme.map((c) => (
                  <tr key={c.sme_id} className="border-t border-line">
                    <td className="py-1">{c.name}</td><td>{c.pallets}</td><td>{usd(c.alone_own_20ft_usd)}</td><td>{usd(c.alone_lcl_usd)}</td><td className="font-medium">{usd(c.pooled_usd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-ink-mute">{pool.cost_note}{pool.usd_myr ? ` MYR at ${pool.usd_myr} (indicative).` : ""}</p>
          </Card>

          {rec && rec.messages.length > 0 && (
            <Card>
              <h2 className="text-xl font-bold tracking-[-0.01em] text-leaf-900">Messages to affected SMEs (Bahasa Melayu)</h2>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                {rec.messages.map((m) => (
                  <div key={m.sme_id} className="rounded-lg border border-line p-3">
                    <p className="text-xs text-ink-mute">To: {m.sme} <Tag kind="SIMULATED" /></p>
                    <p className="font-medium">{m.subject}</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-ink-soft">{m.body}</p>
                    <div className="mt-2 flex items-center gap-3">
                      <Button variant="secondary" onClick={() => send(m.sme_id, m.subject, m.body)} disabled={!!sent[m.sme_id]?.startsWith("Sent")}>Send</Button>
                      <span className="text-xs text-ink-mute">{sent[m.sme_id] ?? "Goes to the demo inbox"}</span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
