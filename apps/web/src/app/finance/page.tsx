"use client";

import { useState } from "react";
import {
  GrantEscrowClient,
  type EscrowBalances,
  bytes32ToHex,
  sha256ToBytes32,
  toBaseUnits,
} from "@curagrant/contract-client";
import { connectVarialWallet, signEscrowXdr } from "../../lib/freighter";
import {
  DEFAULT_TESTNET_CONTRACT_ID,
  STELLAR_EXPERT_CONTRACT_URL,
  formatBaseUnitsDisplay,
  getStatusMeta,
  shortenAddress,
} from "../../lib/format";

const DEFAULT_VIEWER_ACCOUNT = "GAYVUOIPXTTDJSJOQX4FS5ASFLDN5FVFLFWG2G46BROM2D2545TLQAPI";

export default function FinancePage() {
  const [balances, setBalances] = useState<EscrowBalances | null>(null);
  const [loadingBalances, setLoadingBalances] = useState(false);
  const [balanceError, setBalanceError] = useState<string | null>(null);

  const [awardRef, setAwardRef] = useState("curagrant:award:varial-demo-01");
  const [trancheAmount, setTrancheAmount] = useState("0.5");
  const [idempotencyKey, setIdempotencyKey] = useState("varial-tranche-01");
  const [submitting, setSubmitting] = useState(false);
  const [txStatus, setTxStatus] = useState<string>("awaiting_approval");
  const [txHash, setTxHash] = useState<string | null>(null);
  const [txExplorerUrl, setTxExplorerUrl] = useState<string | null>(null);
  const [txMessage, setTxMessage] = useState<string | null>(null);

  async function handleFetchLiveBalances() {
    setLoadingBalances(true);
    setBalanceError(null);
    try {
      const client = new GrantEscrowClient({
        contractId: DEFAULT_TESTNET_CONTRACT_ID,
        network: "testnet",
      });
      const res = await client.getBalances(DEFAULT_VIEWER_ACCOUNT);
      setBalances(res);
    } catch (err) {
      setBalanceError(
        err instanceof Error ? err.message : "Failed to query Stellar Testnet RPC"
      );
    } finally {
      setLoadingBalances(false);
    }
  }

  async function handlePrepareAndSignTranche() {
    setSubmitting(true);
    setTxMessage(null);
    setTxHash(null);
    setTxExplorerUrl(null);
    try {
      const wallet = await connectVarialWallet();
      if (!wallet.network.toLowerCase().includes("testnet")) {
        throw new Error("Switch Varial Wallet to Stellar Testnet before signing.");
      }

      const amountUnits = toBaseUnits(trancheAmount, 7);
      const awardIdHex = bytes32ToHex(await sha256ToBytes32(awardRef));
      const releaseIdHex = bytes32ToHex(await sha256ToBytes32(idempotencyKey));
      const conditionHashHex = bytes32ToHex(
        await sha256ToBytes32(`${awardRef}:milestone-verified`)
      );

      setTxStatus("pending_confirmation");
      const client = new GrantEscrowClient({
        contractId: DEFAULT_TESTNET_CONTRACT_ID,
        network: "testnet",
      });
      const unsignedXdr = await client.buildReleaseTrancheTx(wallet.publicKey, {
        awardIdHex,
        releaseIdHex,
        amount: amountUnits,
        conditionHashHex,
      });

      const signedXdr = await signEscrowXdr(
        unsignedXdr,
        wallet.networkPassphrase,
        wallet.publicKey
      );

      setTxMessage("Signed in Varial Wallet. Broadcasting to Stellar Testnet Soroban RPC...");
      const result = await client.submitSignedXdr(signedXdr);
      setTxHash(result.hash);
      setTxExplorerUrl(result.explorerUrl);
      setTxStatus(result.status);

      if (result.status === "successful") {
        setTxMessage("Tranche release confirmed on Stellar Testnet via Varial Wallet!");
        await handleFetchLiveBalances();
      } else if (result.status === "unknown") {
        setTxMessage(
          result.error ||
            "Network confirmation timed out. Inspect on Stellar Expert before retrying."
        );
      } else {
        setTxMessage(result.error || "Transaction failed on-chain.");
      }
    } catch (err) {
      setTxStatus("reconciliation_required");
      setTxMessage(err instanceof Error ? err.message : "Failed to prepare/sign transaction");
    } finally {
      setSubmitting(false);
    }
  }

  const statusMeta = getStatusMeta(txStatus);

  return (
    <main className="container">
      <div style={{ marginBottom: "1.5rem" }}>
        <span className="badge badge-info">Finance &amp; Soroban Escrow · FR-20 / FR-22 / FR-24</span>
        <h1 style={{ margin: "0.5rem 0 0.25rem" }}>Escrow Reconciliation &amp; Tranche Release</h1>
        <p className="help-text" style={{ margin: 0 }}>
          Live Stellar Testnet contract:{" "}
          <a href={STELLAR_EXPERT_CONTRACT_URL} target="_blank" rel="noreferrer">
            <code>{DEFAULT_TESTNET_CONTRACT_ID}</code>
          </a>
        </p>
      </div>

      <section className="card" style={{ marginBottom: "1.5rem" }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", marginBottom: "1rem" }}>
          <h2 style={{ margin: 0, fontSize: "1.1rem" }}>Live On-Chain Escrow Balances (Testnet RPC)</h2>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleFetchLiveBalances}
            disabled={loadingBalances}
          >
            {loadingBalances ? "Querying Soroban RPC..." : "Refresh On-Chain Balances"}
          </button>
        </div>

        {balanceError && (
          <div className="notice notice-warn" style={{ marginBottom: "1rem" }}>
            {balanceError}
          </div>
        )}

        {balances ? (
          <div className="grid-4">
            <div className="notice">
              <div className="metric-label">Total Funded</div>
              <div className="metric-value">{formatBaseUnitsDisplay(balances.totalFunded, "XLM")}</div>
            </div>
            <div className="notice">
              <div className="metric-label">Reserved Active Awards</div>
              <div className="metric-value">{formatBaseUnitsDisplay(balances.totalReserved, "XLM")}</div>
            </div>
            <div className="notice">
              <div className="metric-label">Confirmed Released</div>
              <div className="metric-value">{formatBaseUnitsDisplay(balances.totalReleased, "XLM")}</div>
            </div>
            <div className="notice">
              <div className="metric-label">Unallocated / Contract Bal.</div>
              <div className="metric-value">
                {formatBaseUnitsDisplay(balances.unallocatedBalance, "XLM")} /{" "}
                {formatBaseUnitsDisplay(balances.contractBalance, "XLM")}
              </div>
            </div>
          </div>
        ) : (
          <p className="help-text" style={{ margin: 0 }}>
            Click <strong>Refresh On-Chain Balances</strong> to simulate <code>get_balances()</code>{" "}
            directly against Stellar Testnet contract{" "}
            <code>{shortenAddress(DEFAULT_TESTNET_CONTRACT_ID, 8, 8)}</code>.
          </p>
        )}
      </section>

      <section className="card">
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", marginBottom: "1rem" }}>
          <h2 style={{ margin: 0, fontSize: "1.1rem" }}>Non-Custodial Tranche Release (Varial Wallet Hand-Off)</h2>
          <span className={`badge badge-${statusMeta.tone}`}>{statusMeta.label}</span>
        </div>

        <div className="grid-2">
          <div className="field">
            <label htmlFor="award-ref">Internal Award Reference (Hashed to BytesN&lt;32&gt;)</label>
            <input
              id="award-ref"
              value={awardRef}
              onChange={(e) => setAwardRef(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="idem-key">Unique Idempotency Key (Prevents Double Release)</label>
            <input
              id="idem-key"
              value={idempotencyKey}
              onChange={(e) => setIdempotencyKey(e.target.value)}
            />
          </div>
        </div>

        <div className="field" style={{ maxWidth: 320 }}>
          <label htmlFor="tranche-amt">Tranche Release Amount (Testnet XLM)</label>
          <input
            id="tranche-amt"
            value={trancheAmount}
            onChange={(e) => setTrancheAmount(e.target.value)}
          />
        </div>

        <div className="notice" style={{ marginBottom: "1rem" }}>
          <strong>Confirmation Boundary:</strong> Off-chain references are SHA-256 hashed client-side
          so zero PII enters the Soroban transaction. Any network timeout is represented as{" "}
          <strong>Unknown — Reconciliation Required</strong> and never blindly retried.
        </div>

        {txMessage && (
          <div
            className={`notice ${txStatus === "successful" ? "notice-success" : "notice-warn"}`}
            role="status"
            style={{ marginBottom: "1rem" }}
          >
            <div>{txMessage}</div>
            {txHash && txExplorerUrl && (
              <div style={{ marginTop: "0.5rem" }}>
                <strong>Transaction Hash:</strong>{" "}
                <a href={txExplorerUrl} target="_blank" rel="noreferrer">
                  <code>{txHash}</code>
                </a>
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          className="btn btn-primary"
          onClick={handlePrepareAndSignTranche}
          disabled={submitting}
        >
          {submitting
            ? "Signing & Submitting on Testnet..."
            : "Sign & Submit Tranche Release with Varial Wallet"}
        </button>
      </section>
    </main>
  );
}
