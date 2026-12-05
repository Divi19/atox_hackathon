import Link from "next/link";

export default function Home() {
  return (
    <div className="mx-auto max-w-3xl py-10">
      <p className="mb-3 text-sm font-medium uppercase tracking-wide text-emerald-700">For Malaysian halal food SMEs</p>
      <h1 className="text-4xl font-semibold leading-tight text-slate-900">
        Market AI finds you a buyer. Export AI tells you exactly what&apos;s missing and who fixes it. Logistics AI actually ships it.
      </h1>
      <p className="mt-4 text-lg text-slate-600">
        Pool your pallets with other verified halal exporters into one container on the sailing that fills it.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/register" className="rounded-lg bg-emerald-700 px-5 py-3 font-medium text-white hover:bg-emerald-800">
          Register product
        </Link>
        <Link href="/register?demo=aida" className="rounded-lg border border-slate-300 bg-white px-5 py-3 font-medium text-slate-800 hover:bg-slate-50">
          Use demo SME (Aida)
        </Link>
      </div>
      <div className="mt-12 grid gap-4 sm:grid-cols-3">
        {[
          ["1 · Register", "Upload your label and halal certificate. AI reads them into a product profile. Halal is checked once, here."],
          ["2 · Export AI", "Malaysia export + destination import tasks, who's in charge of each, with a source on every line. Guidance only."],
          ["3 · Logistics AI", "Join a shared 20ft container with other halal exporters. A scheduling agent picks the sailing."],
        ].map(([t, d]) => (
          <div key={t} className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="font-semibold">{t}</h3>
            <p className="mt-1 text-sm text-slate-600">{d}</p>
          </div>
        ))}
      </div>
      <p className="mt-8 text-xs text-slate-500">Demo persona Puan Aida (Aida Premium Sambal, Kedah) is an illustrative composite.</p>
    </div>
  );
}
