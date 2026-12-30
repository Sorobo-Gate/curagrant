import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getAddress,
  getNetwork,
  isConnected,
  requestAccess,
  signTransaction,
} from "@stellar/freighter-api";
import { connectFreighterWallet, signEscrowXdr } from "./freighter";

vi.mock("@stellar/freighter-api", () => ({
  isConnected: vi.fn(),
  requestAccess: vi.fn(),
  getAddress: vi.fn(),
  getNetwork: vi.fn(),
  signTransaction: vi.fn(),
}));

// Synthetic Testnet placeholders only (no real keys or PII).
const MOCK_PUBLIC_KEY =
  "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
const TESTNET_PASSPHRASE = "Test SDF Network ; September 2015";

describe("Freighter wallet helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws a clear error when the Freighter extension is not detected", async () => {
    vi.mocked(isConnected).mockResolvedValue({ isConnected: false });

    await expect(connectFreighterWallet()).rejects.toThrow(
      "Freighter wallet extension not detected. Install Freighter and switch it to Stellar Testnet."
    );
    expect(requestAccess).not.toHaveBeenCalled();
  });

  it("throws when requestAccess returns an error", async () => {
    vi.mocked(isConnected).mockResolvedValue({ isConnected: true });
    vi.mocked(requestAccess).mockResolvedValue({
      address: "",
      error: "User declined access" as unknown as undefined,
    });

    await expect(connectFreighterWallet()).rejects.toThrow(
      "User declined access"
    );
    expect(getAddress).not.toHaveBeenCalled();
  });

  it("throws when getAddress returns an error or empty address", async () => {
    vi.mocked(isConnected).mockResolvedValue({ isConnected: true });
    vi.mocked(requestAccess).mockResolvedValue({ address: MOCK_PUBLIC_KEY });
    vi.mocked(getAddress).mockResolvedValue({ address: "" });

    await expect(connectFreighterWallet()).rejects.toThrow(
      "Could not read public key from Freighter."
    );
    expect(getNetwork).not.toHaveBeenCalled();

    vi.mocked(getAddress).mockResolvedValue({
      address: "",
      error: "Wallet locked" as unknown as undefined,
    });

    await expect(connectFreighterWallet()).rejects.toThrow("Wallet locked");
  });

  it("throws when getNetwork returns an error", async () => {
    vi.mocked(isConnected).mockResolvedValue({ isConnected: true });
    vi.mocked(requestAccess).mockResolvedValue({ address: MOCK_PUBLIC_KEY });
    vi.mocked(getAddress).mockResolvedValue({ address: MOCK_PUBLIC_KEY });
    vi.mocked(getNetwork).mockResolvedValue({
      network: "",
      networkPassphrase: "",
      error: "Network unavailable" as unknown as undefined,
    });

    await expect(connectFreighterWallet()).rejects.toThrow(
      "Network unavailable"
    );
  });

  it("returns connected wallet details for a valid Stellar Testnet session", async () => {
    vi.mocked(isConnected).mockResolvedValue({ isConnected: true });
    vi.mocked(requestAccess).mockResolvedValue({ address: MOCK_PUBLIC_KEY });
    vi.mocked(getAddress).mockResolvedValue({ address: MOCK_PUBLIC_KEY });
    vi.mocked(getNetwork).mockResolvedValue({
      network: "TESTNET",
      networkPassphrase: TESTNET_PASSPHRASE,
    });

    await expect(connectFreighterWallet()).resolves.toEqual({
      publicKey: MOCK_PUBLIC_KEY,
      network: "TESTNET",
      networkPassphrase: TESTNET_PASSPHRASE,
    });
  });

  it("returns signed XDR when signEscrowXdr succeeds", async () => {
    vi.mocked(signTransaction).mockResolvedValue({
      signedTxXdr: "AAAA_SIGNED_MOCK_XDR",
      signerAddress: MOCK_PUBLIC_KEY,
    });

    await expect(
      signEscrowXdr("AAAA_UNSIGNED_MOCK_XDR", TESTNET_PASSPHRASE)
    ).resolves.toBe("AAAA_SIGNED_MOCK_XDR");

    expect(signTransaction).toHaveBeenCalledWith("AAAA_UNSIGNED_MOCK_XDR", {
      networkPassphrase: TESTNET_PASSPHRASE,
    });
  });

  it("throws when signEscrowXdr is declined or returns an empty signed XDR", async () => {
    vi.mocked(signTransaction).mockResolvedValue({
      signedTxXdr: "",
      signerAddress: "",
      error: "User rejected signing" as unknown as undefined,
    });

    await expect(
      signEscrowXdr("AAAA_UNSIGNED_MOCK_XDR", TESTNET_PASSPHRASE)
    ).rejects.toThrow("User rejected signing");

    vi.mocked(signTransaction).mockResolvedValue({
      signedTxXdr: "",
      signerAddress: "",
    });

    await expect(
      signEscrowXdr("AAAA_UNSIGNED_MOCK_XDR", TESTNET_PASSPHRASE)
    ).rejects.toThrow("Transaction signing was declined or failed in Freighter.");
  });
});
