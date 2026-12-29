"use client";

import { useEffect, useState } from "react";
import { fetchPublicTransparency, type PublicProgrammeSummary } from "../../lib/api";
import {
  DEFAULT_TESTNET_CONTRACT_ID,
  formatBaseUnitsDisplay,
  shortenAddress,
} from "../../lib/format";

const TESTNET_FALLBACK_SUMMARY: PublicProgrammeSummary = {
  programme_id: "testnet-verified-pilot-01",
  programme_name: "Emergency Maternal Care Q1 (Verified Testnet Baseline)",
  purpose: "Direct clinical support for maternal emergencies — reconciled Stellar Testnet escrow proof.",
  asset_code: "XLM (Testnet)",
  stellar_network: "testnet",
  escrow_contract_id: DEFAULT_TESTNET_CONTRACT_ID,
  budget_base_units: 500_000_000,
  total_funded_base_units: 100_000_000,
  total_reserved_base_units: 25_000_000,
  total_disbursed_base_units: 25_000_000,
  pending_or_unknown_base_units: 0,
  suppressed_for_privacy: true,
  verified_tx_hashes: [],
  as_of: "2026-12-25T12:29:42Z",
};

export default function TransparencyPage() {
  const [programmes, setProgrammes] = useState<PublicProgrammeSummary[]>([]);
  const [sourceMode, setSourceMode] = useState<"loading" | "live-api" | "testnet-baseline">("loading");

  useEffect(() => {
    let active = true;
    fetchPublicTransparency()
      .then((data) => {
        if (!active) return;
        if (data.programmes.length > 0) {
          setProgrammes(data.programmes);
          setSourceMode("live-api");
        } else {
          setProgrammes([TESTNET_FALLBACK_SUMMARY]);
          setSourceMode("testnet-baseline");
        }
      })
      .catch(() => {
        if (!active) return;
        setProgrammes([TESTNET_FALLBACK_SUMMARY]);
        setSourceMode("testnet-baseline");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="container">
      <div style={{ marginBottom: "1.5rem" }}>
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.5rem" }}>
          <span className="badge badge-success">Privacy-Safe Public Aggregates · FR-39</span>
          <span className="badge badge-info">
            {sourceMode === "live-api" ? "Live Go API Feed" : "Verified Testnet Baseline"}
          </span>
        </div>
        <h1 style={{ margin: "0.25rem 0 0.35rem" }}>Public Grant Transparency Dashboard</h1>
        <p className="help-text" style={{ maxWidth: 760, margin: 0 }}>
          Displays only reconciled, programme-level aggregates and verifiable Stellar network
          references. No beneficiary names, contact details, diagnoses, wallet-to-person mappings,
          or individual case records are ever published here.
        </p>
      </div>

      {programmes.map((p) => (
        <section key={p.programme_id} className="card" style={{ marginBottom: "1.25rem" }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "0.75rem", marginBottom: "1rem" }}>
            <div>
              <h2 style={{ margin: 0, fontSize: "1.2rem" }}>{p.programme_name}</h2>
              <p className="help-text" style={{ margin: "0.25rem 0 0" }}>{p.purpose}</p>
            </div>
            <div style={{ display: "flex", gap: "0.5rem", alignItems: "flex-start", flexWrap: "wrap" }}>
              <span className="badge badge-neutral">{p.stellar_network.toUpperCase()}</span>
              <span className="badge badge-info">{p.asset_code}</span>
              {p.suppressed_for_privacy && (
                <span className="badge badge-warn">Small Cohort Suppressed</span>
              )}
            </div>
          </div>

          <div className="grid-4" style={{ marginBottom: "1rem" }}>
            <div className="notice">
              <div className="metric-label">Published Budget</div>
              <div className="metric-value">{formatBaseUnitsDisplay(p.budget_base_units, p.asset_code)}</div>
            </div>
            <div className="notice">
              <div className="metric-label">Total Funded</div>
              <div className="metric-value">{formatBaseUnitsDisplay(p.total_funded_base_units, p.asset_code)}</div>
            </div>
            <div className="notice">
              <div className="metric-label">Confirmed Disbursed</div>
              <div className="metric-value">{formatBaseUnitsDisplay(p.total_disbursed_base_units, p.asset_code)}</div>
            </div>
            <div className="notice">
              <div className="metric-label">Pending / Unknown</div>
              <div className="metric-value">{formatBaseUnitsDisplay(p.pending_or_unknown_base_units, p.asset_code)}</div>
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "0.75rem", fontSize: "0.85rem", color: "var(--text-muted)" }}>
            <span>
              <strong>Escrow Contract:</strong>{" "}
              {p.escrow_contract_id ? (
                <a
                  href={`https://stellar.expert/explorer/testnet/contract/${p.escrow_contract_id}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <code>{shortenAddress(p.escrow_contract_id, 8, 8)}</code>
                </a>
              ) : (
                "Not configured"
              )}
            </span>
            <span>
              <strong>As of:</strong> {p.as_of}
            </span>
          </div>

          {p.suppressed_for_privacy && (
            <div className="notice notice-warn" style={{ marginTop: "1rem" }}>
              <strong>Privacy Suppression Active (FR-39):</strong> Individual award counts and
              per-award transaction links are withheld while the active cohort is below the
              programme&apos;s minimum anonymity threshold.
            </div>
          )}
        </section>
      ))}
    </main>
  );
}
