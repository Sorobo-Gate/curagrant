# Seeds Drips Stellar Wave labels, PR Security Gate labels, and 3 test issues on Sorobo-Gate/curagrant.
# Matches Sorobo-Gate/soroban-anchor-gate-app issue format and label conventions.
# Prerequisite: run `gh auth login` first.

$ErrorActionPreference = "Stop"
$repo = "Sorobo-Gate/curagrant"

Write-Host "Ensuring labels exist on $repo..."
$labels = @(
  @{ name = "drips-wave"; color = "582CD6"; desc = "Scoped issue eligible for Drips Stellar Wave" },
  @{ name = "Stellar Wave"; color = "08B5E5"; desc = "Stellar Wave program sprint issue" },
  @{ name = "wave:trivial"; color = "10B981"; desc = "Trivial complexity (100 pts)" },
  @{ name = "wave:medium"; color = "F59E0B"; desc = "Medium complexity (150 pts)" },
  @{ name = "wave:high"; color = "EF4444"; desc = "High complexity (200 pts)" },
  @{ name = "test"; color = "6366F1"; desc = "Automated tests and verification" },
  @{ name = "contracts"; color = "F97316"; desc = "Rust / Soroban smart contracts" },
  @{ name = "backend"; color = "00ADD8"; desc = "Go REST API & PostgreSQL" },
  @{ name = "frontend"; color = "0B6E4F"; desc = "Next.js web portal & Freighter UI" },
  @{ name = "sdk"; color = "0284C7"; desc = "TypeScript contract-client SDK" },
  @{ name = "security-passed"; color = "16A34A"; desc = "PR Security Gate & CI passed" },
  @{ name = "needs-compliance"; color = "D97706"; desc = "PR missing linked issue or out-of-scope files" },
  @{ name = "needs-security-fix"; color = "DC2626"; desc = "PR flagged by security or secret scanner" },
  @{ name = "needs-ci-fix"; color = "E11D48"; desc = "PR has failing CI checks" },
  @{ name = "ci-pending"; color = "64748B"; desc = "PR waiting for CI completion" }
)

foreach ($l in $labels) {
  gh label create $l.name --repo $repo --color $l.color --description $l.desc --force 2>$null
}

Write-Host "Creating 3 Drips Stellar Wave test issues..."

gh issue create --repo $repo `
  --title "test(contracts): add unauthorized-caller panic tests for release_tranche, cancel_award, refund, and role rotation" `
  --label "wave:medium,drips-wave,Stellar Wave,test,contracts" `
  --body @"
**Task Complexity & Points:** Medium (150 pts) — \`wave:medium\`
**Target Architecture Layer:** Smart Contracts (\`contracts/\`)
**Primary Affected Files:**
- \`contracts/grant-escrow/src/test.rs\`
**Suggested Branch Name:** \`test/contracts-unauthorized-caller-panic-tests\`

---

### 📖 Context & Background
The \`grant-escrow\` Soroban smart contract enforces strict role separation between \`admin\` and \`finance_officer\` across privileged state-mutating entrypoints.

**Current Architectural Situation:**
\`contracts/grant-escrow/src/test.rs\` verifies unauthorized-caller panics for \`create_award\` and \`set_paused\`, while \`release_tranche\`, \`cancel_award\`, \`refund\`, and \`update_finance_officer\` currently only have \`env.mock_all_auths()\` happy-path coverage.

**Target Resolution:**
Add deterministic \`#[should_panic]\` negative authorization tests using \`env.set_auths(&[])\` for all remaining privileged entrypoints.

---

### 🎯 Acceptance Criteria
- [ ] Add \`#[should_panic]\` tests for unauthorized \`release_tranche\`, \`cancel_award\`, \`refund\`, and \`update_finance_officer\`.
- [ ] \`cargo fmt --manifest-path contracts/Cargo.toml -- --check\` passes.
- [ ] \`cargo clippy --manifest-path contracts/Cargo.toml --all-targets -- -D warnings\` passes with zero warnings.
- [ ] \`cargo test --manifest-path contracts/Cargo.toml\` passes all tests.

---

### 🧪 How to Verify & Run Tests
\`\`\`bash
cargo fmt --manifest-path contracts/Cargo.toml -- --check
cargo clippy --manifest-path contracts/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path contracts/Cargo.toml
\`\`\`

---

### 🚫 Out of Scope
- Modifying \`services/api/\`, \`packages/contract-client/\`, \`apps/web/\`, \`.github/\`, or \`scripts/ci/\`.

---

### 📦 Submitting Your PR & Git Hygiene
- Branch off \`develop\` using \`test/contracts-unauthorized-caller-panic-tests\`.
- Target branch must be \`develop\` (never \`main\`) and include \`Closes #<issue>\` in the PR description.
"@

gh issue create --repo $repo `
  --title "test(api): add concurrent budget reservation and privacy cohort threshold unit tests" `
  --label "wave:medium,drips-wave,Stellar Wave,test,backend" `
  --body @"
**Task Complexity & Points:** Medium (150 pts) — \`wave:medium\`
**Target Architecture Layer:** Go Backend API (\`services/api/\`)
**Primary Affected Files:**
- \`services/api/internal/store/memory_test.go\`
**Suggested Branch Name:** \`test/api-concurrent-budget-and-privacy-cohort\`

---

### 📖 Context & Background
\`services/api/internal/store/memory.go\` enforces concurrency-safe atomic budget reservation (FR-17/18) and small-cohort privacy suppression on \`PublicTransparencySummaries\` (FR-39).

**Target Resolution:**
Add focused store unit and \`-race\` concurrency tests in \`services/api/internal/store/memory_test.go\`.

---

### 🎯 Acceptance Criteria
- [ ] Add parallel goroutine test verifying concurrent \`CreateAward\` calls never exceed \`BudgetBaseUnits\`.
- [ ] Add privacy boundary test verifying suppression at \`MinSuppressionCohort - 1\` and unsuppression at \`MinSuppressionCohort\`.
- [ ] Add test verifying \`CreateDisbursement\` rejects over-disbursement while an in-flight \`PendingConfirmation\` disbursement exists.
- [ ] \`cd services/api && go vet ./... && go test -race -v ./...\` passes with zero races.

---

### 🧪 How to Verify & Run Tests
\`\`\`bash
cd services/api
go vet ./...
go test -race -v ./...
\`\`\`

---

### 🚫 Out of Scope
- Modifying \`contracts/\`, \`packages/contract-client/\`, \`apps/web/\`, \`.github/\`, or \`scripts/ci/\`.

---

### 📦 Submitting Your PR & Git Hygiene
- Branch off \`develop\` using \`test/api-concurrent-budget-and-privacy-cohort\`.
- Target branch must be \`develop\` (never \`main\`) and include \`Closes #<issue>\` in the PR description.
"@

gh issue create --repo $repo `
  --title "test(web): add unit tests for Freighter wallet helpers and transparency API client" `
  --label "wave:trivial,drips-wave,Stellar Wave,good first issue,test,frontend" `
  --body @"
**Task Complexity & Points:** Trivial (100 pts) — \`wave:trivial\`
**Target Architecture Layer:** Frontend Web App (\`apps/web/\`)
**Primary Affected Files:**
- \`apps/web/src/lib/freighter.test.ts\`
- \`apps/web/src/lib/api.test.ts\`
**Suggested Branch Name:** \`test/web-freighter-and-api-client-unit-tests\`

---

### 📖 Context & Background
\`apps/web/src/lib/freighter.ts\` and \`apps/web/src/lib/api.ts\` handle non-custodial Freighter wallet hand-off and communication with the Go \`/api/v1\` backend.

**Target Resolution:**
Add Vitest unit tests mocking \`@stellar/freighter-api\` and \`globalThis.fetch\` for both happy-path and error states.

---

### 🎯 Acceptance Criteria
- [ ] Add \`apps/web/src/lib/freighter.test.ts\` covering extension missing, access error, valid Testnet connect, and \`signEscrowXdr\` success/decline.
- [ ] Add \`apps/web/src/lib/api.test.ts\` covering 200 JSON responses and non-2xx error handling for \`fetchPublicTransparency\` and \`fetchApiHealth\`.
- [ ] \`npm run typecheck && npm test && npm run build\` passes cleanly.

---

### 🧪 How to Verify & Run Tests
\`\`\`bash
npm run typecheck
npm test
npm run build
\`\`\`

---

### 🚫 Out of Scope
- Modifying \`contracts/\`, \`services/api/\`, \`packages/contract-client/\`, \`.github/\`, or \`scripts/ci/\`.

---

### 📦 Submitting Your PR & Git Hygiene
- Branch off \`develop\` using \`test/web-freighter-and-api-client-unit-tests\`.
- Target branch must be \`develop\` (never \`main\`) and include \`Closes #<issue>\` in the PR description.
"@

Write-Host "Done! All labels and 3 Drips Stellar Wave test issues created on $repo."
