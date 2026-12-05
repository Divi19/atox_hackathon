"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, type CaseView, type Product } from "@/lib/api";
import { ArrowRight } from "@/components/icons";
import { Button, Card, ErrorBox, LinkButton, Loading, Steps } from "@/components/ui";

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
    <div className="max-w-2xl">
      <Steps current={hasBuyer === false ? 2 : 1} />
      {product && (
        <p className="mb-2 text-sm text-ink-soft">
          {product.sme?.name} · {product.name ?? "Product"} · {product.halal_status === "verified_on_registration" ? "Halal verified on registration" : "Halal needs review"}
        </p>
      )}
      <h1 className="mb-1 text-3xl font-bold leading-[1.1] tracking-[-0.02em] text-leaf-900 sm:text-4xl">Do you already have a buyer abroad?</h1>
      <div className="mt-4 flex gap-3">
        <Button variant={hasBuyer === true ? "primary" : "secondary"} onClick={() => setHasBuyer(true)}>Yes, I have a buyer</Button>
        <LinkButton href={`/market/${productId}`} variant="secondary">
          No, help me find one <ArrowRight className="text-base" />
        </LinkButton>
      </div>
      {hasBuyer && (
        <Card className="mt-6 space-y-3">
          <label className="block">
            <span className="field-label">Destination</span>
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
            <Button onClick={createCase}>Build my export task list <ArrowRight className="text-base" /></Button>
          )}
        </Card>
      )}
      {!hasBuyer && <ErrorBox error={error} />}
    </div>
  );
}
