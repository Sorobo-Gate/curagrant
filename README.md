<div align="center">

# CuraGrant (CuraGrant)

**Stellar-powered Healthcare Grant Management & Programmable Disbursement Platform**

[![CI](https://github.com/Sorobo-Gate/curagrant/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/Sorobo-Gate/curagrant/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live_Demo-curagrant.vercel.app-0B6E4F.svg)](https://curagrant.vercel.app)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
[![Stellar Testnet](https://img.shields.io/badge/Stellar-Testnet_Verified-08B5E5.svg)](https://stellar.expert/explorer/testnet/contract/CAUMZGJKUGUMQ4O4YSKIRCV6FU23ABZZAJQTH3RDBN7U5SWVSLSAE332)
[![Varial Verified](https://img.shields.io/badge/Varial-Verified_Onchain-582CD6.svg)](evidence/varial-verified-2026-12-30.md)
[![WASM](https://img.shields.io/badge/WASM-14.4%20KB-orange.svg)](docs/gas-benchmarks.md)

[Smart Contracts](contracts/grant-escrow/) • [Testnet Evidence](evidence/testnet-verified-2026-12-25.md) • [Roadmap](ROADMAP.md) • [Changelog](CHANGELOG.md) • [OpenAPI Spec](docs/openapi.yaml) • [Glossary](docs/GLOSSARY.md) • [Wave Checklist](docs/DRIPS_WAVE_CHECKLIST.md) • [Security](SECURITY.md)

</div>

---

## Overview

**CuraGrant** (implementing the CuraGrant PRD v1.1) helps healthcare-focused NGOs, foundations, and grant funders administer grant programmes, review eligibility, enforce multi-stage approval governance, and execute auditable, programmable disbursements on **Stellar** using **Soroban** smart contracts.

### Architectural Separation & Privacy Boundary
Healthcare grant applications contain sensitive personal and medical information. CuraGrant strictly separates private case management from public on-chain settlement:

- **Off-chain system of record (`services/api` + PostgreSQL + private object storage):** Stores applicant profiles, medical evidence, reviewer notes, approvals, separation-of-duties rules, and an append-only integer financial ledger.
- **On-chain programmable escrow (`contracts/grant-escrow` on Soroban):** Holds programme funds in an allowlisted asset (Testnet USDC proposed for pilot), enforces authorised roles, amount limits, one-time idempotent tranche releases, pause, and refund rules. **No PII, diagnoses, or medical records are ever written to the blockchain, contract events, or transaction memos.**
- **Non-custodial wallet hand-off (`apps/web` + `packages/contract-client`):** Users connect Freighter or another Stellar-compatible wallet. Private keys never touch CuraGrant servers.
- **Privacy-safe public transparency dashboard:** Publishes reconciled, aggregate programme-level funding and disbursement metrics linked to verifiable Stellar transaction references, with aggregation thresholds and anti-enumeration controls.

> **Important Scope Boundary:** CuraGrant is a grant-administration and payment-coordination platform—not a bank, healthcare provider, insurer, or licensed payment custodian. All MVP deployments run on **Stellar Testnet** with non-redeemable test assets and synthetic data until independent legal, privacy, security, and operational reviews are completed.

---

## Repository Structure

```text
curagrant/
├── contracts/
│   └── grant-escrow/         # Rust + Soroban escrow smart contract & invariant tests
├── packages/
│   └── contract-client/      # Typed TypeScript SDK, integer base-unit math & validation
├── services/
│   └── api/                  # Go REST API, RBAC, append-only ledger & Stellar reconciliation
├── apps/
│   └── web/                  # Next.js + React + TypeScript web portal & Freighter integration
├── docs/                     # Sprint plan, architecture, OpenAPI spec & gas benchmarks
├── evidence/                 # Stellar Testnet contract verification & transaction evidence
├── .github/                  # CI workflows, issue templates & PR templates
├── docker-compose.yml        # Local PostgreSQL & MinIO object storage
└── Makefile                  # Unified developer commands
```

---

## Quick Start

### Prerequisites
- **Node.js** `>= 20` and **npm** `>= 10`
- **Rust** + **Cargo** with `wasm32v1-none` target
- **Stellar CLI** (`stellar`)
- **Go** `>= 1.23`
- **Docker** (for local PostgreSQL & MinIO)

### Setup
```bash
cp .env.example .env
make setup
make up
```

### Run Tests
```bash
make contracts-test   # Rust Soroban contract tests
make api-test         # Go backend tests
npm test              # TypeScript SDK & web tests
```

---

## Contributing & Drips Stellar Wave

CuraGrant is built as an open-source public good designed for community collaboration, including participation in the **Drips Stellar Wave** program.
- Track maintainer acceptance readiness in [docs/DRIPS_WAVE_CHECKLIST.md](docs/DRIPS_WAVE_CHECKLIST.md) and the active Dec 24 – Jan 4 roadmap in [docs/SPRINT_PLAN.md](docs/SPRINT_PLAN.md).
- Read [CONTRIBUTING.md](CONTRIBUTING.md) for branching, commit conventions, and acceptance-criteria guidelines.
- Inspect the REST API contract in [docs/openapi.yaml](docs/openapi.yaml) and the Soroban escrow spec in [docs/contracts/grant-escrow.md](docs/contracts/grant-escrow.md).
- Check open issues tagged `drips-wave` and `good first issue` (starter issue specs in [docs/WAVE_ISSUES.md](docs/WAVE_ISSUES.md)).
- **Testnet Verification Proof:** Both CLI contract lifecycle ([evidence/testnet-verified-2026-12-25.md](evidence/testnet-verified-2026-12-25.md)) and live **Varial Wallet** browser-extension signing on `curagrant.vercel.app/finance` ([evidence/varial-verified-2026-12-30.md](evidence/varial-verified-2026-12-30.md)) are verified on Stellar Testnet.
- Review [SECURITY.md](SECURITY.md) before reporting vulnerabilities.

## Current Sprint Status (Dec 24, 2026 – Jan 4, 2027)

| Component | Status | Verification |
| :--- | :--- | :--- |
| **Soroban Contract (`contracts/grant-escrow`)** | Deployed on Stellar Testnet (`CAUMZGJK...SLSAE332`) | 10/10 Rust tests passing, `14.4 KB` optimized WASM |
| **TypeScript SDK (`packages/contract-client`)** | Implemented (ESM + CJS + DTS) | 8/8 Vitest unit tests passing |
| **Go Backend API (`services/api`)** | Implemented (Auth, Org RBAC, SoD, Ledger, Reconciler, Public Transparency) | Go `vet` + `-race` integration tests passing |
| **Next.js Web App (`apps/web`)** | Implemented (Applicant Portal, Staff Governance, Finance/Freighter Escrow, Public Transparency) | TypeScript typecheck, Vitest & `next build` passing |

## License

Licensed under the [Apache License 2.0](LICENSE).
