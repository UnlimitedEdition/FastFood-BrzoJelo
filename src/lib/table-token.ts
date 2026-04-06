const SECRET = process.env.NEXT_PUBLIC_TABLE_SECRET || "brzojelo-default-secret-change-me";

async function hmacSign(message: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  const bytes = new Uint8Array(signature);
  return Array.from(bytes.slice(0, 8))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function generateTableToken(slug: string, table: number): Promise<string> {
  return hmacSign(`${slug}:table:${table}`);
}

export async function verifyTableToken(
  slug: string,
  table: number,
  token: string
): Promise<boolean> {
  const expected = await hmacSign(`${slug}:table:${table}`);
  return expected === token;
}
