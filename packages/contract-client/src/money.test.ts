import { describe, expect, it } from "vitest";
import { fromBaseUnits, toBaseUnits } from "./money";
import { isValidStellarAccount, TESTNET_PILOT_USDC } from "./network";

describe("integer base-unit money utilities", () => {
  it("converts decimal strings to exact base units and back", () => {
    expect(toBaseUnits("150.25", 7)).toBe(1_502_500_000n);
    expect(fromBaseUnits(1_502_500_000n, 7)).toBe("150.25");
    expect(fromBaseUnits(0n, 7)).toBe("0");
  });

  it("rejects excessive precision and invalid inputs", () => {
    expect(() => toBaseUnits("1.00000001", 7)).toThrow();
    expect(() => toBaseUnits("-5", 7)).toThrow();
    expect(() => toBaseUnits("abc", 7)).toThrow();
  });
});

describe("network validation", () => {
  it("validates the Testnet pilot USDC issuer address", () => {
    expect(isValidStellarAccount(TESTNET_PILOT_USDC.issuer)).toBe(true);
    expect(isValidStellarAccount("INVALID_KEY")).toBe(false);
  });
});
