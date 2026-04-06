/**
 * PIN hashing using Web Crypto API (works in browser, edge, and Node.js).
 * Format: "saltHex$hashHex"
 */

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function hashPin(pin: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const saltHex = Array.from(salt)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const data = new TextEncoder().encode(saltHex + pin);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashHex = toHex(hashBuffer);
  return `${saltHex}$${hashHex}`;
}

export async function verifyPin(pin: string, stored: string): Promise<boolean> {
  const dollarIdx = stored.indexOf("$");
  if (dollarIdx === -1) {
    // Fallback: plain text PIN (not yet hashed)
    return pin === stored;
  }
  const saltHex = stored.slice(0, dollarIdx);
  const storedHash = stored.slice(dollarIdx + 1);
  const data = new TextEncoder().encode(saltHex + pin);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashHex = toHex(hashBuffer);
  return hashHex === storedHash;
}
