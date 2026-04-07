import { NextRequest, NextResponse } from "next/server";
import { verifyPin } from "@/lib/pin-hash";
import { getServiceClient } from "@/lib/api-auth";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const supabaseAdmin = getServiceClient();
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
    const { allowed } = checkRateLimit(`staff-login:${ip}`);
    if (!allowed) {
      return NextResponse.json({ error: "Previše pokušaja. Sačekajte 15 minuta." }, { status: 429 });
    }

    const { pin, role, staff_id } = await req.json();

    if (!pin || !role || !["kitchen", "reception"].includes(role)) {
      return NextResponse.json({ error: "Nedostaju podaci" }, { status: 400 });
    }

    // If staff_id provided, verify only that specific person's PIN
    if (staff_id) {
      const { data: staff } = await supabaseAdmin
        .from("staff_pins")
        .select("id, name, restaurant_id, pin_hash, role")
        .eq("id", staff_id)
        .eq("role", role)
        .eq("active", true)
        .single();

      if (!staff) {
        return NextResponse.json({ error: "Radnik nije pronađen" }, { status: 404 });
      }

      const match = await verifyPin(pin, staff.pin_hash);
      if (match) {
        await supabaseAdmin.from("audit_log").insert({
          action: "staff_login",
          entity_type: "staff",
          entity_id: staff.id,
          ip_address: ip,
          user_agent: req.headers.get("user-agent") || "unknown",
          restaurant_id: staff.restaurant_id,
          metadata: { name: staff.name, role: staff.role },
        });

        return NextResponse.json({
          id: staff.id,
          name: staff.name,
          role: staff.role,
          restaurantId: staff.restaurant_id,
        });
      }

      await supabaseAdmin.from("audit_log").insert({
        action: "staff_login_failed",
        entity_type: "staff",
        entity_id: staff.id,
        ip_address: ip,
        user_agent: req.headers.get("user-agent") || "unknown",
        restaurant_id: staff.restaurant_id,
        metadata: { name: staff.name, role: staff.role },
      });

      return NextResponse.json({ error: "Pogrešan PIN" }, { status: 401 });
    }

    // Fallback: try all staff PINs for the role (backward compat)
    const { data: staffPins } = await supabaseAdmin
      .from("staff_pins")
      .select("id, name, restaurant_id, pin_hash, role")
      .eq("role", role)
      .eq("active", true);

    if (!staffPins || staffPins.length === 0) {
      return NextResponse.json({ error: "Pogrešan PIN" }, { status: 401 });
    }

    for (const staff of staffPins) {
      const match = await verifyPin(pin, staff.pin_hash);
      if (match) {
        await supabaseAdmin.from("audit_log").insert({
          action: "staff_login",
          entity_type: "staff",
          entity_id: staff.id,
          ip_address: ip,
          user_agent: req.headers.get("user-agent") || "unknown",
          restaurant_id: staff.restaurant_id,
          metadata: { name: staff.name, role: staff.role },
        });

        return NextResponse.json({
          id: staff.id,
          name: staff.name,
          role: staff.role,
          restaurantId: staff.restaurant_id,
        });
      }
    }

    await supabaseAdmin.from("audit_log").insert({
      action: "staff_login_failed",
      entity_type: "staff",
      entity_id: null,
      ip_address: ip,
      user_agent: req.headers.get("user-agent") || "unknown",
      restaurant_id: staffPins[0]?.restaurant_id || null,
      metadata: { role },
    });

    return NextResponse.json({ error: "Pogrešan PIN" }, { status: 401 });
  } catch {
    return NextResponse.json({ error: "Serverska greška" }, { status: 500 });
  }
}
