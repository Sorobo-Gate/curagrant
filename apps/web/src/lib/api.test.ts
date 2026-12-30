import { afterEach, describe, expect, it, vi } from "vitest";
import {
  API_BASE_URL,
  fetchApiHealth,
  fetchPublicTransparency,
  type TransparencyResponse,
} from "./api";

const mockTransparencyPayload: TransparencyResponse = {
  network: "testnet",
  programmes: [
    {
      programme_id: "prog-001",
      programme_name: "Community Health Equipment Pool",
      purpose: "Clinic diagnostic upgrades",
      asset_code: "USDC",
      stellar_network: "TESTNET",
      escrow_contract_id:
        "CAUMZGJKUGUMQ4O4YSKIRCV6FU23ABZZAJQTH3RDBN7U5SWVSLSAE332",
      budget_base_units: 1_000_000_000,
      total_funded_base_units: 750_000_000,
      total_reserved_base_units: 250_000_000,
      total_disbursed_base_units: 125_000_000,
      pending_or_unknown_base_units: 0,
      award_count: 5,
      suppressed_for_privacy: false,
      verified_tx_hashes: ["abc123testnet"],
      as_of: "2026-12-30T08:00:00Z",
    },
  ],
};

describe("transparency API client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns parsed JSON from fetchPublicTransparency on 200 OK", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mockTransparencyPayload,
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchPublicTransparency();

    expect(result).toEqual(mockTransparencyPayload);
    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/api/v1/public/transparency`,
      { cache: "no-store" }
    );
  });

  it("throws status-annotated error when fetchPublicTransparency receives non-2xx", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
      })
    );

    await expect(fetchPublicTransparency()).rejects.toThrow(
      "Transparency API returned 503"
    );
  });

  it("returns health payload from fetchApiHealth on 200 OK", async () => {
    const payload = { status: "ok", network: "testnet" };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => payload,
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchApiHealth();

    expect(result).toEqual(payload);
    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE_URL}/health`, {
      cache: "no-store",
    });
  });

  it("throws status-annotated error when fetchApiHealth receives non-2xx", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
      })
    );

    await expect(fetchApiHealth()).rejects.toThrow("Health API returned 500");
  });
});
