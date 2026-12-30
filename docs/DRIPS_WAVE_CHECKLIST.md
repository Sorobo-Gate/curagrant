# Drips Stellar Wave — Maintainer Acceptance Checklist

This checklist tracks every technical, documentation, and governance signal reviewed by **Drips Stellar Wave** organizers before approving a repository for participation.

## 1. Repository & Organization Eligibility
- [x] Public GitHub repository hosted under a GitHub Organization (`Sorobo-Gate/curagrant`)
- [x] OSI-approved open-source license (`Apache-2.0` in [LICENSE](../LICENSE))
- [x] Directly aligned with the **Stellar & Soroban ecosystem** (programmable healthcare grant escrow on Soroban + Stellar Testnet verification + TypeScript SDK + Go reconciliation API)
- [ ] Install the **Drips Wave GitHub App** on `Sorobo-Gate` and apply `Sorobo-Gate/curagrant` via **Maintainers → Orgs and Repos** (do this once the MVP web portal & initial Wave issues are live)

## 2. Real Soroban Smart Contract & Testnet Proof
- [x] Production-structured Rust + Soroban smart contract in `contracts/grant-escrow/`
- [x] Unit, authorization, and financial invariant tests (`10/10` passing in CI)
- [x] Release WASM artifact built (`14.4 KB` optimized) and baselined in [docs/gas-benchmarks.md](gas-benchmarks.md)
- [x] Deployed & verified end-to-end on **Stellar Testnet** (`CAUMZGJKUGUMQ4O4YSKIRCV6FU23ABZZAJQTH3RDBN7U5SWVSLSAE332`) with Stellar Expert transaction links in [evidence/testnet-verified-2026-12-25.md](../evidence/testnet-verified-2026-12-25.md)

## 3. Full-Stack Architecture & Explicit Scope Boundaries
- [x] Typed TypeScript SDK (`packages/contract-client`) with ESM/CJS/DTS builds & Vitest suite (`8/8` passing)
- [x] Go Backend API + PostgreSQL schema (`services/api`) with RBAC, separation of duties, append-only integer ledger, Stellar Horizon reconciler, privacy-safe public transparency endpoint, and OpenAPI spec ([docs/openapi.yaml](openapi.yaml))
- [x] Next.js Web Portal & Freighter Wallet UI (`apps/web`) — Applicant Portal (`/apply`), Staff Governance Dashboard (`/dashboard`), Finance & Soroban Escrow Console (`/finance`), and Public Privacy-Safe Transparency Dashboard (`/transparency`)
- [x] Clear Testnet/privacy scope boundaries documented in [README.md](../README.md) and [SECURITY.md](../SECURITY.md)

## 4. CI/CD & Contributor Readiness
- [x] Automated GitHub Actions CI ([.github/workflows/ci.yml](../.github/workflows/ci.yml)) running Rust fmt/clippy/test/WASM, Go vet/test, TypeScript typecheck/test/build, and Gitleaks CLI secret scanning
- [x] [CONTRIBUTING.md](../CONTRIBUTING.md), [SECURITY.md](../SECURITY.md), [CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md), [Makefile](../Makefile), [docker-compose.yml](../docker-compose.yml), and [.env.example](../.env.example)
- [x] Drips Wave Issue Template ([.github/ISSUE_TEMPLATE/drips_wave_issue.md](../.github/ISSUE_TEMPLATE/drips_wave_issue.md)) and PR Template ([.github/pull_request_template.md](../.github/pull_request_template.md))
- [x] Author scoped starter GitHub Issues (`drips-wave` + complexity tiers Trivial/Medium/High with binary acceptance criteria) in [docs/WAVE_ISSUES.md](WAVE_ISSUES.md) and seeding script [scripts/seed-wave-issues.ps1](../scripts/seed-wave-issues.ps1)
- [x] Published starter Wave issues (`#11`, `#12`, `#13`) and all 15 labels to `Sorobo-Gate/curagrant`
- [x] Completed live Varial Wallet browser-extension E2E signing on `https://curagrant.vercel.app/finance` — verified tx [`b849f6b8...2d24f97a`](https://stellar.expert/explorer/testnet/tx/b849f6b888a5b4c101d28e03d9f1a60a2d233cc645d8d6d6358e52dc2d24f97a) recorded in [evidence/varial-verified-2026-12-30.md](../evidence/varial-verified-2026-12-30.md)
