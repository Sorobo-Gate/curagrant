import { describe, expect, it } from "vitest";
import { bytes32ToHex, hexToBytes32, sha256ToBytes32 } from "./ids";
import {
  GrantEscrowClient,
  encodeCreateAwardArgs,
  encodeFundArgs,
  encodeInitializeArgs,
  encodeRefundArgs,
  encodeReleaseTrancheArgs,
} from "./escrow";
import { TESTNET_NATIVE_XLM, TESTNET_PILOT_USDC } from "./network";

const SAMPLE_ACCOUNT = TESTNET_PILOT_USDC.issuer;
const SAMPLE_CONTRACT = TESTNET_NATIVE_XLM.sacContractId!;
const SAMPLE_HEX_32 = "01".repeat(32);

describe("opaque 32-byte ID helpers", () => {
  it("round-trips 32-byte hex values and rejects invalid lengths", () => {
    const bytes = hexToBytes32(`0x${SAMPLE_HEX_32}`);
    expect(bytes.length).toBe(32);
    expect(bytes32ToHex(bytes)).toBe(SAMPLE_HEX_32);
    expect(() => hexToBytes32("abcd")).toThrow();
  });

  it("hashes off-chain references into deterministic 32-byte SHA-256 commitments", async () => {
    const h1 = await sha256ToBytes32("curagrant:award:001");
    const h2 = await sha256ToBytes32("curagrant:award:001");
    expect(h1.length).toBe(32);
    expect(bytes32ToHex(h1)).toBe(bytes32ToHex(h2));
  });
});

describe("Soroban grant-escrow argument encoding", () => {
  it("encodes initialize, fund, create_award, release_tranche, and refund arguments", () => {
    expect(
      encodeInitializeArgs({
        programmeIdHex: SAMPLE_HEX_32,
        admin: SAMPLE_ACCOUNT,
        financeOfficer: SAMPLE_ACCOUNT,
        tokenContractId: SAMPLE_CONTRACT,
        maxAwardAmount: 5_000_000_000n,
      })
    ).toHaveLength(5);

    expect(encodeFundArgs(SAMPLE_ACCOUNT, 1_000_000_000n)).toHaveLength(2);

    expect(
      encodeCreateAwardArgs({
        awardIdHex: SAMPLE_HEX_32,
        recipient: SAMPLE_ACCOUNT,
        totalAmount: 1_000_000_000n,
        trancheCount: 2,
        deadline: 0n,
      })
    ).toHaveLength(5);

    expect(
      encodeReleaseTrancheArgs({
        awardIdHex: SAMPLE_HEX_32,
        releaseIdHex: "02".repeat(32),
        amount: 500_000_000n,
        conditionHashHex: "03".repeat(32),
      })
    ).toHaveLength(4);

    expect(encodeRefundArgs(SAMPLE_ACCOUNT, 250_000_000n, "04".repeat(32))).toHaveLength(3);
  });

  it("rejects non-positive amounts, invalid addresses, and zero tranche counts", () => {
    expect(() => encodeFundArgs("BAD_KEY", 100n)).toThrow();
    expect(() => encodeFundArgs(SAMPLE_ACCOUNT, 0n)).toThrow();
    expect(() =>
      encodeCreateAwardArgs({
        awardIdHex: SAMPLE_HEX_32,
        recipient: SAMPLE_ACCOUNT,
        totalAmount: 100n,
        trancheCount: 0,
      })
    ).toThrow();
    expect(() => new GrantEscrowClient({ contractId: "INVALID_CONTRACT" })).toThrow();
  });

  it("constructs GrantEscrowClient with valid Testnet contract ID", () => {
    const client = new GrantEscrowClient({ contractId: SAMPLE_CONTRACT, network: "testnet" });
    expect(client.network).toBe("testnet");
    expect(client.contractId).toBe(SAMPLE_CONTRACT);
  });
});
