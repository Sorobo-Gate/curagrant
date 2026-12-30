# Varial Wallet (formerly Freighter) On-Chain Verification Evidence (2026-12-30)

This document records the live end-to-end **non-custodial browser wallet** verification of CuraGrant's **`apps/web`** portal (`https://curagrant.vercel.app`) signing and submitting a Soroban `release_tranche` transaction via **`@stellar/varial-sdk` v7.0.0** on **Stellar Testnet**.

## Verification Environment

| Field | Value |
| :--- | :--- |
| **Live Web App** | [`https://curagrant.vercel.app/finance`](https://curagrant.vercel.app/finance) |
| **Wallet SDK** | `@stellar/varial-sdk` `v7.0.0` (Varial Wallet browser extension) |
| **Network** | Stellar Testnet (`Test SDF Network ; September 2015`) |
| **Contract ID** | [`CAUMZGJKUGUMQ4O4YSKIRCV6FU23ABZZAJQTH3RDBN7U5SWVSLSAE332`](https://stellar.expert/explorer/testnet/contract/CAUMZGJKUGUMQ4O4YSKIRCV6FU23ABZZAJQTH3RDBN7U5SWVSLSAE332) |
| **Authorised Finance Officer (Varial)** | `GCHIAK3LLDWJ5N4Z4TH6GHCH2LQX5SUL2WEU42I324CFXGDUWXMNNSDZ` |
| **Award Reference (Hashed Client-Side)** | `curagrant:award:varial-demo-01` (`SHA-256: 82ab65a95181c0f0805c9799f21c608bd9d2175d343c9c20b4095e8184c69aaf`) |
| **Idempotency Key (Hashed Client-Side)** | `varial-tranche-01` |

> **Non-Custodial & Privacy Proof:** Private keys remained strictly inside the user's Varial browser extension. Only SHA-256 opaque 32-byte hashes were transmitted to Stellar Testnet — zero PII or medical information entered the transaction.

## Verified On-Chain Transaction Chain

| Step | Signer | Action | Transaction Hash | Verified Outcome |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Admin (`deployer`) | `create_award` (`1 XLM`, 2 tranches) | [`7b315a75...1d06e9c`](https://stellar.expert/explorer/testnet/tx/7b315a75441e60788ae79a092062a3400774d4ef323551aed26719bca1d06e9c) | Reserved `10,000,000` base units; emitted `award_new` event |
| 2 | Admin (`deployer`) | `update_finance_officer` → `GCHIAK...NNSDZ` | [`20bfbb75...d1f4630`](https://stellar.expert/explorer/testnet/tx/20bfbb757684a12f42511745930f8a8b9655141f806314a0dfc4a96d8d1f4630) | Rotated `finance_officer` role; emitted `fin_role` event |
| 3 | **Varial Browser Extension (`GCHIAK...NNSDZ`)** | **`release_tranche` (`0.5 XLM`, tranche 1/2)** | [**`b849f6b8...2d24f97a`**](https://stellar.expert/explorer/testnet/tx/b849f6b888a5b4c101d28e03d9f1a60a2d233cc645d8d6d6358e52dc2d24f97a) | **Signed in Varial, broadcast via Soroban RPC from `curagrant.vercel.app/finance`, confirmed on-chain, and auto-reconciled balances** |

## Post-Transaction Live Reconciled Balances (`get_balances` on `/finance`)

| Metric | Live On-Chain Value | Base Units (7 decimals) |
| :--- | :--- | :--- |
| **Total Funded** | `10 XLM` | `100,000,000` |
| **Reserved Active Awards** | `3 XLM` | `30,000,000` |
| **Confirmed Released** | `3 XLM` | `30,000,000` |
| **Unallocated Balance** | `4 XLM` | `40,000,000` |
| **On-Chain Contract Balance** | `7 XLM` | `70,000,000` |

**Invariant Check:**
- `total_funded (10 XLM) - total_released (3 XLM) = 7 XLM == contract_balance`
- `contract_balance (7 XLM) - total_reserved (3 XLM) = 4 XLM == unallocated_balance`
