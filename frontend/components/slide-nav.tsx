"use client";

import { useEffect, useState } from "react";

// Dot rail for the landing slides. The active slide is the last one whose top has
// passed the viewport midline, recomputed on scroll and resize, so it cannot stick
// at slide boundaries or on slides taller or shorter than the viewport.
export function SlideNav({ ids }: { ids: string[] }) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const mid = window.innerHeight / 2;
      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= mid) current = id;
      }
      setActive(current);
    };
    const onChange = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onChange, { passive: true });
    window.addEventListener("resize", onChange);
    return () => {
      window.removeEventListener("scroll", onChange);
      window.removeEventListener("resize", onChange);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ids]);
  return (
    <nav aria-label="Page sections" className="fixed right-4 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-3 lg:flex">
      {ids.map((id) => (
        <a key={id} href={`#${id}`} onClick={() => setActive(id)} aria-label={id} aria-current={active === id ? "true" : undefined}
          className={`h-3 w-3 rounded-full border-2 border-kraft bg-paper transition-all duration-200 ${active === id ? "scale-125 bg-sambal" : "hover:bg-pandan"}`} />
      ))}
    </nav>
  );
}
