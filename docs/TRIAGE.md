# Maintainer Issue & PR Triage Guide (Drips Stellar Wave)

Operational playbook for triaging issues, assigning contributors, and reviewing pull requests during active 7-day **Drips Stellar Wave** sprints.

## 1. Before Each Wave Starts
1. Review open unresolved issues from the previous Wave — remove stale issues from the Drips Wave Program so they do not consume the organization's shared points budget.
2. Add scoped issues via **Drips Wave → Maintainers → Issues → Add to Wave** (preferred over GitHub labels alone, because adding via GitHub label defaults complexity to `Trivial / 100 pts`).
3. Verify each issue has:
   - Explicit complexity tier (`wave:trivial` 100 pts, `wave:medium` 150 pts, `wave:high` 200 pts)
   - Clear **Target Files & Locations** and **Out of Scope** boundaries (enforced automatically by `scripts/ci/issue_compliance.js`)
   - Binary, locally runnable **Acceptance Criteria**

## 2. Daily During an Active Wave (7 Days)
- **Applications:** Review contributor applications daily in the Drips dashboard and assign 1 contributor per issue to avoid duplicate work or bottlenecks.
- **PR Review Checklist:**
  1. Confirm the sticky **🛡️ CuraGrant PR Gate Status** comment shows:
     - `📋 Issue Compliance & Scope`: Passed
     - `🔬 Malware & Secret Scan`: Passed
     - All 4 `CI` jobs (`Soroban Contracts`, `Backend API`, `SDK & Web App`, `Secret Scan`): Passed
  2. Verify zero PII/medical data enters contract storage, events, logs, or `/api/v1/public/transparency`.
  3. Verify all monetary math uses integer base units (no floating-point arithmetic).
  4. Merge to `develop` before the Wave deadline and mark the issue **Resolved** in Drips Wave.

## 3. Post-Wave (Within 7 Days)
- Issue **Compliments** in the Drips Wave app for high-quality contributor PRs.
- Promote verified `develop` milestones to `main` via a Release Sync PR to trigger automated SemVer tagging and GitHub Release publishing (`.github/workflows/release.yml`).
