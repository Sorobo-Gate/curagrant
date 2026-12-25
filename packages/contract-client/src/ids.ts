/**
 * Opaque 32-byte identifier & SHA-256 commitment helpers.
 * Ensures no PII, applicant names, diagnoses, or medical records are ever passed on-chain.
 */

const HEX_64_RE = /^[0-9a-fA-F]{64}$/;

export function hexToBytes32(hex: string): Uint8Array {
  const normalized = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (!HEX_64_RE.test(normalized)) {
    throw new Error(`Expected 32-byte (64 hex char) identifier, received length ${normalized.length}`);
  }
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    bytes[i] = parseInt(normalized.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export function bytes32ToHex(bytes: Uint8Array): string {
  if (bytes.length !== 32) {
    throw new Error(`Expected 32 bytes, received ${bytes.length}`);
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function sha256ToBytes32(input: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
  return new Uint8Array(digest);
}
