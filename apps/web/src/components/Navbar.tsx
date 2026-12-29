"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { WalletConnectButton } from "./WalletConnectButton";

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/apply", label: "Applicant Portal" },
  { href: "/dashboard", label: "Staff & Governance" },
  { href: "/finance", label: "Finance & Escrow" },
  { href: "/transparency", label: "Public Transparency" },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link href="/" className="brand">
          <span className="brand-dot" aria-hidden="true" />
          <span>CuraGrant</span>
          <span className="badge badge-info">Testnet MVP</span>
        </Link>

        <nav className="nav-links" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-link ${pathname === item.href ? "active" : ""}`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <WalletConnectButton />
      </div>
    </header>
  );
}
