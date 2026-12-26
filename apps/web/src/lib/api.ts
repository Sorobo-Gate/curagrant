export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

export interface PublicProgrammeSummary {
  programme_id: string;
  programme_name: string;
  purpose: string;
  asset_code: string;
  stellar_network: string;
  escrow_contract_id?: string;
  budget_base_units: number;
  total_funded_base_units: number;
  total_reserved_base_units: number;
  total_disbursed_base_units: number;
  pending_or_unknown_base_units: number;
  award_count?: number;
  suppressed_for_privacy: boolean;
  verified_tx_hashes: string[];
  as_of: string;
}

export interface TransparencyResponse {
  network: string;
  programmes: PublicProgrammeSummary[];
}

export async function fetchPublicTransparency(): Promise<TransparencyResponse> {
  const res = await fetch(`${API_BASE_URL}/api/v1/public/transparency`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Transparency API returned ${res.status}`);
  }
  return res.json() as Promise<TransparencyResponse>;
}

export async function fetchApiHealth(): Promise<{ status: string; network: string }> {
  const res = await fetch(`${API_BASE_URL}/health`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Health API returned ${res.status}`);
  }
  return res.json() as Promise<{ status: string; network: string }>;
}
