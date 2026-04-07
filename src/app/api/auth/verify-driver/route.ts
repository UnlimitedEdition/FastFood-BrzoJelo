import { NextRequest, NextResponse } from "next/server";
import { verifyPin } from "@/lib/pin-hash";
import { getServiceClient } from "@/lib/api-auth";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const supabaseAdmin = getServiceClient();
    // Rate limiting
    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
    const { allowed } = checkRateLimit(`driver-login:${clientIp}`);
    if (!allowed) {
      return NextResponse.json({ error: "Previše pokušaja. Sačekajte 15 minuta." }, { status: 429 });
    }

    const { phone, pin } = await req.json();

    if (!phone?.trim() || !pin?.trim()) {
      return NextResponse.json({ error: "Nedostaju podaci" }, { status: 400 });
    }

    const { data: drivers } = await supabaseAdmin
      .from("drivers")
      .select("id, name, phone, pin, restaurant_id")
      .eq("phone", phone.trim())
      .eq("active", true);

    if (!drivers || drivers.length === 0) {
      return NextResponse.json({ error: "Pogrešan broj ili PIN" }, { status: 401 });
    }

    for (const driver of drivers) {
      const match = await verifyPin(pin.trim(), driver.pin);
      if (match) {
        // Audit log
        const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
        await supabaseAdmin.from("audit_log").insert({
          action: "driver_login",
          entity_type: "driver",
          entity_id: driver.id,
          ip_address: ip,
          user_agent: req.headers.get("user-agent") || "unknown",
          restaurant_id: driver.restaurant_id,
          metadata: { phone: driver.phone, name: driver.name },
        });

        return NextResponse.json({
          id: driver.id,
          name: driver.name,
          phone: driver.phone,
          restaurantId: driver.restaurant_id,
        });
      }
    }

    // Log failed attempt
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
    await supabaseAdmin.from("audit_log").insert({
      action: "driver_login_failed",
      entity_type: "driver",
      entity_id: null,
      ip_address: ip,
      user_agent: req.headers.get("user-agent") || "unknown",
      restaurant_id: drivers[0]?.restaurant_id || null,
      metadata: { phone: phone.trim() },
    });

    return NextResponse.json({ error: "Pogrešan broj ili PIN" }, { status: 401 });
  } catch {
    return NextResponse.json({ error: "Serverska greška" }, { status: 500 });
  }
}
