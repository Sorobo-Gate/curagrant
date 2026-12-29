import type { Metadata } from "next";
import { Navbar } from "../components/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "CuraGrant (GRANTSY) — Stellar Healthcare Grant Platform",
  description:
    "Open-source healthcare grant management and programmable Soroban disbursement platform on Stellar Testnet.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <Navbar />
        {children}
        <footer className="footer">
          <div style={{ maxWidth: 1120, margin: "0 auto", display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "0.75rem" }}>
            <span>
              <strong>CuraGrant (GRANTSY)</strong> — Open-source Stellar Testnet MVP (Apache-2.0).
              Non-custodial wallet boundary: private keys never leave your wallet.
            </span>
            <span>No PII or medical evidence is ever stored on-chain.</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
