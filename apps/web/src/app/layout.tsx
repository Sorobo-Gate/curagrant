import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CuraGrant (CuraGrant) — Stellar Healthcare Grant Platform",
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
      <body>{children}</body>
    </html>
  );
}
