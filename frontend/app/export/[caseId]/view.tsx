"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, imageUrl, type CaseView, type LabelGapElement, type Task } from "@/lib/api";
import { ArrowRight, Check, Cross, Warn } from "@/components/icons";
import { Docket } from "@/components/shell";
import { Button, Card, ErrorBox, GuidanceBanner, LinkButton, Loading, PageTitle, StatusChip, Steps, Tag, WhoBadge } from "@/components/ui";

const pretty = (s: string) => s.replace(/_/g, " ").replace(/\b\w/, (c) => c.toUpperCase());

function TaskRow({ t, onToggle }: { t: Task; onToggle: (t: Task) => void }) {
  const done = t.status === "done";
  return (
    <li className={`border-b-2 border-dashed border-kraft/40 py-5 last:border-0 ${t.applies ? "" : "opacity-60"}`}>
      <div className="flex items-start gap-4">
        <label className="mt-0.5 shrink-0 cursor-pointer" title={t.applies ? "Tick when done" : "Does not apply"}>
          <input type="checkbox" className="peer sr-only" checked={done} disabled={!t.applies} onChange={() => onToggle(t)}
            aria-label={`Mark as done: ${t.requirement}`} />
          <span className="flex h-8 w-8 items-center justify-center rounded-md border-2 border-leaf-800 bg-white/60 text-xl text-pandan transition peer-checked:bg-leaf-800 peer-disabled:cursor-not-allowed peer-disabled:border-dashed peer-disabled:border-ink-mute peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-leaf-700 [&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100">
            <Check />
          </span>
        </label>
        <div className="min-w-0 flex-1">
          <p className={`display text-lg font-extrabold leading-snug tracking-[-0.01em] sm:text-xl ${done ? "text-ink-soft line-through decoration-2 decoration-leaf-600/60" : "text-leaf-900"}`}>
            {t.requirement}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {t.applies ? <WhoBadge who={t.who_acts} /> : <span className="text-sm font-semibold text-ink-soft">Does not apply to this product</span>}
            {t.status === "needs_review" && <StatusChip status="needs_review" />}
            {t.card_status === "UNVERIFIED" && <Tag kind="UNVERIFIED" />}
          </div>
          {t.action && t.applies && (
            <p className="mt-3 text-base leading-relaxed text-ink"><span className="font-extrabold text-leaf-800">Next step: </span>{t.action}</p>
          )}
          <details className="group mt-3 text-sm">
            <summary className="inline-flex cursor-pointer select-none items-center gap-1.5 rounded font-bold text-leaf-700 hover:text-leaf-900 focus-visible:outline-2">
              Why, documents and source
            </summary>
            <div className="mt-2 space-y-2 border-l-2 border-dashed border-kraft/60 pl-4 text-ink-soft">
              {t.why && <p><span className="font-bold text-ink">Why: </span>{t.why}</p>}
              {t.documents_needed && t.documents_needed.length > 0 && t.applies && (
                <p><span className="font-bold text-ink">Documents: </span>{t.documents_needed.join(" · ")}</p>
              )}
              <p>
                <span className="font-bold text-ink">Source: </span>
                {t.source_url ? <a href={t.source_url} target="_blank" rel="noreferrer" className="text-leaf-700 underline">{t.source_clause || t.authority || "link"}</a>
                  : <span>{t.source_clause || "none on record"}</span>}
                {t.authority && <> · Confirm with {t.authority}</>}
                {t.last_reviewed && <> · reviewed {t.last_reviewed}</>}
                <span className="ml-2 font-mono text-xs text-ink-mute">{t.rule_id}</span>
              </p>
            </div>
          </details>
        </div>
      </div>
    </li>
  );
}

function LabelGapPanel({ view, onRun, busy }: { view: CaseView; onRun: () => void; busy: boolean }) {
  const els = view.label_gap?.elements || [];
  const missing = els.filter((e) => e.present !== "yes");
  const present = els.filter((e) => e.present === "yes");
  const [hover, setHover] = useState<string | null>(null);
  return (
    <Card>
      <div className="flex items-center justify-between">
        <h2 className="display text-2xl font-extrabold tracking-[-0.02em] text-leaf-900">Does your label pass in {view.destination_name}?</h2>
        {view.product.has_label_image && !busy && (
          <Button variant="secondary" onClick={onRun}>{els.length ? "Re-check label" : "Check my label"}</Button>
        )}
      </div>
      <p className="mt-1 text-sm text-ink-soft">We highlight what is printed and what is missing. No new label is generated.</p>
      {!view.product.has_label_image && <p className="mt-3 text-sm text-ink-soft">No label photo on file for this product.</p>}
      {busy && <div className="mt-3"><Loading text="Reading your label against the destination's label rules… (up to 30 s)" /></div>}
      {view.product.has_label_image && (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="relative self-start overflow-hidden rounded-lg border-2 border-kraft/50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl(view.product.id, "label")} alt="Product label" className="block w-full" />
            {present.filter((e) => e.box_2d).map((e: LabelGapElement) => {
              const [y0, x0, y1, x1] = e.box_2d!;
              return (
                <div key={e.rule_id + e.label_element} title={pretty(e.label_element)}
                  className={`absolute border-2 ${hover === e.label_element ? "border-sambal bg-sambal/20" : "border-leaf-400 bg-pandan/20"}`}
                  style={{ top: `${y0 / 10}%`, left: `${x0 / 10}%`, height: `${(y1 - y0) / 10}%`, width: `${(x1 - x0) / 10}%` }} />
              );
            })}
          </div>
          <div>
            {els.length === 0 && !busy && <p className="text-sm text-ink-soft">Run the check to see which required elements are on your label.</p>}
            {missing.length > 0 && <h3 className="field-label mb-2">Missing or unclear ({missing.length})</h3>}
            <ul className="space-y-2">
              {missing.map((e) => (
                <li key={e.rule_id + e.label_element} className={`flex items-start gap-2.5 rounded-lg border p-3 text-sm ${e.present === "no" ? "border-sambal/40 bg-sambal-soft" : "border-kraft/60 bg-[#fbf3e2]"}`}>
                  {e.present === "no" ? <Cross className="mt-0.5 shrink-0 text-base text-sambal-deep" /> : <Warn className="mt-0.5 shrink-0 text-base text-[#6b4a12]" />}
                  <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{pretty(e.label_element)}</span>
                    <span className="text-xs">{e.present === "no" ? "missing" : "unclear"}</span>
                    <WhoBadge who={e.who_fixes} />
                  </div>
                  <p className="text-xs text-ink-soft">{e.note} <span className="font-mono text-ink-mute">{e.rule_id}</span></p>
                  </div>
                </li>
              ))}
            </ul>
            {present.length > 0 && <h3 className="field-label mb-2 mt-4">Present ({present.length})</h3>}
            <ul className="space-y-1">
              {present.map((e) => (
                <li key={e.rule_id + e.label_element} onMouseEnter={() => setHover(e.label_element)} onMouseLeave={() => setHover(null)}
                  className="flex items-start gap-2.5 rounded-lg border border-leaf-400/50 bg-pandan-soft/40 p-3 text-sm">
                  <Check className="mt-0.5 shrink-0 text-base text-leaf-700" />
                  <span><span className="font-medium">{pretty(e.label_element)}</span>
                  {e.evidence_text && <span className="text-xs text-ink-soft"> · “{e.evidence_text}”</span>}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </Card>
  );
}

export default function View() {
  const { caseId } = useParams<{ caseId: string }>()!;
  const [view, setView] = useState<CaseView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gapBusy, setGapBusy] = useState(false);
  const [mine, setMine] = useState(false);

  useEffect(() => {
    api<CaseView>(`/api/export-cases/${caseId}`).then(setView).catch((e) => setError(e.message));
  }, [caseId]);

  async function toggle(t: Task) {
    try {
      setView(await api<CaseView>(`/api/tasks/${t.id}`, { method: "PATCH", body: { user_marked_done: t.status !== "done" } }));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function runGap() {
    setGapBusy(true);
    setError(null);
    try {
      setView(await api<CaseView>(`/api/export-cases/${caseId}/label-gap`, { method: "POST", ai: true }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGapBusy(false);
    }
  }

  if (!view) return error ? <ErrorBox error={error} /> : <Loading text="Loading export case…" />;
  const visible = (g: CaseView["groups"][number]) => (mine ? g.tasks.filter((t) => t.applies && (t.who_acts === "exporter" || t.who_acts === "both")) : g.tasks);
  const pct = view.progress.total ? Math.round((view.progress.done / view.progress.total) * 100) : 0;
  return (
    <div className="space-y-8">
      <Steps current={3} />
      <PageTitle title={<>Your export checklist: {view.product.name} to {view.destination_name}</>}>
        {view.case.buyer_name ? `Buyer: ${view.case.buyer_name}. ` : ""}{view.case.summary ?? "Tick each task when it is done. Every task says who does it and where the rule comes from."}
      </PageTitle>
      <GuidanceBanner text={view.disclaimer} />
      <div className="paper flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-lg border border-kraft/40 p-5">
        <div className="min-w-[14rem] flex-1">
          <p className="display text-3xl font-extrabold tracking-[-0.03em] text-leaf-900"><span className="tnum">{view.progress.done}</span> <span className="text-ink-soft">of {view.progress.total} done</span></p>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-kraft/25" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Checklist progress">
            <div className="h-3 rounded-full bg-leaf-700 transition-[width] duration-500" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <label className="flex cursor-pointer items-center gap-3 text-base font-semibold text-leaf-900">
          <input type="checkbox" className="h-5 w-5 accent-leaf-700" checked={mine} onChange={(e) => setMine(e.target.checked)} />
          Show only what I need to do
        </label>
      </div>
      <ErrorBox error={error} />
      <div className="grid items-start gap-8 lg:grid-cols-2">
        {view.groups.map((g) => {
          const live = g.tasks.filter((t) => t.applies);
          const doneN = live.filter((t) => t.status === "done").length;
          const list = visible(g);
          return (
            <Docket key={g.side} title={g.title} aside={live.length ? `${doneN} of ${live.length} done` : undefined}>
              {g.tasks.length === 0 ? (
                <p className="mt-4 text-sm text-ink-soft">No requirement cards in the knowledge base yet for this side. Nothing is invented to fill the gap.</p>
              ) : list.length === 0 ? (
                <p className="mt-4 text-sm text-ink-soft">Nothing for you to do on this side.</p>
              ) : (
                <ul className="mt-1">{list.map((t) => <TaskRow key={t.id} t={t} onToggle={toggle} />)}</ul>
              )}
            </Docket>
          );
        })}
      </div>
      <LabelGapPanel view={view} onRun={runGap} busy={gapBusy} />
      <div className="flex justify-end">
        <LinkButton href={`/pool/${caseId}`} className="px-6 py-3.5 text-base">
          Next: ship it with Logistics AI <ArrowRight className="text-lg" />
        </LinkButton>
      </div>
    </div>
  );
}
