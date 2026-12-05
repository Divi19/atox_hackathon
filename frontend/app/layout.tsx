import type { Metadata } from "next";
import { Bricolage_Grotesque, Hanken_Grotesk } from "next/font/google";
import { DemoTools, Header } from "@/components/ui";
import { LeafMark } from "@/components/icons";
import Link from "next/link";
import "./globals.css";

const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"], display: "swap" });
const hanken = Hanken_Grotesk({ variable: "--font-hanken", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "HalalShip",
  description: "Export advice and shared shipping for Malaysian halal food SMEs",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${bricolage.variable} ${hanken.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Header />
        <main className="flex-1">{children}</main>
        <footer className="snap-end on-leaf border-t-[6px] border-pandan bg-leaf-950 text-pandan-soft">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 text-sm md:grid-cols-12">
            <div className="md:col-span-5">
              <span className="flex items-center gap-2 text-lg font-bold text-white">
                <LeafMark className="text-3xl text-pandan" /> HalalShip
              </span>
              <p className="mt-3 max-w-xs leading-relaxed">From halal certificate to first shipment. Find a buyer, prepare the paperwork, ship together.</p>
            </div>
            <div className="md:col-span-2">
              <p className="mb-3 font-bold text-white">Services</p>
              <ul className="space-y-2">
                <li><Link href="/#services" className="no-underline hover:text-white">Market AI</Link></li>
                <li><Link href="/#services" className="no-underline hover:text-white">Export AI</Link></li>
                <li><Link href="/#ship" className="no-underline hover:text-white">Logistics AI</Link></li>
              </ul>
            </div>
            <div className="md:col-span-2">
              <p className="mb-3 font-bold text-white">Start</p>
              <ul className="space-y-2">
                <li><Link href="/register" className="no-underline hover:text-white">Register a product</Link></li>
                <li><Link href="/register?demo=aida" className="no-underline hover:text-white">Try the demo</Link></li>
              </ul>
            </div>
            <div className="md:col-span-3">
              <p className="mb-3 font-bold text-white">Demo tools</p>
              <DemoTools />
            </div>
          </div>
          <div className="border-t border-pandan/20">
            <p className="mx-auto max-w-6xl px-5 py-4 text-xs leading-relaxed">
              Runtime Terrors (MY-24) · Pools, sailings and rates are SIMULATED / INDICATIVE · Prices are proposed · AI: Gemini
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
