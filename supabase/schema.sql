-- HalalShip schema (PRD v2.1, section 8). Run in the Supabase SQL editor.
-- Then create a PRIVATE Storage bucket named 'uploads'. Only the backend (service-role key) talks to Supabase; no RLS work needed.

create table smes (
  id uuid primary key default gen_random_uuid(),
  name text not null, state text, contact_email text,
  is_simulated boolean default false,
  created_at timestamptz default now()
);

create table products (
  id uuid primary key default gen_random_uuid(),
  sme_id uuid references smes(id),
  name text, brand text, category text, hs4 text,
  ingredients jsonb default '[]', net_weight text, storage_class text,  -- ambient|chilled|frozen|unknown
  shelf_life_days int, label_languages jsonb default '[]', risk_flags jsonb default '[]',
  manufacturer_name text, manufacturer_address text,
  cert_certifier text, cert_number text, cert_scope jsonb default '[]', cert_expiry date,
  halal_status text default 'needs_review',   -- verified_on_registration | needs_review
  label_image_path text, cert_image_path text,
  extraction jsonb, field_status jsonb,        -- raw AI output + per-field extracted|user_confirmed|missing
  created_at timestamptz default now()
);

create table rule_cards (
  rule_id text primary key, side text not null,           -- export | import
  country text not null,                                   -- MY for export side, ID/SG/... for import side
  topic text, requirement text not null,
  applies_to jsonb default '["all_food"]', flags_required jsonb default '[]',
  who_acts text not null,                                  -- exporter | importer | both | authority
  documents_needed jsonb default '[]', evidence_key text,  -- optional, see 9.2
  label_element text,                                      -- set only for label-requirement cards
  authority text, source_url text, source_clause text,
  effective_from date, last_reviewed date,
  status text not null                                     -- VERIFIED | UNVERIFIED
);

create table export_cases (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references products(id), destination text not null,
  buyer_id text, buyer_name text, buyer_address text,
  summary text, created_at timestamptz default now()
);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  case_id uuid references export_cases(id), rule_id text references rule_cards(rule_id),
  side text, applies boolean, why text, action text, documents_needed jsonb,
  who_acts text, status text,                 -- done | pending | needs_review (computed by code)
  user_marked_done boolean default false, sort int
);

create table label_gaps (
  id uuid primary key default gen_random_uuid(),
  case_id uuid references export_cases(id), elements jsonb, created_at timestamptz default now()
);

create table buyers (                         -- loaded from data/buyers.json
  buyer_id text primary key, company text, country text, city text,
  categories jsonb, hs4 jsonb, min_order_pallets int, accepted_certifiers jsonb,
  language text, contact_name text, email text, public_contact jsonb,
  evidence jsonb, status text, is_simulated boolean default false,
  evidence_type text,      -- registry | company_website | press (added by the team in the live project)
  match_strength text      -- malaysian_brand | category_only (non-Indonesian records)
);

create table outreach (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references products(id), buyer_id text references buyers(buyer_id),
  language text, subject text, body text,
  status text default 'drafted',              -- drafted | approved | sent | failed
  sent_to text, sent_at timestamptz, created_at timestamptz default now()
);

create table sailings (
  id text primary key, port_from text, port_to text,
  cutoff_date date, etd date, eta date,
  container text default '20ft', capacity_pallets int default 10, storage text default 'ambient',
  is_simulated boolean default true
);

create table pools (
  id uuid primary key default gen_random_uuid(),
  port_from text, port_to text, storage text, container text default '20ft',
  capacity_pallets int default 10, chosen_sailing_id text references sailings(id),
  is_simulated boolean default true
);

create table pool_members (
  id uuid primary key default gen_random_uuid(),
  pool_id uuid references pools(id), sme_id uuid references smes(id), product_id uuid references products(id),
  pallets int not null, pickup_state text, pickup_address text, ready_date date not null,
  storage text not null, gross_weight_kg numeric, cert_expiry date, shelf_life_days int,
  importer_deadline date, is_simulated boolean default true
);

create table schedule_runs (
  id uuid primary key default gen_random_uuid(),
  pool_id uuid references pools(id), options jsonb, recommendation jsonb, created_at timestamptz default now()
);

create table ai_runs (
  id uuid primary key default gen_random_uuid(),
  call_type text, model text, input_hash text, output jsonb, latency_ms int,
  created_at timestamptz default now()
);
