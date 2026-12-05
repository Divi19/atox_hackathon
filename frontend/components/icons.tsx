import type { SVGProps } from "react";

// One authored icon set: 24px grid, 1.75 stroke, round caps. Decorative by default.
function Svg({ children, ...p }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth={1.75}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
      {children}
    </svg>
  );
}

export const ArrowRight = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M4 12h15M13 6l6 6-6 6" /></Svg>;
export const ArrowDown = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M12 4v15M6 13l6 6 6-6" /></Svg>;
export const Check = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M4.5 12.5l5 5 10-11" /></Svg>;
export const Cross = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M6 6l12 12M18 6L6 18" /></Svg>;
export const Warn = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M12 3.5l9.5 16.5h-19L12 3.5z" /><path d="M12 10v4.5M12 17.4v.1" /></Svg>;
export const Upload = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M12 16V4M7 9l5-5 5 5M4 17v3h16v-3" /></Svg>;
export const Pallet = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><rect x="4" y="4" width="16" height="11" rx="1.5" /><path d="M4 15v3M12 15v3M20 15v3M3 18.5h18M9 4v11M15 4v11" /></Svg>;
export const Sailing = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M12 3v13M12 4c3 2 5 5.500 5.500 10H12M12 7c-2.500 1.800-4 4.500-4.500 7H12M3.500 18.500h17l-2 2.500h-13l-2-2.500z" /></Svg>;
export const Compass = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M15.500 8.500l-2 5-5 2 2-5 5-2z" /></Svg>;
export const ListCheck = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M10 6.500h10M10 12h10M10 17.500h10M3.500 6.500l1.500 1.500 2.500-3M3.500 12l1.500 1.500 2.500-3M3.500 17.500l1.500 1.500 2.500-3" /></Svg>;
export const Mail = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3.500 7l8.500 6 8.500-6" /></Svg>;
export const Link = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M10 14a4 4 0 005.700 0l3-3a4 4 0 00-5.700-5.700l-1 1M14 10a4 4 0 00-5.700 0l-3 3a4 4 0 005.700 5.700l1-1" /></Svg>;

// Brand: a folded banana leaf with a midrib, the "bungkus".
export function LeafMark({ className = "", ...p }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 32 32" width="1em" height="1em" className={className} aria-hidden="true" {...p}>
      <path d="M4 22C4 11 12 4 28 4c0 14-7 24-18 24-2.800 0-4.800-1-6-3z" fill="currentColor" />
      <path d="M6 26C11 18 17 13 24 8" stroke="var(--leaf-mark-vein, #0c3324)" strokeWidth="1.800" strokeLinecap="round" fill="none" />
      <path d="M11 20.500l-.2-5M15 17.200l-.2-5.500M19 14l-.3-5" stroke="var(--leaf-mark-vein, #0c3324)" strokeWidth="1.200" strokeLinecap="round" fill="none" opacity=".7" />
    </svg>
  );
}
