# CuraGrant Engineering Glossary

Shared terminology across the Soroban smart contracts (`contracts/`), TypeScript SDK (`packages/contract-client/`), Go backend (`services/api/`), and Next.js web portal (`apps/web/`).

| Term | Definition |
| :--- | :--- |
| **Base Units** | Exact integer representation of token amounts (`i128` in Soroban, `int64`/`BIGINT` in Go/PostgreSQL, `bigint` in TypeScript). Stellar assets use 7 decimal places (`1.0000000` = `10_000_000` base units). Floating-point arithmetic is strictly prohibited. |
| **Programme** | A healthcare grant initiative configured by an Organisation with a fixed budget, max award cap, allowlisted Stellar asset, and lifecycle state (`draft`, `published`, `paused`, `closed`, `archived`). |
| **Opaque Identifier (`BytesN<32>`)** | A 32-byte SHA-256 commitment (`programme_id`, `award_id`, `release_id`, `condition_hash`, `reason_hash`) linking off-chain records to on-chain Soroban actions without ever storing PII or medical details on the ledger. |
| **Separation of Duties (SoD)** | Governance invariant preventing an applicant, assisting case worker, or reviewer from approving the same grant application. Enforced both in the Go backend and via separate `admin` vs. `finance_officer` roles on-chain. |
| **Atomic Budget Reservation** | Reserving an approved award's `amount_base_units` against the programme's remaining unallocated budget so concurrent approvals cannot over-commit funds. |
| **Idempotency Key (`release_id`)** | Globally unique 32-byte key recorded on-chain and in PostgreSQL prior to payout so retries or duplicate callbacks can never release the same grant tranche twice. |
| **Unknown / Reconciliation Required** | Mandatory state assigned when a Stellar submission times out or Horizon/RPC is unreachable. Funds remain reserved and retries are blocked until an authoritative network check confirms success or definitive failure. |
| **Cohort Privacy Suppression** | Privacy safeguard on `/api/v1/public/transparency` that withholds award counts and per-award transaction hashes whenever active awards fall below `min_suppression_cohort` (default `3`). |
| **Non-Custodial Hand-Off** | Architecture where users sign Stellar transactions in their own wallet (e.g. Freighter); CuraGrant never collects, stores, or transmits seed phrases or private keys. |
