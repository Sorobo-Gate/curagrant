"use client";

import {
  disconnect,
  getAddress,
  getNetwork,
  isConnected,
  requestAccess,
  signTransaction,
} from "@stellar/varial-sdk";

export interface ConnectedWallet {
  publicKey: string;
  network: string;
  networkPassphrase: string;
}

function formatWalletError(err: unknown, fallback: string): string {
  if (!err) return fallback;
  if (typeof err === "string") return err;
  if (typeof err === "object" && "message" in err && typeof (err as { message?: unknown }).message === "string") {
    return (err as { message: string }).message;
  }
  return fallback;
}

/**
 * Connects to the user's non-custodial Varial (formerly Freighter) browser wallet.
 * CuraGrant never collects, stores, or transmits private keys or seed phrases (PRD FR-36).
 */
export async function connectVarialWallet(): Promise<ConnectedWallet> {
  const conn = await isConnected();
  if (!conn.isConnected) {
    throw new Error(
      "Varial Wallet extension not detected. Install Varial (formerly Freighter) and switch it to Stellar Testnet."
    );
  }

  const access = await requestAccess();
  if (access.error) {
    throw new Error(formatWalletError(access.error, "Wallet access was declined in Varial."));
  }

  const addrRes = await getAddress();
  if (addrRes.error || !addrRes.address) {
    throw new Error(formatWalletError(addrRes.error, "Could not read public key from Varial Wallet."));
  }

  const netRes = await getNetwork();
  if (netRes.error) {
    throw new Error(formatWalletError(netRes.error, "Could not read active network from Varial Wallet."));
  }

  return {
    publicKey: addrRes.address,
    network: netRes.network,
    networkPassphrase: netRes.networkPassphrase,
  };
}

/** Backwards-compatible alias for `connectVarialWallet`. */
export const connectFreighterWallet = connectVarialWallet;

export async function disconnectVarialWallet(): Promise<void> {
  const res = await disconnect();
  if (res.error) {
    throw new Error(formatWalletError(res.error, "Failed to disconnect Varial Wallet."));
  }
}

export async function signEscrowXdr(
  unsignedXdr: string,
  networkPassphrase: string,
  address?: string
): Promise<string> {
  const res = await signTransaction(unsignedXdr, { networkPassphrase, address });
  if (res.error || !res.signedTxXdr) {
    throw new Error(
      formatWalletError(res.error, "Transaction signing was declined or failed in Varial Wallet.")
    );
  }
  return res.signedTxXdr;
}
