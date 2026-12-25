# Grant Escrow Soroban Contract Specification (`grant-escrow`)

**Location:** `contracts/grant-escrow/`  
**Target:** `wasm32v1-none` (Soroban SDK `v22.0.11`, Stellar CLI `28.1.0`)  
**Privacy Rule:** Strictly zero PII, applicant names, diagnoses, or medical documents in contract storage, events, or memos. All off-chain entities are linked exclusively via opaque 32-byte identifiers (`BytesN<32>`).

## Roles & Separation of Duties

| Role | Authorised Actions | Cannot Perform |
| :--- | :--- | :--- |
| **`admin`** | `initialize`, `set_paused`, `cancel_award`, `refund` (unallocated funds only), `update_finance_officer` | Cannot create awards or release tranches without finance officer auth; cannot rug-pull reserved active award funds. |
| **`finance_officer`** | `create_award`, `release_tranche` | Cannot pause, refund, cancel awards, or rotate roles. |
| **`funder`** | `fund` (transfers allowlisted SAC token into escrow) | Cannot release, cancel, or refund funds. |

## Exported Functions

| Function | Auth | Description |
| :--- | :--- | :--- |
| `initialize(programme_id, admin, finance_officer, token, max_award_amount)` | `admin` | One-time initialization with allowlisted SAC token and per-award cap. |
| `fund(funder, amount)` | `funder` | Transfers allowlisted SAC token into the escrow and increases `total_funded`. |
| `create_award(award_id, recipient, total_amount, tranche_count, deadline)` | `finance_officer` | Atomically reserves `total_amount` from unallocated balance for a single- or multi-tranche award. |
| `release_tranche(award_id, release_id, amount, condition_hash)` | `finance_officer` | One-time idempotent tranche payout (`release_id` recorded prior to SAC transfer). Marks award `Completed` when fully disbursed. |
| `cancel_award(award_id, reason_hash)` | `admin` | Cancels an `Active` award and frees only its undisbursed remainder back to unallocated funds. |
| `set_paused(paused, reason_hash)` | `admin` | Pauses/unpauses new awards and releases without altering completed payouts or blocking unallocated refunds. |
| `update_finance_officer(new_finance_officer)` | `admin` | Rotates the authorised `finance_officer` role. |
| `refund(destination, amount, reason_hash)` | `admin` | Refunds eligible unallocated funds (`total_funded - total_released - total_refunded - total_reserved`). |
| `get_config()` | Read-only | Returns `EscrowConfig`. |
| `get_award(award_id)` | Read-only | Returns `Award` state. |
| `get_balances()` | Read-only | Returns `EscrowBalances` including live on-chain SAC `contract_balance` for reconciliation. |
| `is_released(release_id)` | Read-only | Checks whether an idempotency key has already executed. |

## Structured Events (Zero PII)

- `("init", programme_id)` → `(admin, token)`
- `("funded", programme_id)` → `(funder, amount, unallocated_balance)`
- `("award_new", programme_id, award_id)` → `(recipient, total_amount, tranche_count, deadline)`
- `("released", programme_id, award_id)` → `(release_id, recipient, amount, condition_hash)`
- `("awd_cncl", programme_id, award_id)` → `(released_reservation, reason_hash)`
- `("paused", programme_id)` → `(paused, reason_hash)`
- `("fin_role", programme_id)` → `(old_officer, new_officer)`
- `("refunded", programme_id)` → `(destination, amount, reason_hash)`
