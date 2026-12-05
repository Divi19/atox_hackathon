"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, type CaseView, type Product } from "@/lib/api";
import { ArrowRight } from "@/components/icons";
import Link from "next/link";
import { Docket } from "@/components/shell";
import { Button, ErrorBox, Loading, PageTitle, Req, RequiredNote, Steps } from "@/components/ui";

export default function View() {
  const { productId } = useParams<{ productId: string }>()!;
  const router = useRouter();
  const [product, setProduct] = useState<Product | null>(null);
  const [hasBuyer, setHasBuyer] = useState<boolean | null>(null);
  const [buyerName, setBuyerName] = useState("");
  const [buyerAddress, setBuyerAddress] = useState("");
  const [dest, setDest] = useState("ID");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Product>(`/api/products/${productId}`).then(setProduct).catch((e) => setError(e.message));
  }, [productId]);

  async function createCase() {
    setBusy(true);
    setError(null);
    try {
      const c = await api<CaseView>("/api/export-cases", {
        body: { product_id: productId, destination: dest, buyer: { name: buyerName || null, address: buyerAddress || null } },
        ai: true,
      });
      router.push(`/export/${c.case.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div>
      <Steps current={hasBuyer ? 3 : 2} />
      <PageTitle title="Do you already have a buyer abroad?">
        {product ? `${product.sme?.name} · ${product.name ?? "Product"} · ${product.halal_status === "verified_on_registration" ? "Halal verified on registration" : "Halal needs review"}` : "Tell us where you are, and we will pick the right next step."}
      </PageTitle>
      <div className="grid gap-5 md:grid-cols-2">
        <button type="button" onClick={() => setHasBuyer(true)} aria-pressed={hasBuyer === true}
          className={`paper rounded-lg border-2 p-6 text-left transition hover:-translate-y-0.5 ${hasBuyer ? "border-leaf-700 shadow-[0_0_0_4px_rgb(166_212_111/0.5)]" : "border-kraft/50"}`}>
          <span className="display block text-2xl font-extrabold tracking-[-0.02em] text-leaf-900">Yes, I have a buyer</span>
          <span className="mt-2 block text-base text-ink-soft">Skip the search. Tell us who and where, and we build your export checklist.</span>
        </button>
        <Link href={`/market/${productId}`} className="paper group block rounded-lg border-2 border-kraft/50 p-6 text-left no-underline transition hover:-translate-y-0.5 hover:border-leaf-700">
          <span className="display flex items-center justify-between gap-3 text-2xl font-extrabold tracking-[-0.02em] text-leaf-900">
            No, help me find one <ArrowRight className="shrink-0 text-2xl text-sambal transition-transform group-hover:translate-x-1" />
          </span>
          <span className="mt-2 block text-base text-ink-soft">We score the markets for your product, match buyers and draft the emails for you to approve.</span>
        </Link>
      </div>
      {hasBuyer && (
        <div className="mt-8 max-w-2xl">
          <Docket title="Buyer details">
            <RequiredNote />
            <div className="mt-6 space-y-6">
              <label className="block">
                <span className="field-label">Destination<Req /></span>
                <select className="field" value={dest} onChange={(e) => setDest(e.target.value)}>
                  <option value="ID">Indonesia (Jakarta, Tanjung Priok)</option>
                  <option value="SG">Singapore</option>
                </select>
              </label>
              <label className="block">
                <span className="field-label">Buyer / importer name</span>
                <input className="field" value={buyerName} onChange={(e) => setBuyerName(e.target.value)} />
              </label>
              <label className="block">
                <span className="field-label">Buyer address</span>
                <input className="field" value={buyerAddress} onChange={(e) => setBuyerAddress(e.target.value)} />
              </label>
              <ErrorBox error={error} />
              {busy ? <Loading text="Export AI is matching Malaysian export and destination import requirements to your product… (up to 30 s)" /> : (
                <Button onClick={createCase}>Build my export checklist <ArrowRight className="text-base" /></Button>
              )}
            </div>
          </Docket>
        </div>
      )}
      {!hasBuyer && <div className="mt-6"><ErrorBox error={error} /></div>}
    </div>
  );
}
