import type { Metadata } from "next";
import { Bricolage_Grotesque, Hanken_Grotesk } from "next/font/google";
import { Header } from "@/components/ui";
import { LeafMark } from "@/components/icons";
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
        <footer className="snap-end leaf-ground on-leaf text-pandan-soft">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-sm sm:flex-row sm:items-center sm:justify-between">
            <span className="flex items-center gap-2 font-semibold text-white">
              <LeafMark className="text-2xl text-pandan" /> HalalShip
            </span>
            <p className="max-w-2xl text-xs leading-relaxed sm:text-right">
              Runtime Terrors (MY-24) · Pool SMEs, sailings and rates are SIMULATED / INDICATIVE · AI: Gemini
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
