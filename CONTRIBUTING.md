# Contributing to CuraGrant

Thank you for contributing to **CuraGrant**! We welcome contributions across our Soroban smart contracts, TypeScript SDK, Go backend API, Next.js frontend, and documentation.

## Workflow & Branching

1. Fork or clone the repository and branch off **`develop`** (not `main`):
   - `feat/<short-description>`
   - `fix/<short-description>`
   - `docs/<short-description>`
   - `chore/<short-description>`
2. Keep pull requests focused on a single issue.
3. Ensure all checks pass locally before opening a PR:
   ```bash
   make contracts-test
   make api-test
   npm run typecheck
   npm test
   ```

## Drips Stellar Wave Guidelines

Issues participating in **Drips Stellar Wave** are labeled `drips-wave` along with a domain label (`contracts`, `sdk`, `backend`, `frontend`, `docs`) and explicit **Acceptance Criteria**.

- Every PR must satisfy **all** acceptance criteria listed on the linked issue.
- Do **not** include personal identifiable information (PII), medical data, or secret keys in any contract storage, event, memo, log, or test fixture.
- All financial calculations must use **integer base units** (never floating-point arithmetic).
- Clearly label any mock or Testnet-only behavior; never represent unimplemented external integrations as production-ready.

## Code of Conduct

All contributors are expected to follow our [Code of Conduct](CODE_OF_CONDUCT.md).
