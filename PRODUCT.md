# Product

<!-- impeccable:product-schema 1 -->

> Inferred from README.md, the existing frontend copy and the user's redesign brief. The init interview was not run; the user asked to proceed. Facts marked (inferred) await confirmation.

## Platform

web

## Stack

Existing codebase: Next.js App Router, TypeScript, Tailwind v4, FastAPI backend.

## Users

Owners of small Malaysian halal food businesses (SMEs) who want to export and are not export specialists. Example persona in the demo: Puan Aida, Aida Premium Sambal, Kedah (an illustrative composite). They use the product on a laptop or phone, between production and orders, in Malay or English (inferred). A second audience is hackathon judges and mentors evaluating the demo (inferred).

## Services and Pricing (from the team's Canva deck, prices are proposed, not final)

HalalShip is an end-to-end export workflow for halal-certified Malaysian food SMEs: FIND a buyer, PREPARE the paperwork, SHIP together. Each step is a separate service; an SME can buy one, two or all three and is charged per service.

- Market AI (consulting, find): scores 5 markets, matches buyers, drafts outreach the SME approves. Market scan is free; report, buyer list and outreach RM249. Only needed when there is no buyer yet.
- Export AI (consulting, prepare): Malaysian export and destination import rules as tasks with an owner, label gap check, document checklist and label draft. Guidance only. RM299.
- Logistics AI (logistics as a service, ship): a pooling and scheduling algorithm fills a halal-only shared container and picks the sailing; the team finds a carrier with a pure-halal container going to the same country. RM60 per pallet, freight at cost, invoice and packing list free.
- Example first export, end to end: RM249 + RM299 + 3 pallets at RM60 = RM728 plus freight. The deck compares a halal-cert consultant at RM5k-25k (FMT).
- Entry points: no buyer yet (full route); has a buyer but stuck on rules (Export AI, ship optional); exporting but volume too small (pool 1 to 5 pallets).
- Deck figures (cite with sources, mark indicative): 7,306 halal-certified SMEs (Dewan Rakyat 2023) vs about 956 SME halal exporters (Malay Mail, 2Q 2025), different years, roughly 1 in 8; Indonesia mandates halal imports from Oct 2028 (PP 40/2026); pooled USD 165-240 vs alone USD 550-800 for 3 pallets, indicative, not a quote.
- Deck is ahead of the build: features are not all implemented. Landing copy describes the offer; demos stay labeled SIMULATED / SAMPLE DATA.

## Product Purpose

HalalShip walks a halal food SME from "I have a product" to "my pallets are on a sailing": register the product from label and certificate photos, find a market and a buyer if there is none, get an export task list with a source on every line, and pool pallets with other verified halal exporters into one shared 20ft container.

## Positioning

One workflow from halal certificate to first shipment, bought as separate services: Market AI (where and to whom), Export AI (what is missing, who fixes it, guidance only), Logistics AI (halal-only pooled container and sailing). Competitors each cover one step; HalalShip connects all of them. The halal certificate is checked once, at registration, and the pool is limited to verified halal exporters.

## Operating Context

Product registration uploads a label photo and a JAKIM halal certificate photo. Export tasks come from rule cards with source clauses. Pool, sailings and rates are SIMULATED or INDICATIVE in the demo and must stay labeled so. Emails go to a demo inbox, never to real companies. Demo/sample tags (SIMULATED, INDICATIVE, SAMPLE DATA, UNVERIFIED) are product truth and stay.

## Capabilities and Constraints

Routes: landing, register, start (buyer question), market, export, pool. Destinations: Indonesia (Jakarta) and Singapore; Market AI also compares Brunei and Saudi Arabia. Container: 20ft, 10 pallet slots. Export AI is guidance only and says so. Backend and AI behavior are out of scope for the redesign; this pass changes the frontend look, structure and copy presentation only.

## Brand Commitments

Name: HalalShip. The user wants a greenish tone because green is the halal colour, an engaging and beautifully designed website, and explicitly not an AI-generated-looking, boring one.

## Evidence on Hand

No real customers, testimonials, prices or benchmarks. All numbers on pool and cost screens are simulated or indicative. Do not fabricate proof.

## Product Principles

1. Guidance is labeled as guidance; simulated data is labeled as simulated.
2. Every requirement shows who acts and where it comes from.
3. One flow, four steps, and the SME always knows which step they are on.
4. Small-business owners are the reader: plain words, no logistics jargon without a gloss.

## Accessibility & Inclusion

Readable on phones, keyboard operable, WCAG AA contrast. Malay and English copy appear in the product (inferred).
