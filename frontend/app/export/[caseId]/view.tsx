"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, imageUrl, type CaseView, type LabelGapElement, type Task } from "@/lib/api";
import { ArrowRight, Check, Cross, Warn } from "@/components/icons";
import { Button, Card, ErrorBox, GuidanceBanner, LinkButton, Loading, StatusChip, Steps, Tag, WhoBadge } from "@/components/ui";

const pretty = (s: string) => s.replace(/_/g, " ").replace(/\b\w/, (c) => c.toUpperCase());

function TaskRow({ t, onToggle }: { t: Task; onToggle: (t: Task) => void }) {
  return (
    <li className={`border-b border-line py-3 last:border-0 ${t.applies ? "" : "opacity-50"}`}>
      <div className="flex items-start gap-3">
        <input type="checkbox" className="mt-1 h-4 w-4" checked={t.status === "done"} disabled={!t.applies}
          onChange={() => onToggle(t)} title="Tick when done" />
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{t.requirement}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            {t.applies ? <StatusChip status={t.status} /> : <span className="text-xs text-ink-mute">Does not apply to this product</span>}
            <WhoBadge who={t.who_acts} />
            {t.card_status === "UNVERIFIED" && <Tag kind="UNVERIFIED" />}
            <span className="font-mono text-[11px] text-ink-mute">{t.rule_id}</span>
          </div>
          {t.why && <p className="mt-1.5 text-sm text-ink-soft"><span className="font-medium text-ink-soft">Why: </span>{t.why}</p>}
          {t.action && t.applies && <p className="text-sm text-ink-soft"><span className="font-medium text-ink-soft">Next step: </span>{t.action}</p>}
          {t.documents_needed && t.documents_needed.length > 0 && t.applies && (
            <p className="text-sm text-ink-soft"><span className="font-medium text-ink-soft">Documents: </span>{t.documents_needed.join(" · ")}</p>
          )}
          <p className="mt-1 text-xs text-ink-mute">
            Source:{" "}
            {t.source_url ? <a href={t.source_url} target="_blank" rel="noreferrer" className="text-leaf-700 underline">{t.source_clause || t.authority || "link"}</a>
              : <span>{t.source_clause || "none on record"}</span>}
            {t.authority && <> · Confirm with {t.authority}</>}
            {t.last_reviewed && <> · reviewed {t.last_reviewed}</>}
          </p>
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
        <h2 className="text-xl font-bold tracking-[-0.01em] text-leaf-900">Label gap · {view.destination_name}</h2>
        {view.product.has_label_image && !busy && (
          <Button variant="secondary" onClick={onRun}>{els.length ? "Re-check label" : "Check my label"}</Button>
        )}
      </div>
      <p className="mt-1 text-xs text-ink-mute">Highlights what is printed and what is missing. No new label is generated.</p>
      {!view.product.has_label_image && <p className="mt-3 text-sm text-ink-soft">No label photo on file for this product.</p>}
      {busy && <div className="mt-3"><Loading text="Reading your label against the destination's label rules… (up to 30 s)" /></div>}
      {view.product.has_label_image && (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="relative self-start overflow-hidden rounded-xl border border-line">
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
            {missing.length > 0 && <h3 className="mb-2 text-sm font-semibold">Missing or unclear ({missing.length})</h3>}
            <ul className="space-y-2">
              {missing.map((e) => (
                <li key={e.rule_id + e.label_element} className={`flex items-start gap-2.5 rounded-xl border p-3 text-sm ${e.present === "no" ? "border-sambal/40 bg-sambal-soft" : "border-kraft/60 bg-[#fbf3e2]"}`}>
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
            {present.length > 0 && <h3 className="mb-2 mt-4 text-sm font-semibold">Present ({present.length})</h3>}
            <ul className="space-y-1">
              {present.map((e) => (
                <li key={e.rule_id + e.label_element} onMouseEnter={() => setHover(e.label_element)} onMouseLeave={() => setHover(null)}
                  className="flex items-start gap-2.5 rounded-xl border border-leaf-400/50 bg-pandan-soft/40 p-3 text-sm">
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
  const pct = view.progress.total ? Math.round((view.progress.done / view.progress.total) * 100) : 0;
  return (
    <div className="space-y-6">
      <Steps current={3} />
      <GuidanceBanner text={view.disclaimer} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="mb-1 text-3xl font-bold leading-[1.1] tracking-[-0.02em] text-leaf-900 sm:text-4xl">Export AI · {view.product.name} to {view.destination_name}</h1>
          {view.case.buyer_name && <p className="text-sm text-ink-soft">Buyer / importer: {view.case.buyer_name}</p>}
          {view.case.summary && <p className="mt-2 max-w-3xl text-sm text-ink-soft">{view.case.summary}</p>}
        </div>
        <div className="w-64">
          <div className="flex justify-between text-sm"><span className="font-medium">{view.progress.done} of {view.progress.total} done</span><span>{pct}%</span></div>
          <div className="mt-1 h-2 rounded-full bg-paper-2"><div className="h-2 rounded-full bg-leaf-600" style={{ width: `${pct}%` }} /></div>
        </div>
      </div>
      <ErrorBox error={error} />
      <div className="grid gap-6 lg:grid-cols-2">
        {view.groups.map((g) => (
          <Card key={g.side}>
            <h2 className="text-xl font-bold tracking-[-0.01em] text-leaf-900">{g.title}</h2>
            {g.tasks.length === 0 ? (
              <p className="mt-2 text-sm text-ink-mute">No requirement cards in the knowledge base yet for this side. Nothing is invented to fill the gap.</p>
            ) : (
              <ul className="mt-2">{g.tasks.map((t) => <TaskRow key={t.id} t={t} onToggle={toggle} />)}</ul>
            )}
          </Card>
        ))}
      </div>
      <LabelGapPanel view={view} onRun={runGap} busy={gapBusy} />
      <div className="flex justify-end">
        <LinkButton href={`/pool/${caseId}`} className="px-6 py-3.5 text-base">
          Ship it with Logistics AI <ArrowRight className="text-lg" />
        </LinkButton>
      </div>
    </div>
  );
}
