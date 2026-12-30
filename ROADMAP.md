# CuraGrant Project Roadmap

*Last verified: 2026-12-30 against branch `develop`.*

## ✅ Shipped (Testnet MVP v0.1.0)

| Feature | Where it lives |
| :--- | :--- |
| Soroban multi-tranche grant escrow contract | `contracts/grant-escrow/` (`14.4 KB` optimized WASM, 10 Rust tests, verified live on Stellar Testnet `CAUMZGJK...SLSAE332`) |
| Typed TypeScript contract client SDK | `packages/contract-client/` (ESM + CJS + DTS, integer base-unit math, opaque 32-byte ID helpers, 8 Vitest tests) |
| Go v1 REST API & PostgreSQL schema | `services/api/` (auth/sessions, tenant RBAC, maker/checker separation of duties, append-only ledger, Stellar Horizon reconciler, privacy-safe public transparency endpoint) |
| Next.js 16 web portal & Freighter hand-off | `apps/web/` (Applicant Portal `/apply`, Staff Governance `/dashboard`, Finance & Escrow `/finance`, Public Transparency `/transparency`) |
| Automated CI, PR Security Gate & SemVer Release | `.github/workflows/ci.yml`, `pr-security-gate.yml`, `pr-ci-sync.yml`, `release.yml`, `scripts/ci/` |

## 🔜 Next — Active Drips Stellar Wave Sprint

- **PostgreSQL `PostgresStore` implementation:** Extract a `Store` interface in `services/api/internal/store` with transactional `SELECT ... FOR UPDATE` budget reservations and integration tests.
- **Live Frontend ↔ Go API ↔ Soroban RPC wiring:** Connect `/apply`, `/dashboard`, and `/finance` forms directly to `/api/v1` and live Soroban RPC transaction submission.
- **Freighter browser-extension E2E verification:** Record live Freighter-signed Stellar Testnet evidence in `evidence/freighter-verified.md` (tracked in Issue `#13` / Wave backlog).
- **Expanded invariant & negative-auth tests:** Cover all remaining privileged contract entrypoints (`#11`) and concurrent budget/cohort boundaries (`#12`).

## 📅 Later — Post-v1 Expansion

- Provider-directed disbursements to verified clinics, pharmacies, and healthcare merchants
- Pluggable beneficiary identity-verification adapters (with documented manual-review fallback)
- Encrypted private document storage presigned upload/download flows (MinIO / S3) with malware scanning
- SMS / low-bandwidth applicant notifications and multilingual support
- Independent smart contract security audit and jurisdiction-specific legal/compliance sign-off prior to Stellar Mainnet launch

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for versioned release notes.
