"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, COUNTRY, type BuyerCard, type CaseView, type Draft, type MarketView } from "@/lib/api";
import { ArrowRight, Check } from "@/components/icons";
import { Button, Card, ErrorBox, Loading, PageTitle, Steps, Tag } from "@/components/ui";

const musd = (n: number | null) => (n == null ? "–" : `USD ${(n / 1e6).toFixed(1)}m`);

export default function View() {
  const { productId } = useParams<{ productId: string }>()!;
  const router = useRouter();
  const [market, setMarket] = useState<MarketView | null>(null);
  const [country, setCountry] = useState<string | null>(null);
  const [buyers, setBuyers] = useState<{ top: BuyerCard[]; message?: string } | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [busy, setBusy] = useState<string | null>("Scoring markets from UN Comtrade data and explaining the ranking…");
  const [error, setError] = useState<string | null>(null);

  async function run<T>(label: string, fn: () => Promise<T>): Promise<T | undefined> {
    setBusy(label);
    setError(null);
    try {
      return await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  useEffect(() => {
    api<MarketView>(`/api/market/${productId}`, { ai: true, query: { markets: "ID,SG,BN,SA" } })
      .then((m) => {
        setMarket(m);
        setCountry(m.explanation?.recommended_country ?? null);
      })
      .catch((e) => setError((e as Error).message))
      .finally(() => setBusy(null));
  }, [productId]);

  async function matchBuyers() {
    if (!country) return;
    const b = await run("Matching importers already buying similar Malaysian food…", () =>
      api<{ top: BuyerCard[]; message?: string }>("/api/buyers/match", { ai: true, query: { product_id: productId, country } }));
    if (b) {
      setBuyers(b);
      setPicked(b.top.map((x) => x.buyer_id));
      setDrafts([]);
    }
  }

  async function draft() {
    const r = await run("Drafting one email per buyer…", () =>
      api<{ drafts: Draft[] }>("/api/outreach/draft", { body: { product_id: productId, buyer_ids: picked }, ai: true }));
    if (r) setDrafts(r.drafts);
  }

  async function approve(d: Draft) {
    const r = await run(`Sending to the demo inbox…`, () =>
      api<Draft>(`/api/outreach/${d.id}/approve`, { body: { subject: d.subject, body: d.body } }));
    if (r) setDrafts(drafts.map((x) => (x.id === d.id ? { ...x, ...r } : x)));
  }

  async function buyerReplied(buyerId: string) {
    const c = await run("Buyer found. Export AI is building your task list… (up to 30 s)", () =>
      api<CaseView>("/api/export-cases", { body: { product_id: productId, destination: country, buyer: { buyer_id: buyerId } }, ai: true }));
    if (c) router.push(`/export/${c.case.id}`);
  }

  return (
    <div className="space-y-8">
      <Steps current={2} />
      <PageTitle title="Find your market and your first buyer">
        We rank markets for your product, match importers already buying similar food, and draft the emails. Nothing is sent until you approve it.
      </PageTitle>
      {busy && <Loading text={busy} />}
      <ErrorBox error={error} />

      {market && (
        <Card>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="display text-2xl font-extrabold tracking-[-0.02em] text-leaf-900">Where to sell (HS {market.hs4})</h2>
            {market.is_sample && <Tag kind="SAMPLE DATA" />}
          </div>
          {market.no_trade_data ? <p className="mt-2 text-sm">{market.message}</p> : (
            <>
              {market.explanation && <p className="mt-2 text-sm text-ink-soft">{market.explanation.summary}</p>}
              <div className="mt-4 space-y-3">
                {market.rows.map((r) => {
                  const line = market.explanation?.per_country.find((p) => p.country === r.country)?.one_line;
                  const greyed = !r.recommendable;
                  return (
                    <div key={r.country} className={greyed ? "opacity-50" : ""}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">
                          {COUNTRY[r.country]}
                          {r.comparison_only && <span className="ml-2 text-xs text-ink-mute">comparison only</span>}
                          {r.not_yet_verified && <span className="ml-2 text-xs text-ink-mute">not yet verified</span>}
                          {market.explanation?.recommended_country === r.country && <span className="ml-2 rounded-full bg-leaf-800 px-2 py-0.5 text-xs text-white">Recommended</span>}
                        </span>
                        <span className="font-mono">{r.score ?? "–"}</span>
                      </div>
                      <div className="mt-1 h-2.5 rounded-full bg-kraft/25"><div className="h-2.5 rounded-full bg-leaf-600" style={{ width: `${r.score ?? 0}%` }} /></div>
                      <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-ink-mute">
                        {r.factors.map((f) => <span key={f.factor}>{f.label} ({f.weight}): {f.missing ? "data missing" : f.score}</span>)}
                        <span>· imports {musd(r.imports_world_usd)} ({r.data_year ?? "–"})</span>
                      </div>
                      {line && <p className="text-xs text-ink-soft">{line}</p>}
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 text-xs text-ink-mute">Source: UN Comtrade (cached{market.fetched ? `, fetched ${market.fetched}` : ""}). Scores computed by code; AI only explains them.</p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <span className="text-sm font-medium">Choose country:</span>
                {["ID", "SG"].map((c) => (
                  <Button key={c} variant={country === c ? "primary" : "secondary"} onClick={() => { setCountry(c); setBuyers(null); setDrafts([]); }}>{COUNTRY[c]}</Button>
                ))}
                <Button variant="secondary" onClick={matchBuyers} disabled={!country || !!busy}>Find buyers <ArrowRight className="text-base" /></Button>
              </div>
            </>
          )}
        </Card>
      )}

      {buyers && (
        <Card>
          <h2 className="display text-2xl font-extrabold tracking-[-0.02em] text-leaf-900">Buyers in {COUNTRY[country!]}</h2>
          {buyers.message && <p className="mt-2 text-sm text-ink-soft">{buyers.message}</p>}
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            {buyers.top.map((b) => (
              <label key={b.buyer_id} className={`cursor-pointer rounded-lg border-2 p-4 transition ${picked.includes(b.buyer_id) ? "border-leaf-700 bg-pandan-soft/40" : "border-kraft/40 hover:border-kraft/70"}`}>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold">{b.company}</span>
                  <input type="checkbox" checked={picked.includes(b.buyer_id)}
                    onChange={(e) => setPicked(e.target.checked ? [...picked, b.buyer_id] : picked.filter((x) => x !== b.buyer_id))} />
                </div>
                {b.is_simulated && <Tag kind="SAMPLE DATA" />}
                <p className="mt-1 text-xs text-ink-soft">{b.evidence_line}</p>
                {b.reason && <p className="mt-2 text-sm">{b.reason} {b.fit && <span className="text-xs text-leaf-700">({b.fit} fit)</span>}</p>}
                <div className="mt-2 flex flex-wrap gap-1">
                  {b.flags.map((f) => <span key={f} className="rounded bg-[#fbf3e2] px-1.5 py-0.5 text-xs text-[#5e410c]">{f}</span>)}
                  {b.contact_pending && <span className="rounded bg-kraft-soft px-1.5 py-0.5 text-xs text-ink-soft">contact pending</span>}
                </div>
              </label>
            ))}
          </div>
          {buyers.top.length > 0 && <div className="mt-4"><Button onClick={draft} disabled={!picked.length || !!busy}>Draft outreach emails</Button></div>}
        </Card>
      )}

      {drafts.length > 0 && (
        <Card>
          <h2 className="display text-2xl font-extrabold tracking-[-0.02em] text-leaf-900">Outreach drafts</h2>
          <p className="text-xs text-ink-mute">Nothing sends without Approve. In demo mode every email goes to the team&apos;s demo inbox, never to the company.</p>
          <div className="mt-3 space-y-4">
            {drafts.map((d) => (
              <div key={d.id} className="rounded-lg border border-kraft/40 bg-white/50 p-4">
                <p className="text-xs text-ink-mute">To: {d.company} · language {d.language}</p>
                <input className="field mt-1 font-semibold" value={d.subject} disabled={d.status !== "drafted"}
                  onChange={(e) => setDrafts(drafts.map((x) => (x.id === d.id ? { ...x, subject: e.target.value } : x)))} />
                <textarea className="field mt-2 h-44 leading-relaxed" value={d.body} disabled={d.status !== "drafted"}
                  onChange={(e) => setDrafts(drafts.map((x) => (x.id === d.id ? { ...x, body: e.target.value } : x)))} />
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  {d.status === "drafted" && <>
                    <Button onClick={() => approve(d)} disabled={!!busy}>Approve &amp; send</Button>
                    <Button variant="ghost" onClick={() => setDrafts(drafts.map((x) => (x.id === d.id ? { ...x, status: "skipped" } : x)))}>Skip</Button>
                  </>}
                  {d.status === "sent" && <span className="text-sm text-leaf-700"><span className="inline-flex items-center gap-1">Sent to demo inbox <Check className="text-base" /></span></span>}
                  {d.status === "skipped" && <span className="text-sm text-ink-mute">Skipped</span>}
                  {d.status === "sent" && <Button variant="secondary" onClick={() => buyerReplied(d.buyer_id)} disabled={!!busy}>Buyer replied (simulate) <ArrowRight className="text-base" /></Button>}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
