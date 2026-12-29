# CuraGrant Sprint Plan (Dec 24, 2026 – Jan 4, 2027)

**Goal:** Deliver a Testnet-verified, contributor-ready MVP of CuraGrant (CuraGrant PRD v1.1) on the `develop` branch, ready for **Drips Stellar Wave** submission and review.

## Sprint Timeline

| Days | Dates | Focus | Key Deliverables |
| :--- | :--- | :--- | :--- |
| **Day 1** | Dec 24 | **Foundation & Setup** | `develop` branch, monorepo scaffold (`contracts/`, `packages/contract-client/`, `services/api/`, `apps/web/`), dependencies installed, CI workflow, open-source docs (`README`, `CONTRIBUTING`, `SECURITY`, `CODE_OF_CONDUCT`, `docker-compose`, `Makefile`). |
| **Days 2–3** | Dec 25–26 | **Soroban Grant Escrow Contract** | Implement `contracts/grant-escrow` (programme escrow init, allowlisted SAC token, funding, conditional/tranche one-time idempotent release, pause/unpause, refund, strict role auth) + comprehensive unit & invariant tests. |
| **Day 4** | Dec 27 | **Testnet Deploy & TypeScript SDK** | Deploy `grant-escrow` to Stellar Testnet, record verified evidence in `evidence/testnet-verified.md`, document WASM size & gas benchmarks in `docs/gas-benchmarks.md`, and complete `@curagrant/contract-client` SDK with unit tests. |
| **Days 5–7** | Dec 28–30 | **Go Backend API & PostgreSQL** | Schema migrations, auth/sessions, org workspaces & RBAC + separation of duties, programme CRUD, applications & private evidence upload (MinIO), reviewer/approver workflow, append-only integer ledger, Stellar Testnet reconciliation service, and privacy-safe public transparency endpoint + Go tests. |
| **Days 8–10** | Dec 31 – Jan 2 | **Next.js Web App & Freighter Wallet** | Applicant portal, Organisation & Programme dashboard, Reviewer/Approver views, Finance Disbursement screen with Freighter signing hand-off, and Public Privacy-Safe Transparency Dashboard. |
| **Days 11–12** | Jan 3–4 | **End-to-End Verification & Wave Launch** | Full Testnet E2E walkthrough, CI green across all stacks, OpenAPI spec published, 10–15 scoped `drips-wave` issues created with clear acceptance criteria, and submit `Sorobo-Gate/curagrant` to Drips Stellar Wave. |

## Definition of Done for This Sprint
- [x] `contracts/grant-escrow` builds to WASM (`14.4 KB`), passes all 10 invariant tests, and is deployed & verified on Stellar Testnet (`CAUMZGJK...SLSAE332`).
- [x] `@curagrant/contract-client` builds cleanly (ESM + CJS + types) and passes 8/8 unit tests.
- [x] `services/api` passes Go `vet` & integration tests and enforces RBAC, separation of duties, integer-only money math, idempotency, Horizon reconciliation, and privacy suppression.
- [x] `apps/web` builds cleanly (`Next.js 16.5.3`), integrates Freighter wallet hand-off, passes Vitest unit tests, and implements all 4 portals + public transparency dashboard.
- [x] GitHub Actions CI (`ci.yml`) is green on `develop`, and 4 scoped `drips-wave` starter issues are authored in [docs/WAVE_ISSUES.md](WAVE_ISSUES.md) with a seeding script in [scripts/seed-wave-issues.ps1](../scripts/seed-wave-issues.ps1).
