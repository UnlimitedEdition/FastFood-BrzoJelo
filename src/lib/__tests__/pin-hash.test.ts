import { describe, it, expect } from "vitest";
import { hashPin, verifyPin } from "../pin-hash";

describe("pin-hash", () => {
  it("hashPin returns salt$hash format", async () => {
    const hashed = await hashPin("1234");
    expect(hashed).toContain("$");
    const [salt, hash] = hashed.split("$");
    expect(salt.length).toBe(32); // 16 bytes = 32 hex chars
    expect(hash.length).toBe(64); // SHA-256 = 32 bytes = 64 hex chars
  });

  it("hashPin produces different hashes for same PIN (random salt)", async () => {
    const h1 = await hashPin("1234");
    const h2 = await hashPin("1234");
    expect(h1).not.toBe(h2);
  });

  it("verifyPin returns true for correct PIN", async () => {
    const hashed = await hashPin("5678");
    const result = await verifyPin("5678", hashed);
    expect(result).toBe(true);
  });

  it("verifyPin returns false for wrong PIN", async () => {
    const hashed = await hashPin("5678");
    const result = await verifyPin("9999", hashed);
    expect(result).toBe(false);
  });

  it("verifyPin handles plain text fallback (unhashed PINs)", async () => {
    // Old PINs stored as plain text (no $ separator)
    const result = await verifyPin("1234", "1234");
    expect(result).toBe(true);
  });

  it("verifyPin rejects wrong plain text PIN", async () => {
    const result = await verifyPin("1234", "5678");
    expect(result).toBe(false);
  });

  it("verifyPin works with various PIN lengths", async () => {
    for (const pin of ["1234", "12345", "123456", "0000"]) {
      const hashed = await hashPin(pin);
      expect(await verifyPin(pin, hashed)).toBe(true);
      expect(await verifyPin("wrong", hashed)).toBe(false);
    }
  });
});
