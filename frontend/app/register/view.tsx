"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, getLiveAI, MY_STATES, type Product } from "@/lib/api";
import { ArrowRight, Check, Upload } from "@/components/icons";
import { Docket } from "@/components/shell";
import { Button, Card, ErrorBox, Loading, PageTitle, Req, RequiredNote, Steps } from "@/components/ui";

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

// Demo product: the Aida Sambal Bilis label photos and its specimen certificate, served from public/demo/aida.
const DEMO_FILES = {
  front: "label_front.jpg", back: "label_back.jpg", side: "label_side1.jpg", side2: "label_side2.jpg", cert: "halal_certificate.png",
} as const;

async function demoFile(name: string): Promise<File> {
  const blob = await (await fetch(`/demo/aida/${name}`)).blob();
  return new File([blob], name, { type: blob.type || (name.endsWith(".png") ? "image/png" : "image/jpeg") });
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
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [side, setSide] = useState<File | null>(null);
  const [side2, setSide2] = useState<File | null>(null);
  const [cert, setCert] = useState<File | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [certCompany, setCertCompany] = useState<string>("");
  const [preloaded, setPreloaded] = useState(false);

  // Demo mode (the default) or "Try the demo": fill in the Aida business and attach its photos, so the demo
  // starts with one click. With live AI switched on the form starts empty, unless the link asks for the demo.
  useEffect(() => {
    if (!demo && getLiveAI()) return;
    let cancelled = false;
    (async () => {
      try {
        const [f, b, s1, s2, c] = await Promise.all(
          [DEMO_FILES.front, DEMO_FILES.back, DEMO_FILES.side, DEMO_FILES.side2, DEMO_FILES.cert].map(demoFile));
        if (cancelled) return;
        setBusiness((v) => v || "Aida Premium Sambal");
        setState((v) => v || "Kedah");
        setEmail((v) => v || "aida.sambal@example.com");
        setFront((v) => v ?? f);
        setBack((v) => v ?? b);
        setSide((v) => v ?? s1);
        setSide2((v) => v ?? s2);
        setCert((v) => v ?? c);
        setPreloaded(true);
      } catch {
        // photos unavailable: the owner uploads them as usual
      }
    })();
    return () => { cancelled = true; };
  }, [demo]);

  async function submit() {
    if (!business.trim()) return setError("Business name is required.");
    const missing = [["front", front], ["back", back], ["side 1", side], ["side 2", side2]].filter(([, f]) => !f).map(([n]) => n);
    if (missing.length) return setError(`Add the ${missing.join(", ")} photo of your product label.`);
    if (!cert) return setError("Halal certificate photo is required.");
    setError(null);
    setBusy("Reading label… reading certificate…");
    const form = new FormData();
    form.set("business_name", business);
    form.set("state", state);
    form.set("contact_email", email);
    form.set("label_image", front!);
    form.set("label_image_back", back!);
    form.set("label_image_side", side!);
    form.set("label_image_side2", side2!);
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
        <PageTitle title="Check what we read from your photos">
          We filled in your product profile from the label and certificate. Fix anything that is wrong. Fields marked <mark className="rounded bg-[#f7d678]/70 px-1 text-ink">please confirm</mark> need your eyes. {product.screen_note}
        </PageTitle>
        <div className="grid items-start gap-8 lg:grid-cols-3">
          <Docket title="Product profile" aside="Step 1 of 4" className="lg:col-span-2">
            <div className="mt-6 grid gap-x-6 gap-y-5 sm:grid-cols-2">
              {FIELDS.map((f) => {
                const st = fs[f.key];
                const flag = st?.confirm;
                const value = f.key in edits ? edits[f.key] : toInput((product as unknown as Record<string, unknown>)[f.key], f.kind);
                const cls = `field ${flag ? "field-flag" : ""}`;
                return (
                  <label key={f.key} className={f.kind === "list" ? "sm:col-span-2" : ""}>
                    <span className="field-label flex flex-wrap items-center gap-x-2">
                      {f.label}
                      {flag && <span className="normal-case tracking-normal text-[#6b4a12]">· please confirm</span>}
                      {st?.status === "missing" && <span className="normal-case tracking-normal text-ink-mute">· not found on photo</span>}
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
          </Docket>
          <div className="space-y-4">
            <Card>
              <h3 className="display text-xl font-extrabold tracking-[-0.02em] text-leaf-900">Halal status</h3>
              <span className={`mt-2 inline-block rounded-full px-3 py-1 text-sm font-medium ${verified ? "bg-pandan-soft text-leaf-800" : "bg-kraft-soft text-[#5e410c]"}`}>
                {verified ? "Verified on registration" : "Needs review"}
              </span>
              {product.halal_reasons.length > 0 && (
                <ul className="mt-2 list-disc pl-5 text-xs text-ink-soft">{product.halal_reasons.map((r) => <li key={r}>{r}</li>)}</ul>
              )}
              <p className="mt-3 text-xs text-ink-mute">Status is re-checked by code when you confirm.</p>
            </Card>
            <ErrorBox error={error} />
            {busy ? <Loading text={busy} /> : <Button onClick={confirm}>Confirm and continue <ArrowRight className="text-base" /></Button>}
          </div>
        </div>
      </div>
    );
  }

  const views = [
    { key: "front", title: "Front", hint: "Name and logos", set: setFront, file: front },
    { key: "back", title: "Back", hint: "Ingredients, nutrition", set: setBack, file: back },
    { key: "side", title: "Side 1", hint: "A printed side", set: setSide, file: side },
    { key: "side2", title: "Side 2", hint: "The other printed side", set: setSide2, file: side2 },
  ] as const;
  const labelCount = views.filter((v) => v.file).length;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-12">
      <aside className="leaf-ground on-leaf rounded-3xl p-7 text-white lg:sticky lg:top-24 lg:col-span-5 lg:p-9">
        <h1 className="display text-[clamp(2.2rem,4.4vw,3.6rem)] font-extrabold leading-[1] tracking-[-0.03em]">
          Register <span className="text-pandan">your product.</span>
        </h1>
        <p className="mt-4 text-base leading-relaxed text-pandan-soft">
          A valid JAKIM halal certificate is required to join. We check it once here; we don&apos;t certify.
        </p>
        <ol aria-label="Your route" className="relative mt-8 space-y-5 pl-9">
          <span aria-hidden="true" className="absolute bottom-2 left-[9px] top-2 border-l-2 border-dashed border-kraft/80" />
          {[
            ["You are here", "Register", "Two photos, one minute"],
            ["Next", "Find a market", "Market AI"],
            ["Then", "Prepare the paperwork", "Export AI"],
            ["Finally", "Ship together", "Logistics AI"],
          ].map(([when, what, who], i) => (
            <li key={what} aria-current={i === 0 ? "step" : undefined} className="relative">
              <span aria-hidden="true" className={`absolute -left-9 top-0.5 h-5 w-5 rounded-full ${i === 0 ? "bg-pandan ring-4 ring-leaf-700" : "border-2 border-pandan/70 bg-leaf-900"}`} />
              <p className={`display text-lg font-extrabold tracking-[-0.01em] ${i === 0 ? "text-white" : "text-pandan-soft"}`}>{what}</p>
              <p className="text-sm text-pandan-soft/90">{i === 0 ? who : `${who}`}</p>
              <span className="sr-only">{when}</span>
            </li>
          ))}
        </ol>
        {(demo || preloaded) && <p className="mt-7 border-t border-pandan/20 pt-4 text-xs leading-relaxed text-pandan-soft">Demo product pre-filled: Aida Premium Sambal, Kedah, with its label and certificate photos attached. Replace any photo to use your own.</p>}
      </aside>

      <div className="lg:col-span-7">
        <Docket title="Product docket" aside="Step 1 of 4">
          <RequiredNote />
          <div className="mt-6 grid gap-x-6 gap-y-6 sm:grid-cols-2">
            <label className="sm:col-span-2">
              <span className="field-label">Business name<Req /></span>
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

          <div className="mt-8 flex items-baseline justify-between gap-3">
            <p className="field-label">Product label photos<Req /></p>
            <p className={`text-sm font-bold ${labelCount === views.length ? "text-leaf-700" : "text-ink-soft"}`} aria-live="polite">{labelCount} of {views.length} added</p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {views.map(({ key, title, hint, set, file }) => (
              <label key={key} className={`relative flex min-h-40 cursor-pointer flex-col justify-end gap-0.5 overflow-hidden rounded-lg border-2 p-3 transition focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-leaf-700 ${file ? "border-leaf-700 bg-pandan-soft/60" : "border-dashed border-kraft/80 bg-white/45 hover:border-leaf-700 hover:bg-white/70"}`}>
                <span aria-hidden="true" className={`absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded border-2 text-base ${file ? "border-leaf-800 bg-leaf-800 text-pandan" : "border-kraft/80 bg-white/60 text-transparent"}`}>
                  <Check />
                </span>
                <Upload className={`absolute left-3 top-3 text-2xl ${file ? "text-leaf-700" : "text-kraft"}`} />
                <span className="display text-base font-extrabold leading-tight tracking-[-0.01em] text-leaf-900">{title}</span>
                <span className={`text-xs leading-snug text-ink-soft ${file ? "break-all" : ""}`}>{file ? file.name : hint}</span>
                <input type="file" accept="image/*" className="sr-only" aria-label={`${title} of the product label`} onChange={(e) => set(e.target.files?.[0] ?? null)} />
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-mute">JPEG, PNG or WEBP, up to 10 MB each. Printed details are often on the back or sides.</p>

          <p className="field-label mt-7">Halal certificate photo<Req /></p>
          <label className={`relative mt-3 flex min-h-40 cursor-pointer flex-col justify-end gap-1 overflow-hidden rounded-lg border-2 p-4 transition focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-leaf-700 ${cert ? "border-leaf-700 bg-pandan-soft/60" : "border-dashed border-kraft/80 bg-white/45 hover:border-leaf-700 hover:bg-white/70"}`}>
            <Upload className={`absolute left-4 top-4 text-3xl ${cert ? "text-leaf-700" : "text-kraft"}`} />
            {cert && (
              <span aria-hidden="true" className="stamp display absolute right-3 top-4 rounded-md border-[3px] border-double border-leaf-700 px-2.5 py-1 text-sm font-extrabold uppercase tracking-[0.14em] text-leaf-700">
                Attached
              </span>
            )}
            <span className="display text-lg font-extrabold leading-tight tracking-[-0.01em] text-leaf-900">Halal certificate photo</span>
            <span className="break-all text-sm text-ink-soft">{cert ? cert.name : "Your JAKIM certificate"}</span>
            {!cert && <span className="text-xs text-ink-mute">JPEG, PNG or WEBP, up to 10 MB</span>}
            <input type="file" accept="image/*" className="sr-only" aria-label="Halal certificate photo" onChange={(e) => setCert(e.target.files?.[0] ?? null)} />
          </label>

          <div className="mt-7 space-y-4">
            <ErrorBox error={error} />
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              {busy ? <Loading text={busy} /> : <Button onClick={submit}>Read my label and certificate <ArrowRight className="text-base" /></Button>}
              <p className="max-w-[16rem] text-sm text-ink-soft">You check and correct what we read before you continue.</p>
            </div>
          </div>
        </Docket>
      </div>
    </div>
  );
}
