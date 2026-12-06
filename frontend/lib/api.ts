// Backend client. The browser calls FastAPI directly via NEXT_PUBLIC_API_URL (PRD section 5).
export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

// Demo mode is the default: AI steps return the hardcoded demo results after a short wait (sent as cached=true).
// The footer switch turns on live Gemini for this browser.
const LIVE_KEY = "halalship:liveAI";

export function getLiveAI(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(LIVE_KEY) === "1";
}

export function setLiveAI(v: boolean) {
  window.localStorage.setItem(LIVE_KEY, v ? "1" : "0");
  window.dispatchEvent(new Event("halalship:liveAI"));
}

export const getUseCached = () => !getLiveAI();

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type Opts = { method?: string; body?: unknown; form?: FormData; ai?: boolean; query?: Record<string, string> };

export async function api<T>(path: string, opts: Opts = {}): Promise<T> {
  const params = new URLSearchParams(opts.query || {});
  if (opts.ai && getUseCached()) params.set("cached", "true");
  const qs = params.toString();
  const res = await fetch(`${API_URL}${path}${qs ? `?${qs}` : ""}`, {
    method: opts.method || (opts.body || opts.form ? "POST" : "GET"),
    headers: opts.body ? { "Content-Type": "application/json" } : undefined,
    body: opts.form ? opts.form : opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try {
      const j = await res.json();
      msg = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail ?? j);
    } catch {}
    throw new ApiError(res.status, msg);
  }
  return res.json() as Promise<T>;
}

export const imageUrl = (productId: string, kind: "label" | "cert" | `label-${string}`) => `${API_URL}/api/products/${productId}/image/${kind}`;

// ---- types (mirror backend responses) ----
export type FieldStatus = { status: "extracted" | "missing" | "user_confirmed"; confidence: number | null; confirm: boolean };

export type Product = {
  id: string;
  sme_id: string | null;
  name: string | null;
  brand: string | null;
  category: string | null;
  hs4: string | null;
  ingredients: string[];
  net_weight: string | null;
  storage_class: string | null;
  shelf_life_days: number | null;
  label_languages: string[];
  risk_flags: string[];
  manufacturer_name: string | null;
  manufacturer_address: string | null;
  cert_certifier: string | null;
  cert_number: string | null;
  cert_scope: string[];
  cert_expiry: string | null;
  halal_status: "verified_on_registration" | "needs_review";
  label_image_path: string | null;
  field_status: Record<string, FieldStatus> | null;
  extraction: { cert_company_name?: string | null } | null;
  sme: { id: string; name: string; state: string | null } | null;
  halal_reasons: string[];
  screen_note: string;
};

export type Task = {
  id: string;
  rule_id: string;
  side: "export" | "import";
  applies: boolean;
  why: string | null;
  action: string | null;
  documents_needed: string[] | null;
  who_acts: "exporter" | "importer" | "both" | "authority";
  status: "done" | "pending" | "needs_review";
  user_marked_done: boolean;
  requirement: string;
  authority: string | null;
  source_url: string | null;
  submit_url: string | null;
  source_clause: string | null;
  card_status: "VERIFIED" | "UNVERIFIED";
  last_reviewed: string | null;
};

export type LabelGapElement = {
  label_element: string;
  rule_id: string;
  present: "yes" | "no" | "unclear";
  evidence_text: string | null;
  box_2d: number[] | null;
  image?: number | null; // photo the box is on: 0 = front, then back and side views in order
  who_fixes: "exporter" | "importer";
  note: string;
  requirement?: string;
  source_url?: string | null;
};

export type CaseView = {
  case: { id: string; product_id: string; destination: string; buyer_name: string | null; summary: string | null };
  destination_name: string;
  product: { id: string; name: string | null; brand: string | null; has_label_image: boolean; label_views?: string[]; storage_class: string | null; halal_status: string };
  disclaimer: string;
  groups: { side: "export" | "import"; title: string; tasks: Task[] }[];
  progress: { done: number; total: number };
  label_gap: { elements: LabelGapElement[] } | null;
};

export type Slot = { slot: number; row: number; col: number; sme_id: string | null; sme: string | null; is_user: boolean; is_simulated: boolean };
export type CostRow = {
  sme_id: string; name: string; pallets: number; pooled_usd: number | null; alone_own_20ft_usd: number; alone_lcl_usd: number;
  pooled_myr?: number | null; alone_own_20ft_myr?: number; alone_lcl_myr?: number;
};
export type SailingOption = {
  sailing_id: string; cutoff_date: string; etd: string; eta: string; capacity_pallets: number;
  loaded: { sme_id: string; sme: string; pallets: number; is_user: boolean }[];
  excluded: { sme_id: string; sme: string; pallets: number; reason: string; reason_text: string }[];
  pallets_loaded: number; utilisation: number; cost_per_pallet_usd: number | null; cost_per_sme: CostRow[]; layout: Slot[];
};
export type Recommendation = {
  recommended_sailing_id: string;
  assignments: { sme_id: string; sme?: string; sailing_id: string | null; note: string }[];
  rationale: string;
  tradeoffs: string[];
  messages: { sme_id: string; sme?: string; language: string; subject: string; body: string }[];
  adjusted_by_rules: boolean;
  agent_recommended_sailing_id: string;
  rule_problems: string[];
};
export type PoolView = {
  status?: string;
  message?: string;
  pool_id?: string;
  pool: { id: string; port_from: string; port_to: string; storage: string; chosen_sailing_id: string | null };
  members: { sme_id: string; name: string; product: string | null; pallets: number; ready_date: string; cert_expiry: string | null;
    shelf_life_days: number | null; importer_deadline: string | null; is_user: boolean; is_simulated: boolean }[];
  options: SailingOption[];
  container_cost_usd: number;
  usd_myr: number | null;
  cost_note: string;
  recommendation: Recommendation | null;
};

export type MarketRow = {
  country: string; score: number | null;
  factors: { factor: string; label: string; weight: number; score: number | null; missing: boolean }[];
  data_year: string | null; imports_world_usd: number | null; demand_cagr: number | null; my_share: number | null;
  registration_steps: number | null; recommendable: boolean; comparison_only: boolean; not_yet_verified: boolean;
};
export type MarketView = {
  hs4: string | null; no_trade_data: boolean; rows: MarketRow[]; top_recommendable?: string | null;
  source?: string; fetched?: string | null; is_sample: boolean; message?: string;
  explanation: { recommended_country: string; summary: string; per_country: { country: string; one_line: string }[]; overridden_by_code: boolean } | null;
};
export type BuyerCard = {
  buyer_id: string; company: string; city: string | null; evidence_line: string; flags: string[]; reason: string | null;
  fit: "high" | "medium" | null; contact_pending: boolean; is_simulated: boolean; evidence_type: string | null;
};
export type Draft = { id: string; buyer_id: string; company: string; subject: string; body: string; language: string; status: string; sent_to?: string | null };

export const COUNTRY: Record<string, string> = { ID: "Indonesia", SG: "Singapore", BN: "Brunei", SA: "Saudi Arabia", AE: "UAE", MY: "Malaysia" };
export const MY_STATES = [
  "Johor", "Kedah", "Kelantan", "Melaka", "Negeri Sembilan", "Pahang", "Perak", "Perlis", "Pulau Pinang", "Sabah",
  "Sarawak", "Selangor", "Terengganu", "W.P. Kuala Lumpur", "W.P. Labuan", "W.P. Putrajaya",
];
