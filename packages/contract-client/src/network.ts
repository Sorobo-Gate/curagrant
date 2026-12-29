import { Networks, StrKey } from "@stellar/stellar-sdk";

export type StellarNetwork = "testnet" | "mainnet";

export interface NetworkConfig {
  network: StellarNetwork;
  rpcUrl: string;
  horizonUrl: string;
  networkPassphrase: string;
  explorerContractBaseUrl: string;
}

export interface AllowlistedAsset {
  code: string;
  issuer: string;
  sacContractId?: string;
  decimals: number;
  network: StellarNetwork;
  isTestAsset: boolean;
}

export const STELLAR_NETWORK_CONFIGS: Record<StellarNetwork, NetworkConfig> = {
  testnet: {
    network: "testnet",
    rpcUrl: "https://soroban-testnet.stellar.org",
    horizonUrl: "https://horizon-testnet.stellar.org",
    networkPassphrase: Networks.TESTNET,
    explorerContractBaseUrl: "https://stellar.expert/explorer/testnet/contract",
  },
  mainnet: {
    network: "mainnet",
    rpcUrl: "https://soroban-rpc.mainnet.stellar.gateway.fm",
    horizonUrl: "https://horizon.stellar.org",
    networkPassphrase: Networks.PUBLIC,
    explorerContractBaseUrl: "https://stellar.expert/explorer/public/contract",
  },
};

export const TESTNET_PILOT_USDC: AllowlistedAsset = {
  code: "USDC",
  issuer: "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
  decimals: 7,
  network: "testnet",
  isTestAsset: true,
};

export const TESTNET_NATIVE_XLM: AllowlistedAsset = {
  code: "XLM",
  issuer: "native",
  sacContractId: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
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

export function assertValidStellarAccount(address: string, label = "address"): void {
  if (!isValidStellarAccount(address)) {
    throw new Error(`Invalid Stellar account public key for ${label}: "${address}"`);
  }
}

export function assertValidSorobanContract(contractId: string, label = "contractId"): void {
  if (!isValidSorobanContract(contractId)) {
    throw new Error(`Invalid Soroban contract ID for ${label}: "${contractId}"`);
  }
}
