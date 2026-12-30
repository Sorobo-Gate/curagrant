import Link from "next/link";
import { TESTNET_PILOT_USDC } from "@curagrant/contract-client";
import {
  DEFAULT_TESTNET_CONTRACT_ID,
  STELLAR_EXPERT_CONTRACT_URL,
  shortenAddress,
} from "../lib/format";

export default function HomePage() {
  return (
    <main className="container">
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.75rem" }}>
        <span className="badge badge-success">Stellar Testnet Verified</span>
        <span className="badge badge-info">Soroban Grant Escrow</span>
        <span className="badge badge-neutral">Off-Chain Privacy Boundary</span>
      </div>

      <h1 style={{ fontSize: "2.35rem", margin: "0.25rem 0 0.75rem", lineHeight: 1.2 }}>
        Healthcare Grant Governance &amp; Programmable Stellar Disbursements
      </h1>
      <p style={{ fontSize: "1.08rem", color: "var(--text-muted)", maxWidth: 760, marginTop: 0 }}>
        CuraGrant (GRANTSY) brings programme setup, eligibility review, maker/checker approvals,
        and auditable Soroban tranche releases into one modular platform — while keeping sensitive
        patient identities and medical evidence strictly off-chain.
      </p>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", margin: "1.5rem 0 2.25rem" }}>
        <Link href="/apply" className="btn btn-primary">
          Open Applicant Portal
        </Link>
        <Link href="/finance" className="btn btn-secondary">
          Inspect Live Testnet Escrow
        </Link>
        <Link href="/transparency" className="btn btn-secondary">
          Public Transparency Dashboard
        </Link>
      </div>

      <section className="grid-2" style={{ marginBottom: "2rem" }}>
        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>1. Applicant Portal</h2>
          <p className="help-text">
            Review eligibility criteria, acknowledge the privacy notice, validate a Stellar
            destination wallet, save drafts, and track application status by reference code.
          </p>
          <Link href="/apply">Go to Applicant Portal →</Link>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>2. Staff &amp; Governance Dashboard</h2>
          <p className="help-text">
            Enforces explicit separation of duties between Reviewers and Approvers, atomic budget
            reservations, and an append-only read-only audit trail.
          </p>
          <Link href="/dashboard">Go to Staff Dashboard →</Link>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>3. Finance &amp; Soroban Escrow</h2>
          <p className="help-text">
            Reconcile live on-chain Soroban escrow balances, prepare idempotent tranche releases
            with opaque condition hashes, and sign non-custodially via Varial Wallet (formerly Freighter).
          </p>
          <Link href="/finance">Go to Finance Console →</Link>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>4. Public Transparency Dashboard</h2>
          <p className="help-text">
            Privacy-reviewed aggregate programme budgets, funding, and reconciled disbursements
            with small-cohort suppression and verifiable Stellar Explorer links.
          </p>
          <Link href="/transparency">View Public Aggregates →</Link>
        </div>
      </section>

      <section className="card">
        <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>Active Testnet Environment</h2>
        <div className="grid-4">
          <div>
            <div className="metric-label">Network</div>
            <div style={{ fontWeight: 600, marginTop: 4 }}>
              {TESTNET_PILOT_USDC.network.toUpperCase()} (Non-Production)
            </div>
          </div>
          <div>
            <div className="metric-label">Proposed Pilot Asset</div>
            <div style={{ fontWeight: 600, marginTop: 4 }}>
              {TESTNET_PILOT_USDC.code} (Testnet, {TESTNET_PILOT_USDC.decimals} decimals)
            </div>
          </div>
          <div>
            <div className="metric-label">Allowlisted Issuer</div>
            <div style={{ marginTop: 4 }}>
              <code title={TESTNET_PILOT_USDC.issuer}>
                {shortenAddress(TESTNET_PILOT_USDC.issuer, 8, 8)}
              </code>
            </div>
          </div>
          <div>
            <div className="metric-label">Verified Escrow Contract</div>
            <div style={{ marginTop: 4 }}>
              <a href={STELLAR_EXPERT_CONTRACT_URL} target="_blank" rel="noreferrer">
                <code>{shortenAddress(DEFAULT_TESTNET_CONTRACT_ID, 8, 8)}</code>
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
