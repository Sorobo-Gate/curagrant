import { fromBaseUnits, STELLAR_DEFAULT_DECIMALS } from "@curagrant/contract-client";

export const DEFAULT_TESTNET_CONTRACT_ID =
  process.env.NEXT_PUBLIC_GRANT_ESCROW_CONTRACT_ID ||
  "CAUMZGJKUGUMQ4O4YSKIRCV6FU23ABZZAJQTH3RDBN7U5SWVSLSAE332";

export const STELLAR_EXPERT_CONTRACT_URL = `https://stellar.expert/explorer/testnet/contract/${DEFAULT_TESTNET_CONTRACT_ID}`;

export function shortenAddress(address: string, head = 6, tail = 6): string {
  if (!address || address.length <= head + tail + 3) {
    return address;
  }
  return `${address.slice(0, head)}...${address.slice(-tail)}`;
}

export function formatBaseUnitsDisplay(
  baseUnits: bigint | number | string,
  assetCode = "USDC",
  decimals = STELLAR_DEFAULT_DECIMALS
): string {
  const bi = typeof baseUnits === "bigint" ? baseUnits : BigInt(baseUnits);
  const human = fromBaseUnits(bi, decimals);
  return `${human} ${assetCode}`;
}

export type BadgeTone = "success" | "info" | "warn" | "danger" | "neutral";

export interface StatusMeta {
  label: string;
  tone: BadgeTone;
}

const STATUS_MAP: Record<string, StatusMeta> = {
  published: { label: "Published", tone: "success" },
  draft: { label: "Draft", tone: "neutral" },
  paused: { label: "Paused", tone: "warn" },
  closed: { label: "Closed", tone: "neutral" },
  submitted: { label: "Submitted", tone: "info" },
  under_review: { label: "Under Review", tone: "info" },
  recommended: { label: "Recommended", tone: "info" },
  approved: { label: "Approved (Not Paid)", tone: "warn" },
  rejected: { label: "Rejected", tone: "danger" },
  awarded: { label: "Award Reserved", tone: "success" },
  pending_confirmation: { label: "Pending Confirmation", tone: "warn" },
  successful: { label: "Confirmed On-Chain", tone: "success" },
  unknown: { label: "Unknown — Reconciliation Required", tone: "danger" },
  reconciliation_required: { label: "Reconciliation Required", tone: "danger" },
  failed: { label: "Failed", tone: "danger" },
  refunded: { label: "Refunded", tone: "neutral" },
};

export function getStatusMeta(status: string): StatusMeta {
  return STATUS_MAP[status] ?? { label: status, tone: "neutral" };
}
