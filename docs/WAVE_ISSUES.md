# CuraGrant — 3 Starter Test Issues (Drips Stellar Wave Format)

Formatted identically to **`Sorobo-Gate/soroban-anchor-gate-app`** Drips Stellar Wave issues (`wave:*`, `drips-wave`, `Stellar Wave`, `test`, layer label, explicit Target Files, Acceptance Criteria, Verification commands, Out of Scope, and PR Git Hygiene).

Publish all labels (including PR Security Gate labels) and these 3 issues in one command via:
```powershell
gh auth login
pwsh scripts/seed-wave-issues.ps1
```

---

## Issue 1: `test(contracts): add unauthorized-caller panic tests for release_tranche, cancel_award, refund, and role rotation`
**Labels:** `wave:medium`, `drips-wave`, `Stellar Wave`, `test`, `contracts`

**Task Complexity & Points:** Medium (150 pts) — `wave:medium`  
**Target Architecture Layer:** Smart Contracts (`contracts/`)  
**Primary Affected Files:**
- `contracts/grant-escrow/src/test.rs`

**Suggested Branch Name:** `test/contracts-unauthorized-caller-panic-tests`

---

### 📖 Context & Background
The `grant-escrow` Soroban smart contract enforces strict role separation between `admin` and `finance_officer` across privileged state-mutating entrypoints.

**Current Architectural Situation:**
`contracts/grant-escrow/src/test.rs` currently verifies unauthorized-caller panics for `create_award` and `set_paused`, while `release_tranche`, `cancel_award`, `refund`, and `update_finance_officer` rely only on `env.mock_all_auths()` happy-path tests.

**Why This Matters & Operational Impact:**
Missing negative authorization tests risk accidental removal or weakening of `require_auth()` guards during future refactors, which could expose escrowed healthcare grant funds to unauthorized release or withdrawal.

**Target Resolution:**
Add deterministic `#[should_panic]` negative authorization tests using `env.set_auths(&[])` for all remaining privileged entrypoints without modifying contract runtime logic.

---

### 🛠️ What Needs to Be Done
Implement the required tests strictly within the target architecture boundary:

1. **Target Files & Locations:**
- `contracts/grant-escrow/src/test.rs`

2. **Core Technical Requirements:**
- [ ] Add `#[should_panic]` test verifying `release_tranche` panics when called without `finance_officer` authorization.
- [ ] Add `#[should_panic]` test verifying `cancel_award` panics when called without `admin` authorization.
- [ ] Add `#[should_panic]` test verifying `refund` panics when called without `admin` authorization.
- [ ] Add `#[should_panic]` test verifying `update_finance_officer` panics when called without `admin` authorization.

3. **Design & Implementation Guardrails:**
- Do not modify contract entrypoints or event schemas.
- Keep all test fixtures synthetic with zero PII.

---

### 🎯 Acceptance Criteria
- [ ] All 4 new `#[should_panic]` tests are implemented in `contracts/grant-escrow/src/test.rs`.
- [ ] `cargo fmt --manifest-path contracts/Cargo.toml -- --check` passes.
- [ ] `cargo clippy --manifest-path contracts/Cargo.toml --all-targets -- -D warnings` passes with zero warnings.
- [ ] `cargo test --manifest-path contracts/Cargo.toml` passes all 14+ tests.

---

### 🧪 How to Verify & Run Tests
```bash
cargo fmt --manifest-path contracts/Cargo.toml -- --check
cargo clippy --manifest-path contracts/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path contracts/Cargo.toml
```

---

### 🚫 Out of Scope
- Modifying `services/api/`, `packages/contract-client/`, or `apps/web/`.
- Modifying `.github/` workflows, `scripts/ci/` scripts, security gates, or repository policies.

---

### 📦 Submitting Your PR & Git Hygiene
- Branch off `develop` using `test/contracts-unauthorized-caller-panic-tests` (never `wave/`).
- Follow Conventional Commits: `test(contracts): add unauthorized-caller panic tests for privileged escrow methods`.
- Target branch must be `develop` (never `main`) and include `Closes #<issue>` in the PR description.

---
---

## Issue 2: `test(api): add concurrent budget reservation and privacy cohort threshold unit tests`
**Labels:** `wave:medium`, `drips-wave`, `Stellar Wave`, `test`, `backend`

**Task Complexity & Points:** Medium (150 pts) — `wave:medium`  
**Target Architecture Layer:** Go Backend API (`services/api/`)  
**Primary Affected Files:**
- `services/api/internal/store/memory_test.go`

**Suggested Branch Name:** `test/api-concurrent-budget-and-privacy-cohort`

---

### 📖 Context & Background
`services/api/internal/store/memory.go` enforces two critical GRANTSY PRD invariants: concurrency-safe atomic budget reservation (FR-17 / FR-18) and small-cohort privacy suppression on the public transparency endpoint (FR-39).

**Current Architectural Situation:**
End-to-end HTTP tests cover single-threaded award creation and suppressed cohorts (`awardCount < 3`), but there are no dedicated store-level unit tests exercising parallel goroutine reservations or the exact `awardCount == MinSuppressionCohort` unsuppression boundary.

**Why This Matters & Operational Impact:**
Race conditions during concurrent award creation could over-commit programme funds, and off-by-one errors in cohort suppression could either leak small-cohort data or permanently hide legitimate public aggregates.

**Target Resolution:**
Add focused unit and `-race` concurrency tests in `services/api/internal/store/memory_test.go`.

---

### 🛠️ What Needs to Be Done
1. **Target Files & Locations:**
- `services/api/internal/store/memory_test.go`

2. **Core Technical Requirements:**
- [ ] Add a concurrency test launching multiple goroutines calling `CreateAward` against a fixed programme budget and asserting total reserved awards never exceed `BudgetBaseUnits`.
- [ ] Add a privacy boundary test verifying `PublicTransparencySummaries()` sets `SuppressedForPrivacy = true` at `MinSuppressionCohort - 1` awards and `SuppressedForPrivacy = false` with non-nil `AwardCount` and verified tx hashes at `MinSuppressionCohort` awards.
- [ ] Add a negative test verifying `CreateDisbursement` rejects over-disbursement when an in-flight `PendingConfirmation` disbursement already reserves the remaining award balance.

---

### 🎯 Acceptance Criteria
- [ ] All 3 test cases are implemented in `services/api/internal/store/memory_test.go`.
- [ ] `cd services/api && go vet ./...` passes cleanly.
- [ ] `cd services/api && go test -race -v ./...` passes with zero data races.

---

### 🧪 How to Verify & Run Tests
```bash
cd services/api
go vet ./...
go test -race -v ./...
```

---

### 🚫 Out of Scope
- Modifying `contracts/`, `packages/contract-client/`, or `apps/web/`.
- Modifying `.github/` workflows, `scripts/ci/` scripts, security gates, or repository policies.

---

### 📦 Submitting Your PR & Git Hygiene
- Branch off `develop` using `test/api-concurrent-budget-and-privacy-cohort`.
- Follow Conventional Commits: `test(api): add concurrent budget reservation and privacy cohort threshold unit tests`.
- Target branch must be `develop` and include `Closes #<issue>` in the PR description.

---
---

## Issue 3: `test(web): add unit tests for Freighter wallet helpers and transparency API client`
**Labels:** `wave:trivial`, `drips-wave`, `Stellar Wave`, `good first issue`, `test`, `frontend`

**Task Complexity & Points:** Trivial (100 pts) — `wave:trivial`  
**Target Architecture Layer:** Frontend Web App (`apps/web/`)  
**Primary Affected Files:**
- `apps/web/src/lib/freighter.test.ts`
- `apps/web/src/lib/api.test.ts`

**Suggested Branch Name:** `test/web-freighter-and-api-client-unit-tests`

---

### 📖 Context & Background
`apps/web/src/lib/freighter.ts` and `apps/web/src/lib/api.ts` handle non-custodial Freighter wallet hand-off and communication with the Go `/api/v1` backend.

**Current Architectural Situation:**
`apps/web/src/lib/format.test.ts` currently covers formatting utilities, while `freighter.ts` and `api.ts` have no mocked unit tests verifying error handling when Freighter is not installed, access is denied, or the backend returns non-2xx responses.

**Why This Matters & Operational Impact:**
Clean, explicit error handling prevents silent failures during wallet connection or reconciliation and guarantees non-custodial UX messaging remains reliable across updates.

**Target Resolution:**
Add Vitest unit tests mocking `@stellar/freighter-api` and `globalThis.fetch` for both happy-path and error states.

---

### 🛠️ What Needs to Be Done
1. **Target Files & Locations:**
- `apps/web/src/lib/freighter.test.ts`
- `apps/web/src/lib/api.test.ts`

2. **Core Technical Requirements:**
- [ ] In `freighter.test.ts`, mock `@stellar/freighter-api` to test: extension not installed, user access error, valid Testnet wallet connection, and `signEscrowXdr` declined/success flows.
- [ ] In `api.test.ts`, mock `fetch` to test `fetchPublicTransparency` and `fetchApiHealth` for 200 JSON responses and non-2xx error throwing.

---

### 🎯 Acceptance Criteria
- [ ] `apps/web/src/lib/freighter.test.ts` and `apps/web/src/lib/api.test.ts` added with passing assertions.
- [ ] `npm run typecheck` passes with zero errors.
- [ ] `npm test` passes all tests in `@curagrant/web` and `@curagrant/contract-client`.
- [ ] `npm run build` succeeds cleanly.

---

### 🧪 How to Verify & Run Tests
```bash
npm run typecheck
npm test
npm run build
```

---

### 🚫 Out of Scope
- Modifying `contracts/`, `services/api/`, or `packages/contract-client/`.
- Modifying `.github/` workflows, `scripts/ci/` scripts, security gates, or repository policies.

---

### 📦 Submitting Your PR & Git Hygiene
- Branch off `develop` using `test/web-freighter-and-api-client-unit-tests`.
- Follow Conventional Commits: `test(web): add unit tests for Freighter wallet helpers and transparency API client`.
- Target branch must be `develop` and include `Closes #<issue>` in the PR description.
