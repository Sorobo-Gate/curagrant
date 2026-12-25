# WASM Size & Gas Benchmarks

## `grant-escrow` Release Artifact Baseline

Recorded from `stellar contract build --manifest-path contracts/grant-escrow/Cargo.toml` (`wasm32v1-none`, release profile with `opt-level = "z"`, `lto = true`, `strip = "symbols"`):

| Metric | Value |
| :--- | :--- |
| **Date** | 2026-12-25 |
| **Toolchain** | `rustc 1.98.1`, `stellar-cli 28.1.0`, `soroban-sdk 22.0.11` |
| **Unoptimized WASM Size** | 16,606 bytes (16.2 KB) |
| **Optimized WASM Size** | **14,739 bytes (14.4 KB)** |
| **SHA-256 WASM Hash** | `c20a6d7333fe72bce70732e4cb4a44e62ce7c4ff7a4f3390728c03cb8dc7cb92` |
| **Unit & Invariant Tests** | 10 passed, 0 failed |

> **Target Budget:** Keep optimized `grant_escrow.wasm` under **32 KB** (well within Soroban's 64 KB ledger entry limit) to maintain low deployment and invocation fees. Live Testnet CPU/memory resource measurements will be appended upon Day 4 Testnet deployment.
