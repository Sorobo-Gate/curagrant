import { TESTNET_PILOT_USDC } from "@curagrant/contract-client";

export default function HomePage() {
  return (
    <main style={{ maxWidth: 880, margin: "0 auto", padding: "3rem 1.5rem", fontFamily: "system-ui, sans-serif" }}>
      <p style={{ fontSize: "0.875rem", fontWeight: 600, color: "#0b6e4f", textTransform: "uppercase" }}>
        Stellar Testnet MVP · Open Source
      </p>
      <h1 style={{ fontSize: "2.25rem", margin: "0.5rem 0 1rem" }}>CuraGrant (CuraGrant)</h1>
      <p style={{ fontSize: "1.1rem", lineHeight: 1.6, color: "#334155" }}>
        Healthcare grant management and programmable Soroban disbursement platform. Private case
        records remain strictly off-chain while programme funding and tranche releases are verified
        on Stellar.
      </p>
      <section
        style={{
          marginTop: "2rem",
          padding: "1.25rem",
          borderRadius: 12,
          border: "1px solid #cbd5e1",
          background: "#f8fafc",
        }}
      >
        <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>Active Environment Configuration</h2>
        <ul style={{ lineHeight: 1.8, marginBottom: 0 }}>
          <li>
            <strong>Network:</strong> {TESTNET_PILOT_USDC.network.toUpperCase()} (non-production)
          </li>
          <li>
            <strong>Pilot Asset:</strong> {TESTNET_PILOT_USDC.code} (Testnet test asset,{" "}
            {TESTNET_PILOT_USDC.decimals} decimals)
          </li>
          <li>
            <strong>Allowlisted Issuer:</strong> <code>{TESTNET_PILOT_USDC.issuer}</code>
          </li>
        </ul>
      </section>
    </main>
  );
}
