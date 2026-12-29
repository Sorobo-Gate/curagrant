# CuraGrant — Starter Drips Stellar Wave Issues (4 Scoped Tasks)

These 4 issues are scoped for **Drips Stellar Wave** with explicit complexity tiers, domain labels, and binary acceptance criteria. You can publish them directly to GitHub via [`scripts/seed-wave-issues.ps1`](../scripts/seed-wave-issues.ps1) (after `gh auth login`) or copy each block into GitHub Issues.

---

## Issue 1 — `[Wave] Add Freighter Testnet E2E verification walkthrough and signed tx evidence`
- **Labels:** `drips-wave`, `good first issue`, `docs`, `frontend`
- **Complexity Tier:** Trivial (100 pts)

### Summary
Document and execute a reproducible end-to-end **Freighter browser extension** verification walkthrough against the deployed Stellar Testnet `grant-escrow` contract (`CAUMZGJKUGUMQ4O4YSKIRCV6FU23ABZZAJQTH3RDBN7U5SWVSLSAE332`) on `apps/web` (`/finance`), recording the verified on-chain transaction proof in `evidence/`.

### Acceptance Criteria
- [ ] Add `docs/FREIGHTER_TESTNET_GUIDE.md` covering Freighter Testnet setup, Friendbot funding, connecting via `/finance`, and signing a Testnet transaction.
- [ ] Verify `/finance` displays the shortened connected public key, Testnet network badge, and live `get_balances()` RPC values without console errors.
- [ ] Record a verified Freighter-signed Stellar Testnet transaction hash and Stellar Expert link in `evidence/freighter-verified.md`.
- [ ] No private keys, seed phrases, or PII included in docs, logs, or screenshots.

### Out of Scope
- Mainnet deployment or non-Freighter wallet adapters.

---

## Issue 2 — `[Wave] Expand grant-escrow unauthorized-caller tests and add get_award_remaining view`
- **Labels:** `drips-wave`, `contracts`, `rust`
- **Complexity Tier:** Medium (150 pts)

### Summary
Add a read-only `get_award_remaining(award_id) -> Result<i128, EscrowError>` helper to `contracts/grant-escrow` and expand strict non-mocked authorization tests (`env.set_auths(&[])`) across all privileged mutating methods.

### Acceptance Criteria
- [ ] Implement `get_award_remaining(env, award_id)` returning `award.total_amount - award.released_amount` for active awards and `0` for completed/cancelled awards (or `AwardNotFound`).
- [ ] Add `#[should_panic]` unauthorized-caller tests covering `release_tranche`, `cancel_award`, `refund`, and `update_finance_officer`.
- [ ] `cargo fmt --manifest-path contracts/Cargo.toml -- --check` and `cargo clippy --manifest-path contracts/Cargo.toml --all-targets -- -D warnings` pass with zero warnings.
- [ ] `cargo test --manifest-path contracts/Cargo.toml` passes all existing and new tests, and `stellar contract build` stays under `32 KB` optimized WASM.

### Out of Scope
- Changing existing event schemas or storage key layouts.

---

## Issue 3 — `[Wave] Wire Applicant Portal, Staff Dashboard, and Finance Console to live Go API and Soroban RPC submission`
- **Labels:** `drips-wave`, `frontend`, `sdk`
- **Complexity Tier:** Medium (150 pts)

### Summary
Connect `apps/web` (`/apply`, `/dashboard`, `/finance`) to the live Go `/api/v1` endpoints (`POST /api/v1/programmes/{progId}/applications`, `POST /api/v1/orgs/{orgId}/applications/{appId}/decision`, `POST /api/v1/orgs/{orgId}/disbursements`) and submit Freighter-signed XDRs to Stellar Testnet Soroban RPC with explicit `Pending Confirmation` / `Unknown — Reconciliation Required` state handling.

### Acceptance Criteria
- [ ] `/apply` submits validated applications to `/api/v1/programmes/{progId}/applications` when authenticated and surfaces server-returned `reference_code` and validation errors cleanly.
- [ ] `/dashboard` loads organisation applications from `/api/v1/orgs/{orgId}/applications` and persists Approver decisions via `/api/v1/orgs/{orgId}/applications/{appId}/decision`, surfacing `403` Separation-of-Duties errors cleanly.
- [ ] `/finance` submits Freighter-signed XDR via `@stellar/stellar-sdk` `rpc.Server.sendTransaction`, records the transaction hash with `/api/v1/orgs/{orgId}/disbursements`, and calls `/reconcile` without blind retries on timeout.
- [ ] `npm run typecheck`, `npm test`, and `npm run build` pass in CI with added unit tests for API client error handling.

### Out of Scope
- Mainnet asset configuration or SMS/email provider integrations.

---

## Issue 4 — `[Wave] Implement PostgreSQL-backed PostgresStore with atomic FOR UPDATE budget reservation`
- **Labels:** `drips-wave`, `backend`, `go`
- **Complexity Tier:** High (200 pts)

### Summary
Extract a repository `Store` interface in `services/api/internal/store` and implement `PostgresStore` backed by `pgxpool` and `services/api/migrations/001_initial_schema.sql`, preserving all financial, RBAC, separation-of-duties, idempotency, and privacy-suppression invariants.

### Acceptance Criteria
- [ ] Define a `Store` interface implemented by both `MemoryStore` and `PostgresStore`.
- [ ] `PostgresStore.CreateAward` executes inside a serializable/locked PostgreSQL transaction (`SELECT ... FOR UPDATE` on the programme row) so concurrent award creations cannot over-commit `budget_base_units`.
- [ ] `PostgresStore.CreateDisbursement` enforces the `UNIQUE (idempotency_key)` constraint and maps conflicts to `store.ErrDuplicateIdempotencyKey` (`409 Conflict`).
- [ ] `PostgresStore.PublicTransparencySummaries` queries only allowlisted aggregate columns and enforces `min_suppression_cohort` suppression.
- [ ] Add integration tests runnable against `docker compose up -d postgres` and ensure `go vet ./...` and `go test -race ./...` pass in CI.

### Out of Scope
- External object storage (MinIO/S3) presigned URL evidence uploads (tracked separately).
