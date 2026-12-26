"use client";

import { useState } from "react";
import { formatBaseUnitsDisplay, getStatusMeta } from "../../lib/format";

interface CaseItem {
  id: string;
  reference: string;
  programme: string;
  requestedBaseUnits: bigint;
  status: string;
  reviewerId: string;
  approverId?: string;
  decisionReason?: string;
}

const INITIAL_CASES: CaseItem[] = [
  {
    id: "app-001",
    reference: "CG-8F4A21C0",
    programme: "Emergency Maternal Care Q1",
    requestedBaseUnits: 500_000_000n,
    status: "recommended",
    reviewerId: "reviewer-chidi",
  },
  {
    id: "app-002",
    reference: "CG-3B9E10D4",
    programme: "Emergency Maternal Care Q1",
    requestedBaseUnits: 350_000_000n,
    status: "approved",
    reviewerId: "reviewer-chidi",
    approverId: "approver-ngozi",
    decisionReason: "Verified clinical referral and budget availability",
  },
];

export default function DashboardPage() {
  const [activeActor, setActiveActor] = useState<"reviewer-chidi" | "approver-ngozi">("approver-ngozi");
  const [cases, setCases] = useState<CaseItem[]>(INITIAL_CASES);
  const [feedback, setFeedback] = useState<{ type: "warn" | "success"; text: string } | null>(null);

  function handleDecision(item: CaseItem, approve: boolean) {
    setFeedback(null);

    // Enforce Separation of Duties (PRD FR-16 / Section 9.6)
    if (activeActor === item.reviewerId) {
      setFeedback({
        type: "warn",
        text: `Separation of Duties blocked: ${activeActor} reviewed ${item.reference} and cannot approve their own case. Switch to an independent Approver.`,
      });
      return;
    }

    setCases((prev) =>
      prev.map((c) =>
        c.id === item.id
          ? {
              ...c,
              status: approve ? "approved" : "rejected",
              approverId: activeActor,
              decisionReason: approve
                ? "Approved under governance policy (approval is not yet payment)"
                : "Returned / rejected under programme criteria",
            }
          : c
      )
    );
    setFeedback({
      type: "success",
      text: `${item.reference} marked as ${approve ? "Approved (Not Paid)" : "Rejected"} by ${activeActor}.`,
    });
  }

  return (
    <main className="container">
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: "1rem", marginBottom: "1.5rem" }}>
        <div>
          <span className="badge badge-info">Organisation Workspace · FR-14 / FR-16 / FR-25</span>
          <h1 style={{ margin: "0.5rem 0 0.25rem" }}>Staff Review &amp; Governance Dashboard</h1>
          <p className="help-text" style={{ margin: 0 }}>
            Enforces role-based access control and maker/checker separation of duties before any
            award can be funded or disbursed.
          </p>
        </div>

        <div className="field" style={{ marginBottom: 0, minWidth: 240 }}>
          <label htmlFor="actor-select">Simulated Active Staff Role</label>
          <select
            id="actor-select"
            value={activeActor}
            onChange={(e) => setActiveActor(e.target.value as "reviewer-chidi" | "approver-ngozi")}
          >
            <option value="approver-ngozi">approver-ngozi (Independent Approver)</option>
            <option value="reviewer-chidi">reviewer-chidi (Case Reviewer — SoD Test)</option>
          </select>
        </div>
      </div>

      <section className="grid-4" style={{ marginBottom: "1.5rem" }}>
        <div className="card">
          <div className="metric-label">Published Budget</div>
          <div className="metric-value">{formatBaseUnitsDisplay(1_000_000_000n, "USDC")}</div>
        </div>
        <div className="card">
          <div className="metric-label">Funded On-Chain</div>
          <div className="metric-value">{formatBaseUnitsDisplay(1_000_000_000n, "USDC")}</div>
        </div>
        <div className="card">
          <div className="metric-label">Reserved Awards</div>
          <div className="metric-value">{formatBaseUnitsDisplay(250_000_000n, "USDC")}</div>
        </div>
        <div className="card">
          <div className="metric-label">Confirmed Disbursed</div>
          <div className="metric-value">{formatBaseUnitsDisplay(250_000_000n, "USDC")}</div>
        </div>
      </section>

      <div className="notice notice-warn" style={{ marginBottom: "1.25rem" }}>
        <strong>Governance Rule (PRD 10.5):</strong> Approval is <em>not</em> the same as payment.
        Approved applications must have budget reserved and be executed by an authorised Finance
        Officer through the Soroban escrow workflow.
      </div>

      {feedback && (
        <div
          className={`notice ${feedback.type === "warn" ? "notice-warn" : "notice-success"}`}
          role="status"
          style={{ marginBottom: "1.25rem" }}
        >
          {feedback.text}
        </div>
      )}

      <section className="card">
        <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>Applications Awaiting Governance Action</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Reference</th>
                <th>Programme</th>
                <th>Requested</th>
                <th>Reviewer</th>
                <th>Status</th>
                <th>Approver Action</th>
              </tr>
            </thead>
            <tbody>
              {cases.map((item) => {
                const meta = getStatusMeta(item.status);
                return (
                  <tr key={item.id}>
                    <td><code>{item.reference}</code></td>
                    <td>{item.programme}</td>
                    <td>{formatBaseUnitsDisplay(item.requestedBaseUnits, "USDC")}</td>
                    <td>{item.reviewerId}</td>
                    <td>
                      <span className={`badge badge-${meta.tone}`}>{meta.label}</span>
                    </td>
                    <td>
                      {item.status === "recommended" ? (
                        <div style={{ display: "flex", gap: "0.5rem" }}>
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => handleDecision(item, true)}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => handleDecision(item, false)}
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="help-text">
                          {item.approverId ? `Decided by ${item.approverId}` : "Completed"}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
