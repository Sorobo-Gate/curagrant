/**
 * Exact integer base-unit money utilities.
 * Floating-point arithmetic is prohibited for financial amounts (CuraGrant PRD FR-05 / FR-32).
 */

export const STELLAR_DEFAULT_DECIMALS = 7;

export function toBaseUnits(decimalString: string, decimals = STELLAR_DEFAULT_DECIMALS): bigint {
  const trimmed = decimalString.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) {
    throw new Error(`Invalid non-negative decimal amount: "${decimalString}"`);
  }
  const [whole, frac = ""] = trimmed.split(".");
  if (frac.length > decimals) {
    throw new Error(`Amount "${decimalString}" exceeds ${decimals} decimal places`);
  }
  const paddedFrac = frac.padEnd(decimals, "0");
  return BigInt(whole) * 10n ** BigInt(decimals) + BigInt(paddedFrac || "0");
}

export function fromBaseUnits(amount: bigint, decimals = STELLAR_DEFAULT_DECIMALS): string {
  if (amount < 0n) {
    throw new Error("Base-unit amount must be non-negative");
  }
  const factor = 10n ** BigInt(decimals);
  const whole = amount / factor;
  const frac = (amount % factor).toString().padStart(decimals, "0").replace(/0+$/, "");
  return frac.length > 0 ? `${whole}.${frac}` : whole.toString();
}
