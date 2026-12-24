import { StrKey } from "@stellar/stellar-sdk";

export type StellarNetwork = "testnet" | "mainnet";

export interface AllowlistedAsset {
  code: string;
  issuer: string;
  decimals: number;
  network: StellarNetwork;
  isTestAsset: boolean;
}

export const TESTNET_PILOT_USDC: AllowlistedAsset = {
  code: "USDC",
  issuer: "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
  decimals: 7,
  network: "testnet",
  isTestAsset: true,
};

export function isValidStellarAccount(address: string): boolean {
  return StrKey.isValidEd25519PublicKey(address);
}

export function isValidSorobanContract(contractId: string): boolean {
  return StrKey.isValidContract(contractId);
}
