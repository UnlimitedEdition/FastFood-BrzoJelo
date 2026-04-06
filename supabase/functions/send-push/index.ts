import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY") || "";
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") || "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") || "mailto:admin@brzojelo.rs";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

// Web Push VAPID signing using Web Crypto API
async function importVapidKeys() {
  const privateKeyRaw = base64UrlDecode(VAPID_PRIVATE_KEY);
  const publicKeyRaw = base64UrlDecode(VAPID_PUBLIC_KEY);

  const privateKey = await crypto.subtle.importKey(
    "pkcs8",
    buildPkcs8(privateKeyRaw, publicKeyRaw),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );

  return privateKey;
}

function base64UrlDecode(str: string): Uint8Array {
  const padding = "=".repeat((4 - (str.length % 4)) % 4);
  const base64 = (str + padding).replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function base64UrlEncode(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

function buildPkcs8(privateKey: Uint8Array, publicKey: Uint8Array): ArrayBuffer {
  // Build PKCS8 from raw EC keys for P-256
  const pkcs8Header = new Uint8Array([
    0x30, 0x81, 0x87, 0x02, 0x01, 0x00, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86,
    0x48, 0xce, 0x3d, 0x02, 0x01, 0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d,
    0x03, 0x01, 0x07, 0x04, 0x6d, 0x30, 0x6b, 0x02, 0x01, 0x01, 0x04, 0x20,
  ]);
  const publicKeyPrefix = new Uint8Array([0xa1, 0x44, 0x03, 0x42, 0x00, 0x04]);

  const result = new Uint8Array(
    pkcs8Header.length + privateKey.length + publicKeyPrefix.length + publicKey.length
  );
  result.set(pkcs8Header, 0);
  result.set(privateKey, pkcs8Header.length);
  result.set(publicKeyPrefix, pkcs8Header.length + privateKey.length);
  result.set(
    publicKey.length === 65 ? publicKey.slice(1) : publicKey,
    pkcs8Header.length + privateKey.length + publicKeyPrefix.length
  );
  return result.buffer;
}

async function createVapidAuthHeader(endpoint: string, privateKey: CryptoKey): Promise<string> {
  const url = new URL(endpoint);
  const audience = `${url.protocol}//${url.host}`;
  const now = Math.floor(Date.now() / 1000);

  const header = { typ: "JWT", alg: "ES256" };
  const payload = { aud: audience, exp: now + 86400, sub: VAPID_SUBJECT };

  const encodedHeader = base64UrlEncode(new TextEncoder().encode(JSON.stringify(header)));
  const encodedPayload = base64UrlEncode(new TextEncoder().encode(JSON.stringify(payload)));

  const unsignedToken = `${encodedHeader}.${encodedPayload}`;
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    privateKey,
    new TextEncoder().encode(unsignedToken)
  );

  // Convert DER signature to raw r||s format
  const rawSig = derToRaw(new Uint8Array(signature));
  const encodedSignature = base64UrlEncode(rawSig);

  return `${unsignedToken}.${encodedSignature}`;
}

function derToRaw(der: Uint8Array): ArrayBuffer {
  // If it's already 64 bytes, it's raw
  if (der.length === 64) return der.buffer;

  // DER format: 0x30 [len] 0x02 [rLen] [r] 0x02 [sLen] [s]
  const raw = new Uint8Array(64);
  let offset = 2; // skip 0x30 and length

  // R value
  offset++; // skip 0x02
  const rLen = der[offset++];
  const rStart = rLen > 32 ? offset + (rLen - 32) : offset;
  const rDest = rLen < 32 ? 32 - rLen : 0;
  raw.set(der.slice(rStart, offset + rLen), rDest);
  offset += rLen;

  // S value
  offset++; // skip 0x02
  const sLen = der[offset++];
  const sStart = sLen > 32 ? offset + (sLen - 32) : offset;
  const sDest = sLen < 32 ? 64 - sLen : 32;
  raw.set(der.slice(sStart, offset + sLen), sDest);

  return raw.buffer;
}

async function sendPushNotification(
  subscription: { endpoint: string; keys_p256dh: string; keys_auth: string },
  payload: object
) {
  try {
    const privateKey = await importVapidKeys();
    const jwt = await createVapidAuthHeader(subscription.endpoint, privateKey);

    const response = await fetch(subscription.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        TTL: "86400",
        Authorization: `vapid t=${jwt}, k=${VAPID_PUBLIC_KEY}`,
      },
      body: JSON.stringify(payload),
    });

    return response.ok || response.status === 201;
  } catch (err) {
    console.error("Push send error:", err);
    return false;
  }
}

serve(async (req) => {
  try {
    const { type, record, old_record } = await req.json();

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    let notifications: { role: string; title: string; body: string; url: string; tag: string; restaurant_id: string; order_id?: string }[] = [];

    if (type === "INSERT" && record.restaurant_id && record.status === "nova") {
      // New order — notify kitchen & orders staff
      const orderId = record.id as string;
      const shortId = orderId.slice(0, 6);
      const total = record.total;

      notifications.push({
        role: "kitchen",
        title: "Nova narudžbina!",
        body: `#${shortId} — ${total} RSD${record.table_number ? ` (Sto ${record.table_number})` : ""}`,
        url: "/kitchen",
        tag: `order-${orderId}`,
        restaurant_id: record.restaurant_id,
      });

      notifications.push({
        role: "orders",
        title: "Nova narudžbina!",
        body: `#${shortId} — ${total} RSD`,
        url: "/orders",
        tag: `order-${orderId}`,
        restaurant_id: record.restaurant_id,
      });
    }

    if (type === "UPDATE" && record.status !== old_record?.status) {
      const orderId = record.id as string;
      const shortId = orderId.slice(0, 6);

      // Order ready — notify customer
      if (record.status === "gotova") {
        notifications.push({
          role: "customer",
          title: "Narudžbina gotova!",
          body: `Vaša narudžbina #${shortId} je spremna za preuzimanje.`,
          url: `/`,
          tag: `order-ready-${orderId}`,
          restaurant_id: record.restaurant_id,
          order_id: orderId,
        });
      }
    }

    let sent = 0;
    for (const notif of notifications) {
      let query = supabase
        .from("push_subscriptions")
        .select("endpoint, keys_p256dh, keys_auth")
        .eq("restaurant_id", notif.restaurant_id)
        .eq("role", notif.role)
        .eq("active", true);

      if (notif.order_id) {
        query = query.eq("order_id", notif.order_id);
      }

      const { data: subs } = await query;

      if (subs) {
        for (const sub of subs) {
          const ok = await sendPushNotification(sub, {
            title: notif.title,
            body: notif.body,
            url: notif.url,
            tag: notif.tag,
          });
          if (ok) sent++;
        }
      }
    }

    return new Response(JSON.stringify({ sent }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Edge function error:", err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
