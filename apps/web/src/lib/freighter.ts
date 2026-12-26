"use client";

import {
  getAddress,
  getNetwork,
  isConnected,
  requestAccess,
  signTransaction,
} from "@stellar/freighter-api";

export interface ConnectedWallet {
  publicKey: string;
  network: string;
  networkPassphrase: string;
}

/**
 * Connects to the user's non-custodial Freighter browser wallet.
 * CuraGrant never collects, stores, or transmits private keys or seed phrases (PRD FR-36).
 */
export async function connectFreighterWallet(): Promise<ConnectedWallet> {
  const conn = await isConnected();
  if (!conn.isConnected) {
    throw new Error(
      "Freighter wallet extension not detected. Install Freighter and switch it to Stellar Testnet."
    );
  }

  const access = await requestAccess();
  if (access.error) {
    throw new Error(access.error);
  }

  const addrRes = await getAddress();
  if (addrRes.error || !addrRes.address) {
    throw new Error(addrRes.error || "Could not read public key from Freighter.");
  }

  const netRes = await getNetwork();
  if (netRes.error) {
    throw new Error(netRes.error);
  }

  return {
    publicKey: addrRes.address,
    network: netRes.network,
    networkPassphrase: netRes.networkPassphrase,
  };
}

export async function signEscrowXdr(
  unsignedXdr: string,
  networkPassphrase: string
): Promise<string> {
  const res = await signTransaction(unsignedXdr, { networkPassphrase });
  if (res.error || !res.signedTxXdr) {
    throw new Error(res.error || "Transaction signing was declined or failed in Freighter.");
  }
  return res.signedTxXdr;
}
