"use client";

import { useState } from "react";
import { connectFreighterWallet, type ConnectedWallet } from "../lib/freighter";
import { shortenAddress } from "../lib/format";

interface WalletConnectButtonProps {
  onConnect?: (wallet: ConnectedWallet) => void;
}

export function WalletConnectButton({ onConnect }: WalletConnectButtonProps) {
  const [wallet, setWallet] = useState<ConnectedWallet | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleConnect() {
    setConnecting(true);
    setError(null);
    try {
      const connected = await connectFreighterWallet();
      setWallet(connected);
      onConnect?.(connected);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect Freighter");
    } finally {
      setConnecting(false);
    }
  }

  async function handleCopy() {
    if (!wallet) return;
    await navigator.clipboard.writeText(wallet.publicKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  if (wallet) {
    const isTestnet = wallet.network.toLowerCase().includes("testnet");
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
        <span className={`badge ${isTestnet ? "badge-success" : "badge-danger"}`}>
          {isTestnet ? "Testnet" : `Wrong Network (${wallet.network})`}
        </span>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={handleCopy}
          title={wallet.publicKey}
        >
          {copied ? "Copied!" : shortenAddress(wallet.publicKey)}
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "0.25rem" }}>
      <button
        type="button"
        className="btn btn-primary"
        onClick={handleConnect}
        disabled={connecting}
      >
        {connecting ? "Connecting Freighter..." : "Connect Freighter"}
      </button>
      {error && (
        <span style={{ fontSize: "0.75rem", color: "var(--danger)", maxWidth: 280, textAlign: "right" }}>
          {error}
        </span>
      )}
    </div>
  );
}
