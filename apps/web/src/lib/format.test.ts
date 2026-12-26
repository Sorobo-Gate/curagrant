import { describe, expect, it } from "vitest";
import { formatBaseUnitsDisplay, getStatusMeta, shortenAddress } from "./format";

describe("web formatting and status helpers", () => {
  it("shortens long Stellar addresses while preserving short strings", () => {
    const addr = "CAUMZGJKUGUMQ4O4YSKIRCV6FU23ABZZAJQTH3RDBN7U5SWVSLSAE332";
    expect(shortenAddress(addr, 6, 6)).toBe("CAUMZG...SAE332");
    expect(shortenAddress("SHORT", 6, 6)).toBe("SHORT");
  });

  it("formats exact integer base units with asset ticker", () => {
    expect(formatBaseUnitsDisplay(250_000_000n, "USDC", 7)).toBe("25 USDC");
    expect(formatBaseUnitsDisplay(12_500_000, "XLM", 7)).toBe("1.25 XLM");
  });

  it("distinguishes unknown/pending outcomes from confirmed disbursements", () => {
    expect(getStatusMeta("approved").label).toBe("Approved (Not Paid)");
    expect(getStatusMeta("unknown").tone).toBe("danger");
    expect(getStatusMeta("successful").label).toBe("Confirmed On-Chain");
  });
});
