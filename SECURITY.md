# Security Policy

## Scope & Testnet Status

CuraGrant is currently in active **Stellar Testnet MVP** development. Smart contracts, APIs, and wallet flows have **not** yet undergone an independent third-party security audit and must **not** be used with real funds or real patient/medical data on Stellar Mainnet.

## Core Security & Privacy Invariants

1. **No PII or medical data on-chain:** Beneficiary identities, diagnoses, contact details, and medical documents are strictly off-chain.
2. **Non-custodial wallet boundary:** CuraGrant never collects, stores, or transmits user private keys or seed phrases.
3. **Integer-only money arithmetic:** All balances, budgets, and disbursements use exact integer base units.
4. **Idempotent, one-time releases:** Disbursement instructions require unique idempotency references and cannot execute more than once.
5. **Reconcile before retry:** Network submission timeouts are treated as `Unknown`/`Pending reconciliation`, never blindly retried.
6. **Secret hygiene:** Never commit `.env` files, Stellar secret seeds (`S...`), or API credentials. Secret scanning runs automatically in CI via Gitleaks.

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.
Instead, use GitHub's private **Security Advisories** feature on `Sorobo-Gate/curagrant` (or contact the maintainers privately) with:
- A clear description of the vulnerability and affected component (`contracts`, `api`, `sdk`, `web`)
- Steps to reproduce or proof-of-concept
- Potential impact and suggested remediation

We aim to acknowledge reports within 48 hours.
