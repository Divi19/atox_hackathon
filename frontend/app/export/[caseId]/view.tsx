"use client";

import { useParams } from "next/navigation";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, imageUrl, type CaseView, type LabelGapElement, type Task } from "@/lib/api";
import { ArrowRight, Check, Cross, Link as LinkIcon, Warn } from "@/components/icons";
import { Docket } from "@/components/shell";
import { Button, Card, ErrorBox, LinkButton, Loading, PageTitle, Steps } from "@/components/ui";

const pretty = (s: string) => s.replace(/_/g, " ").replace(/\b\w/, (c) => c.toUpperCase());
const NO_GAP: LabelGapElement[] = [];
const OWNER: Record<string, string> = { exporter: "You", importer: "Your buyer", both: "You and your buyer", authority: "An authority" };

// Apply a tick locally so the box responds instantly; the server answer reconciles afterwards.
function patchTask(v: CaseView, id: string, done: boolean): CaseView {
  let delta = 0;
  const groups = v.groups.map((g) => ({
    ...g,
    tasks: g.tasks.map((t) => {
      if (t.id !== id) return t;
      if (t.applies && (t.status === "done") !== done) delta = done ? 1 : -1;
      return { ...t, user_marked_done: done, status: done ? "done" : "pending" } as Task;
    }),
  }));
  return { ...v, groups, progress: { ...v.progress, done: v.progress.done + delta } };
}

const TaskRow = memo(function TaskRow({ t, gap, flash, onToggle }: {
  t: Task; gap: LabelGapElement[]; flash: boolean; onToggle: (t: Task) => void;
}) {
  const done = t.status === "done";
  const docs = t.documents_needed ?? [];
  // Title is the document when there is one; the description is the rule in plain words plus what to do.
  const title = docs.length ? docs.join(" · ") : t.requirement;
  const desc = docs.length ? [t.requirement, t.action].filter(Boolean).join(" ") : (t.action ?? "");
  const isPdf = /\.pdf($|\?)/i.test(t.source_url ?? "");
  const issues = gap.filter((e) => e.present !== "yes");
  const foundOnLabel = gap.length > 0 && issues.length === 0;
  return (
    <li id={`task-${t.rule_id}`} className={`scroll-mt-28 border-b-2 border-dashed border-kraft/40 py-5 transition-colors duration-700 last:border-0 ${flash ? "bg-[#f7d678]/60" : ""} ${t.applies ? "" : "opacity-60"}`}>
      <div className="flex items-start gap-4">
        <label className="mt-0.5 shrink-0 cursor-pointer" title={t.applies ? "Tick when done" : "Does not apply"}>
          <input type="checkbox" className="peer sr-only" checked={done} disabled={!t.applies} onChange={() => onToggle(t)}
            aria-label={`Mark as done: ${title}`} />
          <span className="flex h-8 w-8 items-center justify-center rounded-md border-2 border-leaf-800 bg-white/60 text-xl text-pandan transition-colors duration-100 peer-checked:bg-leaf-800 peer-disabled:cursor-not-allowed peer-disabled:border-dashed peer-disabled:border-ink-mute peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-leaf-700 [&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100">
            <Check />
          </span>
        </label>
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-3">
            <p className={`display flex-1 text-lg font-extrabold leading-snug tracking-[-0.01em] [text-wrap:wrap] sm:text-xl ${done ? "text-ink-soft line-through decoration-2 decoration-leaf-600/60" : "text-leaf-900"}`}>{title}</p>
            {t.applies && (done
              ? <span className="mt-0.5 shrink-0 rounded-full bg-leaf-800 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-white">Done</span>
              : <span className="mt-0.5 shrink-0 rounded-full bg-sambal px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-white">To do</span>)}
          </div>
          {!t.applies && <p className="mt-1 text-sm font-semibold text-ink-soft">Does not apply to this product</p>}
          {desc && <p className="mt-1.5 text-base leading-relaxed text-ink-soft [text-wrap:wrap]">{desc}</p>}
          {t.applies && (
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              <span className="text-ink-soft">Owner: <b className="text-ink">{OWNER[t.who_acts] ?? t.who_acts}</b></span>
              {t.source_url && (
                <a href={t.source_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-bold text-leaf-700 underline hover:text-leaf-900">
                  <LinkIcon className="text-base" /> {isPdf ? "Download the document (PDF)" : docs.length ? "Open the document page" : "Read the official rule"}
                </a>
              )}
              {t.submit_url ? (
                <a href={t.submit_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-bold text-leaf-700 underline hover:text-leaf-900">
                  <ArrowRight className="text-base" /> Submit it here
                </a>
              ) : t.authority ? (
                <span className="text-ink-soft">Submit to: <b className="text-ink">{t.authority}</b></span>
              ) : null}
            </div>
          )}
          {issues.length > 0 && (
            <a href="#label-check" className="mt-3 flex items-start gap-2 rounded-md bg-sambal-soft p-2.5 text-sm font-semibold text-sambal-deep no-underline hover:underline">
              <Warn className="mt-0.5 shrink-0 text-base" />
              <span>Label check: {issues.map((e) => `${pretty(e.label_element)} is ${e.present === "no" ? "missing" : "unclear"}`).join("; ")}. See the label check above.</span>
            </a>
          )}
          {foundOnLabel && (
            <a href="#label-check" className="mt-3 flex items-center gap-2 text-sm font-semibold text-leaf-700 no-underline hover:underline">
              <Check className="shrink-0 text-base" /> Found on your label in the label check.
            </a>
          )}
        </div>
      </div>
    </li>
  );
});

function LabelGapPanel({ view, onRun, busy, onJump, taskIds }: {
  view: CaseView; onRun: () => void; busy: boolean; onJump: (ruleId: string) => void; taskIds: Set<string>;
}) {
  const els = view.label_gap?.elements || [];
  const missing = els.filter((e) => e.present !== "yes");
  const present = els.filter((e) => e.present === "yes");
  const [hover, setHover] = useState<string | null>(null);
  // Front first, then the back and side photos on file; arrows step through them like a shop's product gallery.
  const views = ["label", ...(view.product.label_views || []).map((v) => `label-${v}` as const)] as const;
  const viewName = (k: string) => ({ label: "Front", "label-back": "Back", "label-side": "Side 1", "label-side2": "Side 2" } as Record<string, string>)[k] || k;
  const [idx, setIdx] = useState(0);
  const step = (d: number) => setIdx((i) => (i + d + views.length) % views.length);
  return (
    <Card className="scroll-mt-24" >
      <div id="label-check" className="scroll-mt-28" />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-[18rem] flex-1">
          <h2 className="display text-2xl font-extrabold tracking-[-0.02em] text-leaf-900">Does your label pass in {view.destination_name}?</h2>
          <p className="mt-1 text-sm text-ink-soft">
            We highlight what is printed and what is missing. Each problem links to its task in the checklist below, and tasks the label already satisfies are ticked for you.
          </p>
        </div>
        {view.product.has_label_image && !busy && (
          <span className="shrink-0"><Button variant="secondary" onClick={onRun}>Re-check label</Button></span>
        )}
      </div>
      {els.length > 0 && (
        <p className="mt-3 text-base font-bold text-leaf-900">
          {missing.length === 0 ? "Everything we checked is on your label." : `${missing.length} to fix · ${present.length} found`}
        </p>
      )}
      {!view.product.has_label_image && <p className="mt-3 text-sm text-ink-soft">No label photo on file for this product.</p>}
      {busy && <div className="mt-3"><Loading text="Reading your label against the destination's label rules… (up to 30 s)" /></div>}
      {view.product.has_label_image && (
        <div className="mt-5 grid gap-6 md:grid-cols-2">
          <div className="relative self-start overflow-hidden rounded-lg border-2 border-kraft/50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl(view.product.id, views[idx])} alt={`Product label, ${viewName(views[idx])}`} className="block w-full" />
            {views.length > 1 && (
              <>
                <button type="button" onClick={() => step(-1)} aria-label="Previous photo"
                  className="absolute left-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-leaf-900 shadow-md transition hover:bg-white">
                  <ArrowRight className="rotate-180 text-lg" />
                </button>
                <button type="button" onClick={() => step(1)} aria-label="Next photo"
                  className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-leaf-900 shadow-md transition hover:bg-white">
                  <ArrowRight className="text-lg" />
                </button>
                <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-bold text-leaf-900 shadow">
                  {viewName(views[idx])} · {idx + 1}/{views.length}
                </span>
                <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1.5">
                  {views.map((k, i) => (
                    <button key={k} type="button" onClick={() => setIdx(i)} aria-label={`Show ${viewName(k)}`}
                      className={`h-2.5 w-2.5 rounded-full shadow ${i === idx ? "bg-white" : "bg-white/50 hover:bg-white/80"}`} />
                  ))}
                </div>
              </>
            )}
            {present.filter((e) => e.box_2d && (e.image ?? 0) === idx).map((e: LabelGapElement) => {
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
                    <p className="font-bold text-ink">{pretty(e.label_element)} <span className="text-xs font-semibold">· {e.present === "no" ? "missing" : "unclear"}</span></p>
                    <p className="text-sm text-ink-soft">{e.note}</p>
                    {taskIds.has(e.rule_id) && (
                      <a href={`#task-${e.rule_id}`} onClick={(ev) => { ev.preventDefault(); onJump(e.rule_id); }}
                        className="mt-1.5 inline-flex items-center gap-1 text-sm font-bold text-leaf-700 underline hover:text-leaf-900">
                        Go to this task in the checklist <ArrowRight className="rotate-90 text-base" />
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {present.length > 0 && <h3 className="field-label mb-2 mt-5">Present ({present.length})</h3>}
            <ul className="space-y-1.5">
              {present.map((e) => (
                <li key={e.rule_id + e.label_element} onMouseLeave={() => setHover(null)}
                  onMouseEnter={() => { setHover(e.label_element); if (e.box_2d) setIdx(Math.min(e.image ?? 0, views.length - 1)); }}
                  className="flex items-start gap-2.5 rounded-lg border border-leaf-400/50 bg-pandan-soft/40 p-3 text-sm">
                  <Check className="mt-0.5 shrink-0 text-base text-leaf-700" />
                  <span><span className="font-bold">{pretty(e.label_element)}</span>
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
  const [flash, setFlash] = useState<string | null>(null);
  const inFlight = useRef(0);
  const desired = useRef<Record<string, boolean>>({});
  const confirmed = useRef<Record<string, boolean>>({});
  const chains = useRef<Record<string, Promise<void>>>({});
  const versions = useRef<Record<string, number>>({});

  useEffect(() => {
    api<CaseView>(`/api/export-cases/${caseId}`).then(setView).catch((e) => setError(e.message));
  }, [caseId]);

  // Optimistic ticks. The box flips at once; saves are queued per task so they reach the server in order, each one
  // sends the latest wanted state (rapid tick/untick collapses to the final state), a failure reverts to the last
  // state the server confirmed, and once everything is idle the case is re-read so the screen matches the server.
  const toggle = useCallback((t: Task) => {
    const id = t.id;
    const done = t.status !== "done";
    if (!(id in confirmed.current)) confirmed.current[id] = t.status === "done";
    desired.current[id] = done;
    versions.current[id] = (versions.current[id] ?? 0) + 1;
    setView((v) => (v ? patchTask(v, id, done) : v));
    inFlight.current += 1;
    chains.current[id] = (chains.current[id] ?? Promise.resolve()).then(async () => {
      const attempt = versions.current[id];
      try {
        const want = desired.current[id];
        if (want !== confirmed.current[id]) {
          await api<CaseView>(`/api/tasks/${id}`, { method: "PATCH", body: { user_marked_done: want } });
          confirmed.current[id] = want;
        }
      } catch (e) {
        // Revert only if the user has not ticked again since this save started; a newer tick is still queued
        // and gets its own attempt.
        if (versions.current[id] === attempt) {
          desired.current[id] = confirmed.current[id];
          setView((v) => (v ? patchTask(v, id, confirmed.current[id]) : v));
        }
        setError((e as Error).message);
      } finally {
        inFlight.current -= 1;
        if (inFlight.current === 0) {
          confirmed.current = {};
          desired.current = {};
          versions.current = {};
          try {
            const fresh = await api<CaseView>(`/api/export-cases/${caseId}`);
            if (inFlight.current === 0) setView(fresh);
          } catch {
            /* keep the optimistic view; the next action re-syncs */
          }
        }
      }
    });
  }, [caseId]);

  const jump = useCallback((ruleId: string) => {
    const el = document.getElementById(`task-${ruleId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlash(ruleId);
    window.setTimeout(() => setFlash((f) => (f === ruleId ? null : f)), 2200);
  }, []);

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

  const gapByRule = useMemo(() => {
    const m: Record<string, LabelGapElement[]> = {};
    for (const e of view?.label_gap?.elements ?? []) (m[e.rule_id] ||= []).push(e);
    return m;
  }, [view?.label_gap]);
  const taskIds = useMemo(() => new Set((view?.groups ?? []).flatMap((g) => g.tasks.map((t) => t.rule_id))), [view?.groups]);

  if (!view) return error ? <ErrorBox error={error} /> : <Loading text="Loading export case…" />;
  const visible = (g: CaseView["groups"][number]) => (mine ? g.tasks.filter((t) => t.applies && (t.who_acts === "exporter" || t.who_acts === "both")) : g.tasks);
  const pct = view.progress.total ? Math.round((view.progress.done / view.progress.total) * 100) : 0;
  return (
    <div className="space-y-8">
      <Steps current={3} />
      <PageTitle title={<>Your export checklist: {view.product.name} to {view.destination_name}</>}>
        {view.case.buyer_name ? `Buyer: ${view.case.buyer_name}. ` : ""}{view.case.summary ?? "Check your label first, then tick each task as you finish it."}
      </PageTitle>

      <LabelGapPanel view={view} onRun={runGap} busy={gapBusy} onJump={jump} taskIds={taskIds} />

      <div className="paper flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-lg border border-kraft/40 p-5">
        <div className="min-w-[14rem] flex-1">
          <p className="display text-3xl font-extrabold tracking-[-0.03em] text-leaf-900"><span className="tnum">{view.progress.done}</span> <span className="text-ink-soft">of {view.progress.total} done</span></p>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-kraft/25" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Checklist progress">
            <div className="h-3 rounded-full bg-leaf-700 transition-[width] duration-300" style={{ width: `${pct}%` }} />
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
                <ul className="mt-1">{list.map((t) => <TaskRow key={t.id} t={t} gap={gapByRule[t.rule_id] ?? NO_GAP} flash={flash === t.rule_id} onToggle={toggle} />)}</ul>
              )}
            </Docket>
          );
        })}
      </div>
      <div className="flex justify-end">
        <LinkButton href={`/pool/${caseId}`} className="px-6 py-3.5 text-base">
          Next: ship it with Logistics AI <ArrowRight className="text-lg" />
        </LinkButton>
      </div>
    </div>
  );
}
