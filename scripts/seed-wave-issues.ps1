# Seeds the 4 starter Drips Stellar Wave labels and issues on Sorobo-Gate/curagrant.
# Prerequisite: run `gh auth login` first.

$ErrorActionPreference = "Stop"
$repo = "Sorobo-Gate/curagrant"

Write-Host "Ensuring labels exist on $repo..."
$labels = @(
  @{ name = "drips-wave"; color = "582CD6"; desc = "Scoped issue eligible for Drips Stellar Wave" },
  @{ name = "contracts"; color = "F97316"; desc = "Rust / Soroban smart contracts" },
  @{ name = "rust"; color = "DEA584"; desc = "Rust codebase" },
  @{ name = "sdk"; color = "08B5E5"; desc = "TypeScript contract-client SDK" },
  @{ name = "backend"; color = "00ADD8"; desc = "Go REST API & PostgreSQL" },
  @{ name = "go"; color = "00ADD8"; desc = "Go codebase" },
  @{ name = "frontend"; color = "0B6E4F"; desc = "Next.js web portal & Freighter UI" }
)

foreach ($l in $labels) {
  gh label create $l.name --repo $repo --color $l.color --description $l.desc --force 2>$null
}

Write-Host "Creating 4 Drips Stellar Wave issues..."

gh issue create --repo $repo `
  --title "[Wave] Add Freighter Testnet E2E verification walkthrough and signed tx evidence" `
  --label "drips-wave,good first issue,docs,frontend" `
  --body @"
## Summary
Document and execute a reproducible end-to-end **Freighter browser extension** verification walkthrough against the deployed Stellar Testnet \`grant-escrow\` contract (\`CAUMZGJKUGUMQ4O4YSKIRCV6FU23ABZZAJQTH3RDBN7U5SWVSLSAE332\`) on \`apps/web\` (\`/finance\`), recording the verified on-chain transaction proof in \`evidence/\`.

**Complexity Tier:** Trivial (100 pts)

## Acceptance Criteria
- [ ] Add \`docs/FREIGHTER_TESTNET_GUIDE.md\` covering Freighter Testnet setup, Friendbot funding, connecting via \`/finance\`, and signing a Testnet transaction.
- [ ] Verify \`/finance\` displays the shortened connected public key, Testnet network badge, and live \`get_balances()\` RPC values without console errors.
- [ ] Record a verified Freighter-signed Stellar Testnet transaction hash and Stellar Expert link in \`evidence/freighter-verified.md\`.
- [ ] No private keys, seed phrases, or PII included in docs, logs, or screenshots.

## Out of Scope
- Mainnet deployment or non-Freighter wallet adapters.
"@

gh issue create --repo $repo `
  --title "[Wave] Expand grant-escrow unauthorized-caller tests and add get_award_remaining view" `
  --label "drips-wave,contracts,rust" `
  --body @"
## Summary
Add a read-only \`get_award_remaining(award_id) -> Result<i128, EscrowError>\` helper to \`contracts/grant-escrow\` and expand strict non-mocked authorization tests (\`env.set_auths(&[])\`) across all privileged mutating methods.

**Complexity Tier:** Medium (150 pts)

## Acceptance Criteria
- [ ] Implement \`get_award_remaining(env, award_id)\` returning \`award.total_amount - award.released_amount\` for active awards and \`0\` for completed/cancelled awards (or \`AwardNotFound\`).
- [ ] Add \`#[should_panic]\` unauthorized-caller tests covering \`release_tranche\`, \`cancel_award\`, \`refund\`, and \`update_finance_officer\`.
- [ ] \`cargo fmt --manifest-path contracts/Cargo.toml -- --check\` and \`cargo clippy --manifest-path contracts/Cargo.toml --all-targets -- -D warnings\` pass with zero warnings.
- [ ] \`cargo test --manifest-path contracts/Cargo.toml\` passes all tests and optimized WASM stays under 32 KB.

## Out of Scope
- Changing existing event schemas or storage key layouts.
"@

gh issue create --repo $repo `
  --title "[Wave] Wire Applicant Portal, Staff Dashboard, and Finance Console to live Go API and Soroban RPC submission" `
  --label "drips-wave,frontend,sdk" `
  --body @"
## Summary
Connect \`apps/web\` (\`/apply\`, \`/dashboard\`, \`/finance\`) to the live Go \`/api/v1\` endpoints and submit Freighter-signed XDRs to Stellar Testnet Soroban RPC with explicit \`Pending Confirmation\` / \`Unknown — Reconciliation Required\` state handling.

**Complexity Tier:** Medium (150 pts)

## Acceptance Criteria
- [ ] \`/apply\` submits validated applications to \`POST /api/v1/programmes/{progId}/applications\` and renders returned \`reference_code\` and validation errors cleanly.
- [ ] \`/dashboard\` loads applications from \`GET /api/v1/orgs/{orgId}/applications\` and submits Approver decisions via \`POST /api/v1/orgs/{orgId}/applications/{appId}/decision\`, surfacing \`403\` Separation-of-Duties errors cleanly.
- [ ] \`/finance\` submits Freighter-signed XDR via \`@stellar/stellar-sdk\` \`rpc.Server.sendTransaction\`, records the tx hash via \`POST /api/v1/orgs/{orgId}/disbursements\`, and reconciles without blind retries on timeout.
- [ ] \`npm run typecheck\`, \`npm test\`, and \`npm run build\` pass in CI with unit tests for API error handling.

## Out of Scope
- Mainnet asset configuration or SMS/email provider integrations.
"@

gh issue create --repo $repo `
  --title "[Wave] Implement PostgreSQL-backed PostgresStore with atomic FOR UPDATE budget reservation" `
  --label "drips-wave,backend,go" `
  --body @"
## Summary
Extract a repository \`Store\` interface in \`services/api/internal/store\` and implement \`PostgresStore\` backed by \`pgxpool\` and \`services/api/migrations/001_initial_schema.sql\`, preserving all financial, RBAC, separation-of-duties, idempotency, and privacy-suppression invariants.

**Complexity Tier:** High (200 pts)

## Acceptance Criteria
- [ ] Define a \`Store\` interface implemented by both \`MemoryStore\` and \`PostgresStore\`.
- [ ] \`PostgresStore.CreateAward\` executes inside a locked PostgreSQL transaction (\`SELECT ... FOR UPDATE\` on the programme row) so concurrent award creations cannot over-commit \`budget_base_units\`.
- [ ] \`PostgresStore.CreateDisbursement\` enforces \`UNIQUE (idempotency_key)\` and maps conflicts to \`store.ErrDuplicateIdempotencyKey\` (\`409 Conflict\`).
- [ ] \`PostgresStore.PublicTransparencySummaries\` queries only allowlisted aggregate columns and enforces \`min_suppression_cohort\` suppression.
- [ ] Add integration tests runnable against \`docker compose up -d postgres\` and ensure \`go vet ./...\` and \`go test -race ./...\` pass in CI.

## Out of Scope
- External object storage (MinIO/S3) presigned URL evidence uploads.
"@

Write-Host "Done! 4 Drips Stellar Wave issues created on $repo."
