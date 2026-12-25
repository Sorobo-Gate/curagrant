# Stellar Testnet Verification Evidence (2026-12-25)

This document records the live end-to-end deployment and verification of CuraGrant's **`grant-escrow`** Soroban smart contract on **Stellar Testnet**.

## Deployed Contract Summary

| Field | Value |
| :--- | :--- |
| **Network** | Stellar Testnet (`Test SDF Network ; September 2015`) |
| **Contract ID** | [`CAUMZGJKUGUMQ4O4YSKIRCV6FU23ABZZAJQTH3RDBN7U5SWVSLSAE332`](https://stellar.expert/explorer/testnet/contract/CAUMZGJKUGUMQ4O4YSKIRCV6FU23ABZZAJQTH3RDBN7U5SWVSLSAE332) |
| **Stellar Lab** | [Inspect on Stellar Lab](https://lab.stellar.org/r/testnet/contract/CAUMZGJKUGUMQ4O4YSKIRCV6FU23ABZZAJQTH3RDBN7U5SWVSLSAE332) |
| **WASM Hash** | `c20a6d7333fe72bce70732e4cb4a44e62ce7c4ff7a4f3390728c03cb8dc7cb92` |
| **Optimized WASM Size** | `14,739` bytes (`14.4 KB`) |
| **Deployer Account** | `GAYVUOIPXTTDJSJOQX4FS5ASFLDN5FVFLFWG2G46BROM2D2545TLQAPI` |
| **Test Asset SAC** | Native XLM SAC (`CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`) |

> **Testnet Notice:** This deployment uses Stellar Testnet and non-redeemable test assets for MVP verification only. No personal or medical data was written on-chain.

## Verified On-Chain Lifecycle Transactions

| Step | Action | Transaction Hash | Verified Event / Outcome |
| :--- | :--- | :--- | :--- |
| 1 | Upload WASM | [`605addca...e691f7c`](https://stellar.expert/explorer/testnet/tx/605addca6f71225d2808a8cacb59fa6248cd1c235247dbd18d6d8a520e691f7c) | Uploaded `14,739`-byte optimized WASM |
| 2 | Deploy Contract | [`118cd79d...8aad6a30`](https://stellar.expert/explorer/testnet/tx/118cd79de72602ee1472bc4eb659826093d30648d8785419fbfc1af38aad6a30) | Instantiated `CAUMZGJK...SLSAE332` |
| 3 | `initialize` | [`d30b8e5e...03453f5`](https://stellar.expert/explorer/testnet/tx/d30b8e5e61ab7ac5c23fab59d946835b3ea02c27fc782f7dc383e9da703453f5) | Emitted `init` event with opaque `programme_id` |
| 4 | `fund` (`100000000` / 10 XLM) | [`779c545d...6e1aed1`](https://stellar.expert/explorer/testnet/tx/779c545d9460ca242d5417bcdceead11b3ba59fa671d0098453a0ea6e6e1aed1) | Transferred `100000000` to escrow; emitted `funded` event |
| 5 | `create_award` (`50000000` / 5 XLM, 2 tranches) | [`621f228c...6f232f9`](https://stellar.expert/explorer/testnet/tx/621f228cc39fd0152acd8675731b0d17524d9d3801260d2a9a69efbff6f232f9) | Reserved `50000000`; emitted `award_new` event (`status: 1`) |
| 6 | `release_tranche` (`25000000` / 2.5 XLM, tranche 1/2) | [`f2e16525...ce7375b`](https://stellar.expert/explorer/testnet/tx/f2e16525aa4207382d810c4f43eaa592da05b57b39141432efbffa3b6ce7375b) | Disbursed `25000000`; emitted `released` event with opaque `release_id` & `condition_hash` |

## Reconciled On-Chain State (`get_balances`)

```json
{
  "contract_balance": "75000000",
  "total_funded": "100000000",
  "total_refunded": "0",
  "total_released": "25000000",
  "total_reserved": "25000000",
  "unallocated_balance": "50000000"
}
```

**Invariant Check:**
- `total_funded (100,000,000) - total_released (25,000,000) - total_refunded (0) = 75,000,000 == contract_balance`
- `contract_balance (75,000,000) - total_reserved (25,000,000) = 50,000,000 == unallocated_balance`
