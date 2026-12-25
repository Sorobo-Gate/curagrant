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
- [ ] `contracts/grant-escrow` builds to WASM, passes all invariant tests, and is deployed & verified on Stellar Testnet.
- [ ] `@curagrant/contract-client` builds cleanly (ESM + CJS + types) and passes unit tests.
- [ ] `services/api` passes Go unit/integration tests and enforces RBAC, integer-only money math, and idempotency.
- [ ] `apps/web` builds cleanly, connects Freighter on Testnet, and demonstrates the core grant lifecycle + public transparency dashboard.
- [ ] GitHub Actions CI (`ci.yml`) is green on `develop`, and starter `drips-wave` issues are published.
