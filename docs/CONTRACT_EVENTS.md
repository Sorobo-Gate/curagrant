# Soroban Contract Events Reference (`grant-escrow`)

Canonical event shapes emitted by `contracts/grant-escrow/src/events.rs` for off-chain indexers, reconciliation workers, and public transparency verification.

> **Privacy Invariant:** Every event emits **only** opaque 32-byte identifiers (`BytesN<32>`), wallet/contract `Address`es, integer base-unit amounts (`i128`), and numeric/boolean parameters. Zero personal or medical data is ever published.

| Event Topic Tuple | Payload Tuple | Emitted By | Purpose |
| :--- | :--- | :--- | :--- |
| `("init", programme_id)` | `(admin, token)` | `initialize` | Records escrow initialization and allowlisted SAC token. |
| `("funded", programme_id)` | `(funder, amount, unallocated_balance)` | `fund` | Tracks on-chain escrow funding for ledger reconciliation. |
| `("award_new", programme_id, award_id)` | `(recipient, total_amount, tranche_count, deadline)` | `create_award` | Confirms atomic budget reservation for an approved award. |
| `("released", programme_id, award_id)` | `(release_id, recipient, amount, condition_hash)` | `release_tranche` | Confirms one-time idempotent tranche settlement linked to an off-chain verified milestone hash. |
| `("awd_cncl", programme_id, award_id)` | `(released_reservation, reason_hash)` | `cancel_award` | Records cancellation of undisbursed award balance back to unallocated funds. |
| `("paused", programme_id)` | `(paused, reason_hash)` | `set_paused` | Audits programme pause/unpause governance events. |
| `("fin_role", programme_id)` | `(old_officer, new_officer)` | `update_finance_officer` | Audits `finance_officer` key rotation. |
| `("refunded", programme_id)` | `(destination, amount, reason_hash)` | `refund` | Confirms return of unallocated programme funds. |
