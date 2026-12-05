"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { api, MY_STATES, type Product } from "@/lib/api";
import { ArrowRight, Upload } from "@/components/icons";
import { Button, Card, ErrorBox, Loading, Steps } from "@/components/ui";

const FIELDS: { key: string; label: string; kind?: "list" | "date" | "number" | "select"; options?: string[] }[] = [
  { key: "name", label: "Product name" },
  { key: "brand", label: "Brand" },
  { key: "category", label: "Category", kind: "select", options: ["sauces_condiments", "biscuits_bakery", "coffee_tea_mixes", "snacks", "noodles", "food_preparations", "beverages", "other"] },
  { key: "hs4", label: "HS code (4-digit)" },
  { key: "ingredients", label: "Ingredients (printed order, comma-separated)", kind: "list" },
  { key: "net_weight", label: "Net weight" },
  { key: "storage_class", label: "Storage", kind: "select", options: ["ambient", "chilled", "frozen", "unknown"] },
  { key: "shelf_life_days", label: "Shelf life (days)", kind: "number" },
  { key: "label_languages", label: "Label languages (ms, en, zh, id, ar)", kind: "list" },
  { key: "risk_flags", label: "Risk flags", kind: "list" },
  { key: "manufacturer_name", label: "Manufacturer" },
  { key: "manufacturer_address", label: "Manufacturer address" },
  { key: "cert_certifier", label: "Certifier" },
  { key: "cert_number", label: "Certificate number" },
  { key: "cert_scope", label: "Certificate scope", kind: "list" },
  { key: "cert_expiry", label: "Certificate expiry", kind: "date" },
];

function toInput(v: unknown, kind?: string): string {
  if (v == null) return "";
  if (kind === "list" && Array.isArray(v)) return v.join(", ");
  return String(v);
}

function fromInput(s: string, kind?: string): unknown {
  if (kind === "list") return s.split(",").map((x) => x.trim()).filter(Boolean);
  if (kind === "number") return s.trim() === "" ? null : Number(s);
  return s.trim() === "" ? null : s;
}

export default function RegisterView() {
  const router = useRouter();
  const demo = useSearchParams()?.get("demo") === "aida";
  const [business, setBusiness] = useState(demo ? "Aida Premium Sambal" : "");
  const [state, setState] = useState(demo ? "Kedah" : "");
  const [email, setEmail] = useState("");
  const [label, setLabel] = useState<File | null>(null);
  const [cert, setCert] = useState<File | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [certCompany, setCertCompany] = useState<string>("");

  async function submit() {
    if (!business || !label || !cert) return setError("Business name, label photo and certificate photo are required.");
    setError(null);
    setBusy("Reading label… reading certificate…");
    const form = new FormData();
    form.set("business_name", business);
    form.set("state", state);
    form.set("contact_email", email);
    form.set("label_image", label);
    form.set("cert_image", cert);
    try {
      const p = await api<Product>("/api/register", { form, ai: true });
      setProduct(p);
      setCertCompany(p.extraction?.cert_company_name ?? "");
      setEdits({});
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function confirm() {
    if (!product) return;
    setBusy("Saving…");
    setError(null);
    const fields: Record<string, unknown> = {};
    for (const f of FIELDS) {
      if (f.key in edits) fields[f.key] = fromInput(edits[f.key], f.kind);
    }
    // Fields flagged "please confirm" count as confirmed by the owner when they press Confirm.
    for (const [k, st] of Object.entries(product.field_status || {})) {
      if (st.confirm && !(k in fields)) {
        const f = FIELDS.find((x) => x.key === k);
        fields[k] = fromInput(toInput((product as unknown as Record<string, unknown>)[k], f?.kind), f?.kind);
      }
    }
    try {
      const p = await api<Product>(`/api/products/${product.id}/confirm`, {
        body: { fields, cert_company_name: certCompany || null },
      });
      router.push(`/start/${p.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }

  if (product) {
    const fs = product.field_status || {};
    const verified = product.halal_status === "verified_on_registration";
    return (
      <div>
        <Steps current={1} />
        <h1 className="mb-1 text-3xl font-bold leading-[1.1] tracking-[-0.02em] text-leaf-900 sm:text-4xl">Confirm your product profile</h1>
        <p className="mt-1 text-sm text-ink-soft">{product.screen_note} Highlighted fields need your check.</p>
        <div className="mt-4 grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <div className="grid gap-3 sm:grid-cols-2">
              {FIELDS.map((f) => {
                const st = fs[f.key];
                const flag = st?.confirm;
                const value = f.key in edits ? edits[f.key] : toInput((product as unknown as Record<string, unknown>)[f.key], f.kind);
                const cls = `field ${flag ? "field-flag" : ""}`;
                return (
                  <label key={f.key} className={f.kind === "list" ? "sm:col-span-2" : ""}>
                    <span className="flex items-center gap-2 text-xs font-medium text-ink-soft">
                      {f.label}
                      {flag && <span className="text-[#6b4a12]">· please confirm</span>}
                      {st?.status === "missing" && <span className="text-ink-mute">· not found on photo</span>}
                    </span>
                    {f.kind === "select" ? (
                      <select className={cls} value={value} onChange={(e) => setEdits({ ...edits, [f.key]: e.target.value })}>
                        <option value="">–</option>
                        {f.options!.map((o) => <option key={o}>{o}</option>)}
                      </select>
                    ) : (
                      <input className={cls} type={f.kind === "date" ? "date" : f.kind === "number" ? "number" : "text"} value={value}
                        onChange={(e) => setEdits({ ...edits, [f.key]: e.target.value })} />
                    )}
                  </label>
                );
              })}
              <label className="sm:col-span-2">
                <span className="field-label">Company name on certificate</span>
                <input className="field" value={certCompany} onChange={(e) => setCertCompany(e.target.value)} />
              </label>
            </div>
          </Card>
          <div className="space-y-4">
            <Card>
              <h3 className="text-sm font-semibold">Halal status</h3>
              <span className={`mt-2 inline-block rounded-full px-3 py-1 text-sm font-medium ${verified ? "bg-pandan-soft text-leaf-800" : "bg-kraft-soft text-[#5e410c]"}`}>
                {verified ? "Verified on registration" : "Needs review"}
              </span>
              {product.halal_reasons.length > 0 && (
                <ul className="mt-2 list-disc pl-5 text-xs text-ink-soft">{product.halal_reasons.map((r) => <li key={r}>{r}</li>)}</ul>
              )}
              <p className="mt-3 text-xs text-ink-mute">{product.screen_note} Status is re-checked by code when you confirm.</p>
            </Card>
            <ErrorBox error={error} />
            {busy ? <Loading text={busy} /> : <Button onClick={confirm}>Confirm and continue <ArrowRight className="text-base" /></Button>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl">
      <Steps current={1} />
      <h1 className="mb-1 text-3xl font-bold leading-[1.1] tracking-[-0.02em] text-leaf-900 sm:text-4xl">Register your product</h1>
      <p className="mt-1 text-sm text-ink-soft">A valid JAKIM halal certificate is required to join. We check it once here; we don&apos;t certify.</p>
      {demo && <p className="mt-2 text-xs text-ink-mute">Demo SME pre-selected: Puan Aida, Aida Premium Sambal (illustrative composite). Upload the real label and certificate photos.</p>}
      <Card className="mt-4 space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="sm:col-span-2">
            <span className="field-label">Business name</span>
            <input className="field" value={business} onChange={(e) => setBusiness(e.target.value)} />
          </label>
          <label>
            <span className="field-label">State</span>
            <select className="field" value={state} onChange={(e) => setState(e.target.value)}>
              <option value="">–</option>
              {MY_STATES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label>
            <span className="field-label">Contact email</span>
            <input type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {([["Label photo (front/back)", setLabel, label], ["Halal certificate photo", setCert, cert]] as const).map(([t, set, f]) => (
            <label key={t} className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line-strong bg-paper/60 p-6 text-center transition hover:border-leaf-600 hover:bg-pandan-soft/40 focus-within:border-leaf-700 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-leaf-700">
              <Upload className="mb-1 text-2xl text-leaf-700" /><span className="text-sm font-semibold">{t}</span>
              <span className="mt-1 text-xs text-ink-mute">{f ? f.name : "JPEG / PNG / WEBP, up to 10 MB"}</span>
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => set(e.target.files?.[0] ?? null)} />
            </label>
          ))}
        </div>
        <ErrorBox error={error} />
        {busy ? <Loading text={busy} /> : <Button onClick={submit}>Read my label and certificate</Button>}
      </Card>
    </div>
  );
}
