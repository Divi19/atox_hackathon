"use client";

import { useEffect, useState } from "react";

// Dot rail for the landing slides; highlights the slide crossing the viewport midline,
// so it stays correct for slides taller or shorter than the viewport.
export function SlideNav({ ids }: { ids: string[] }) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "-50% 0px -50% 0px", threshold: 0 },
    );
    ids.forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });
    return () => io.disconnect();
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
