import type { ReactNode } from "react";

// Operate-mode page frame: pale leaf ground, one centered column.
export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="leaf-ground-soft min-h-[70vh]">
      <div className="mx-auto w-full max-w-6xl px-5 py-10">{children}</div>
    </div>
  );
}

// Kraft-paper form sheet with punched edges (see .docket in globals.css).
export function Docket({ title, aside, children, className = "" }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`docket-wrap ${className}`}>
      <div className="docket px-6 pb-9 pt-10 sm:px-9">
        <div className="flex items-baseline justify-between gap-4 border-b-2 border-leaf-900 pb-3">
          <h2 className="display text-2xl font-extrabold tracking-[-0.02em] text-leaf-900">{title}</h2>
          {aside && <span className="text-xs font-bold uppercase tracking-[0.14em] text-leaf-800">{aside}</span>}
        </div>
        {children}
      </div>
    </div>
  );
}
