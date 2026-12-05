import type { ReactNode } from "react";

// Operate-mode page frame: pale leaf ground, one centered column.
export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="leaf-ground-soft min-h-[70vh]">
      <div className="mx-auto w-full max-w-6xl px-5 py-10">{children}</div>
    </div>
  );
}
