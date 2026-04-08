import { NextRequest, NextResponse } from "next/server";
import { getServiceClient } from "@/lib/api-auth";
import { checkRateLimit } from "@/lib/rate-limit";

type Action = "accept" | "pickup" | "advance" | "gps";

interface DeliveryRequest {
  action: Action;
  driver_id: string;
  delivery_id: string;
  lat?: number;
  lng?: number;
  photo_url?: string;
}

// Verify driver exists and is active, return driver record
async function verifyDriver(supabase: ReturnType<typeof getServiceClient>, driverId: string) {
  const { data } = await supabase
    .from("drivers")
    .select("id, restaurant_id")
    .eq("id", driverId)
    .eq("active", true)
    .single();
  return data;
}

// Verify delivery belongs to driver (or is unassigned for accept)
async function getDelivery(supabase: ReturnType<typeof getServiceClient>, deliveryId: string) {
  const { data } = await supabase
    .from("deliveries")
    .select("id, driver_id, status, order_id")
    .eq("id", deliveryId)
    .single();
  return data;
}

export async function POST(req: NextRequest) {
  try {
    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
      || req.headers.get("x-real-ip") || "unknown";
    const { allowed } = checkRateLimit(`delivery:${clientIp}`);
    if (!allowed) {
      return NextResponse.json({ error: "Previse zahteva. Sacekajte." }, { status: 429 });
    }

    const supabaseAdmin = getServiceClient();
    const body: DeliveryRequest = await req.json();
    const { action, driver_id, delivery_id } = body;

    if (!action || !driver_id || !delivery_id) {
      return NextResponse.json({ error: "Nedostaju podaci" }, { status: 400 });
    }

    // Verify driver
    const driver = await verifyDriver(supabaseAdmin, driver_id);
    if (!driver) {
      return NextResponse.json({ error: "Neispravan dostavljac" }, { status: 401 });
    }

    // Get delivery
    const delivery = await getDelivery(supabaseAdmin, delivery_id);
    if (!delivery) {
      return NextResponse.json({ error: "Dostava nije pronadjena" }, { status: 404 });
    }

    switch (action) {
      case "accept": {
        if (delivery.driver_id) {
          return NextResponse.json({ error: "Dostava je vec prihvacena" }, { status: 409 });
        }
        if (delivery.status !== "ceka") {
          return NextResponse.json({ error: "Dostava nije u statusu cekanja" }, { status: 400 });
        }
        const { error } = await supabaseAdmin.from("deliveries").update({
          driver_id: driver_id,
          accepted_at: new Date().toISOString(),
        }).eq("id", delivery_id);
        if (error) {
          return NextResponse.json({ error: "Greska pri prihvatanju" }, { status: 500 });
        }
        return NextResponse.json({ ok: true });
      }

      case "pickup": {
        if (delivery.driver_id !== driver_id) {
          return NextResponse.json({ error: "Ova dostava nije vasa" }, { status: 403 });
        }
        if (delivery.status !== "ceka") {
          return NextResponse.json({ error: "Dostava nije spremna za preuzimanje" }, { status: 400 });
        }
        const { error } = await supabaseAdmin.from("deliveries").update({
          status: "preuzeta",
          picked_up_at: new Date().toISOString(),
        }).eq("id", delivery_id);
        if (error) {
          return NextResponse.json({ error: "Greska pri preuzimanju" }, { status: 500 });
        }
        return NextResponse.json({ ok: true });
      }

      case "advance": {
        if (delivery.driver_id !== driver_id) {
          return NextResponse.json({ error: "Ova dostava nije vasa" }, { status: 403 });
        }
        const STATUS_FLOW: Record<string, string> = {
          preuzeta: "na_putu",
          na_putu: "dostavljena",
        };
        const nextStatus = STATUS_FLOW[delivery.status];
        if (!nextStatus) {
          return NextResponse.json({ error: "Ne moze se promeniti status" }, { status: 400 });
        }

        // Save photo record if provided
        if (body.photo_url && nextStatus === "dostavljena") {
          await supabaseAdmin.from("delivery_photos").insert({
            delivery_id: delivery_id,
            photo_url: body.photo_url,
          });
        }

        // Update delivery status
        const { error } = await supabaseAdmin.from("deliveries").update({
          status: nextStatus,
          ...(nextStatus === "dostavljena" ? { delivered_at: new Date().toISOString() } : {}),
        }).eq("id", delivery_id);
        if (error) {
          return NextResponse.json({ error: "Greska pri promeni statusa" }, { status: 500 });
        }

        // On completion: update order + record earnings
        if (nextStatus === "dostavljena") {
          // Set order status to recepcija
          await supabaseAdmin.from("orders")
            .update({ status: "recepcija" })
            .eq("id", delivery.order_id);

          // Fetch order total for earnings calculation
          const { data: order } = await supabaseAdmin
            .from("orders")
            .select("total")
            .eq("id", delivery.order_id)
            .single();

          if (order) {
            const earningsAmount = Number(order.total) * 0.15;
            await supabaseAdmin.from("driver_earnings").insert({
              driver_id: driver_id,
              order_id: delivery.order_id,
              delivery_id: delivery_id,
              amount: Math.round(earningsAmount),
            });
          }
        }

        return NextResponse.json({ ok: true });
      }

      case "gps": {
        if (delivery.driver_id !== driver_id) {
          return NextResponse.json({ error: "Ova dostava nije vasa" }, { status: 403 });
        }
        if (delivery.status !== "na_putu") {
          return NextResponse.json({ ok: true }); // Silently ignore GPS for non-active
        }
        if (typeof body.lat !== "number" || typeof body.lng !== "number") {
          return NextResponse.json({ error: "Nedostaju GPS koordinate" }, { status: 400 });
        }
        await supabaseAdmin.from("deliveries").update({
          lat: body.lat,
          lng: body.lng,
        }).eq("id", delivery_id);
        return NextResponse.json({ ok: true });
      }

      default:
        return NextResponse.json({ error: "Nepoznata akcija" }, { status: 400 });
    }
  } catch (err) {
    console.error("Delivery API error:", err);
    return NextResponse.json({ error: "Serverska greska" }, { status: 500 });
  }
}
