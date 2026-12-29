"use client";

import { useEffect, useState } from "react";
import { isValidStellarAccount, toBaseUnits } from "@curagrant/contract-client";
import { connectFreighterWallet } from "../../lib/freighter";
import { getStatusMeta } from "../../lib/format";

interface DraftApplication {
  programmeName: string;
  amountHuman: string;
  destinationWallet: string;
  summaryNote: string;
  consentAccepted: boolean;
}

const DRAFT_KEY = "curagrant_applicant_draft_v1";

export default function ApplyPage() {
  const [amountHuman, setAmountHuman] = useState("50.00");
  const [destinationWallet, setDestinationWallet] = useState("");
  const [summaryNote, setSummaryNote] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [draftSavedMsg, setDraftSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const draft = JSON.parse(raw) as DraftApplication;
        setAmountHuman(draft.amountHuman || "50.00");
        setDestinationWallet(draft.destinationWallet || "");
        setSummaryNote(draft.summaryNote || "");
        setConsentAccepted(Boolean(draft.consentAccepted));
      }
    } catch {
      // Ignore malformed local draft
    }
  }, []);

  let baseUnitsPreview: string | null = null;
  try {
    if (amountHuman.trim()) {
      baseUnitsPreview = toBaseUnits(amountHuman, 7).toString();
    }
  } catch {
    baseUnitsPreview = null;
  }

  const walletValid = destinationWallet.trim().length > 0 && isValidStellarAccount(destinationWallet.trim());

  async function handleFillFromFreighter() {
    setError(null);
    try {
      const w = await connectFreighterWallet();
      setDestinationWallet(w.publicKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read Freighter address");
    }
  }

  function handleSaveDraft() {
    const draft: DraftApplication = {
      programmeName: "Emergency Maternal Care Q1 (Testnet Pilot)",
      amountHuman,
      destinationWallet,
      summaryNote,
      consentAccepted,
    };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    setDraftSavedMsg("Draft saved locally in your browser.");
    setTimeout(() => setDraftSavedMsg(null), 2500);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!consentAccepted) {
      setError("You must acknowledge the privacy notice before submitting.");
      return;
    }
    if (!baseUnitsPreview || BigInt(baseUnitsPreview) <= 0n) {
      setError("Enter a valid positive grant amount (up to 7 decimal places).");
      return;
    }
    if (!walletValid) {
      setError("Enter a valid Stellar Ed25519 destination public key (starts with G, 56 chars).");
      return;
    }

    const ref = `CG-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
    setSubmittedRef(ref);
    localStorage.removeItem(DRAFT_KEY);
  }

  const statusMeta = getStatusMeta("submitted");

  return (
    <main className="container">
      <div style={{ marginBottom: "1.5rem" }}>
        <span className="badge badge-info">Applicant Portal · FR-08 / FR-10</span>
        <h1 style={{ margin: "0.5rem 0 0.35rem" }}>Apply for Healthcare Assistance</h1>
        <p className="help-text" style={{ maxWidth: 720 }}>
          Programme: <strong>Emergency Maternal Care Q1 (Testnet Pilot)</strong> · Maximum Award:{" "}
          <strong>60.00 USDC (Testnet)</strong>. Your personal and medical records remain strictly
          off-chain and are never written to the Stellar blockchain.
        </p>
      </div>

      {submittedRef ? (
        <section className="card">
          <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", marginBottom: "0.75rem" }}>
            <span className={`badge badge-${statusMeta.tone}`}>{statusMeta.label}</span>
            <strong>Reference: {submittedRef}</strong>
          </div>
          <p>
            Your application has been recorded for off-chain completeness check and eligibility
            review. You will receive status updates without exposing sensitive medical details.
          </p>
          <div className="notice" style={{ marginTop: "1rem" }}>
            <strong>Next Steps:</strong> Completeness Check → Reviewer Assessment → Independent
            Approver Decision → Award Budget Reservation → Soroban Escrow Disbursement.
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ marginTop: "1rem" }}
            onClick={() => setSubmittedRef(null)}
          >
            Start Another Application
          </button>
        </section>
      ) : (
        <form className="card" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="amount">Requested Grant Amount (Testnet USDC)</label>
            <input
              id="amount"
              type="text"
              value={amountHuman}
              onChange={(e) => setAmountHuman(e.target.value)}
              placeholder="e.g. 50.00"
              required
            />
            <span className="help-text">
              {baseUnitsPreview
                ? `Exact integer base units (7 decimals): ${baseUnitsPreview}`
                : "Enter a valid non-negative decimal (no floating-point rounding)."}
            </span>
          </div>

          <div className="field">
            <label htmlFor="wallet">Stellar Destination Wallet Address (Testnet)</label>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <input
                id="wallet"
                type="text"
                value={destinationWallet}
                onChange={(e) => setDestinationWallet(e.target.value)}
                placeholder="G..."
                style={{ flex: "1 1 320px" }}
                required
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleFillFromFreighter}
              >
                Use Freighter Address
              </button>
            </div>
            <span className="help-text">
              {destinationWallet.trim()
                ? walletValid
                  ? "Valid Stellar Ed25519 public key. Connecting a wallet never transfers key custody."
                  : "Invalid Stellar public key format."
                : "CuraGrant never requests seed phrases or private keys."}
            </span>
          </div>

          <div className="field">
            <label htmlFor="summary">Off-Chain Case Summary / Evidence Note</label>
            <textarea
              id="summary"
              rows={4}
              value={summaryNote}
              onChange={(e) => setSummaryNote(e.target.value)}
              placeholder="Brief summary of clinical support needed (stored off-chain with restricted staff access)."
            />
          </div>

          <div className="notice" style={{ marginBottom: "1rem" }}>
            <label style={{ display: "flex", alignItems: "flex-start", gap: "0.6rem", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
                style={{ marginTop: 4 }}
              />
              <span>
                I acknowledge the CuraGrant Privacy Notice: sensitive case information is stored
                off-chain for authorized programme staff only, and only opaque transaction
                references appear on Stellar Testnet.
              </span>
            </label>
          </div>

          {error && (
            <div className="notice notice-warn" role="alert" style={{ marginBottom: "1rem" }}>
              {error}
            </div>
          )}
          {draftSavedMsg && (
            <div className="notice notice-success" style={{ marginBottom: "1rem" }}>
              {draftSavedMsg}
            </div>
          )}

          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <button type="submit" className="btn btn-primary">
              Submit Application
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleSaveDraft}>
              Save Draft
            </button>
          </div>
        </form>
      )}
    </main>
  );
}
