import { NextRequest, NextResponse } from "next/server";
import { getServiceClient } from "@/lib/api-auth";
import { checkRateLimit } from "@/lib/rate-limit";

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const VALID_ORDER_TYPES = ["na_mestu", "za_poneti", "dostava"];

export async function POST(req: NextRequest) {
  try {
    // --- Rate limiting ---
    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
    const { allowed } = checkRateLimit(`order:${clientIp}`);
    if (!allowed) {
      return NextResponse.json({ error: "Previse narudzbina u kratkom roku. Sacekajte par minuta." }, { status: 429 });
    }

    const supabaseAdmin = getServiceClient();
    const body = await req.json();
    const { restaurant_slug, items, table_number, type, customer_phone, notes, address, customer_lat, customer_lng } = body;

    // --- Basic validation ---
    if (!restaurant_slug || !items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Nedostaju podaci za narudzbinu" }, { status: 400 });
    }

    // --- Order type validation ---
    if (type && !VALID_ORDER_TYPES.includes(type)) {
      return NextResponse.json({ error: "Nevalidan tip narudzbine" }, { status: 400 });
    }

    // --- Input length limits ---
    if (items.length > 50) {
      return NextResponse.json({ error: "Maksimalno 50 stavki po narudzbini" }, { status: 400 });
    }
    if (notes && typeof notes === "string" && notes.length > 500) {
      return NextResponse.json({ error: "Napomena ne sme biti duza od 500 karaktera" }, { status: 400 });
    }
    if (address && typeof address === "string" && address.length > 200) {
      return NextResponse.json({ error: "Adresa ne sme biti duza od 200 karaktera" }, { status: 400 });
    }
    if (customer_phone && typeof customer_phone === "string" && customer_phone.length > 20) {
      return NextResponse.json({ error: "Neispravan broj telefona" }, { status: 400 });
    }

    // --- Get restaurant ---
    const { data: restaurant, error: restError } = await supabaseAdmin
      .from("restaurants")
      .select("id, settings, lat, lng")
      .eq("slug", restaurant_slug)
      .single();

    if (!restaurant || restError) {
      return NextResponse.json({ error: "Restoran nije pronadjen" }, { status: 404 });
    }

    const settings = (restaurant.settings || {}) as Record<string, unknown>;

    // --- Delivery validation ---
    if (type === "dostava") {
      if (!address?.trim()) {
        return NextResponse.json({ error: "Adresa za dostavu je obavezna" }, { status: 400 });
      }
      if (!customer_phone?.trim()) {
        return NextResponse.json({ error: "Telefon za dostavu je obavezan" }, { status: 400 });
      }
    }

    // --- Fetch menu items and validate prices ---
    const menuItemIds = items.map((i: { menu_item_id: string }) => i.menu_item_id);
    const { data: menuItems, error: menuError } = await supabaseAdmin
      .from("menu_items")
      .select("id, price, available, name")
      .eq("restaurant_id", restaurant.id)
      .in("id", menuItemIds);

    if (menuError || !menuItems) {
      console.error("Menu items fetch error:", menuError);
      return NextResponse.json({ error: "Greska pri proveri stavki menija" }, { status: 500 });
    }

    const priceMap = new Map(menuItems.map((mi) => [mi.id, mi]));

    let serverTotal = 0;
    const validatedItems: {
      menu_item_id: string; quantity: number; price: number; notes: string | null;
      variant_id: string | null; addon_ids: string[]; variant_name: string | null;
      addon_names: string[]; base_price: number; addons_price: number;
    }[] = [];
    const unavailable: string[] = [];

    for (const item of items) {
      const mi = priceMap.get(item.menu_item_id);
      if (!mi) {
        return NextResponse.json({ error: `Stavka ne postoji u meniju` }, { status: 400 });
      }
      if (!mi.available) {
        unavailable.push(mi.name);
      }

      // Quantity validation — must be positive integer, max 99
      const qty = Math.floor(Number(item.quantity));
      if (!qty || qty < 1 || qty > 99) {
        return NextResponse.json({ error: `Nevalidna kolicina za stavku "${mi.name}". Dozvoljeno: 1-99.` }, { status: 400 });
      }

      let basePrice = Number(mi.price);
      let variantName: string | null = null;
      let addonsPrice = 0;
      const addonNames: string[] = [];

      // Validate variant
      if (item.variant_id) {
        const { data: variant } = await supabaseAdmin
          .from("menu_item_variants")
          .select("id, name, price")
          .eq("id", item.variant_id)
          .eq("menu_item_id", mi.id)
          .single();
        if (variant) {
          basePrice = Number(variant.price);
          variantName = variant.name;
        }
      }

      // Validate addons (must belong to same restaurant and be available)
      if (item.addon_ids && item.addon_ids.length > 0) {
        if (item.addon_ids.length > 20) {
          return NextResponse.json({ error: "Maksimalno 20 dodataka po stavci" }, { status: 400 });
        }
        const { data: addonData } = await supabaseAdmin
          .from("menu_item_addons")
          .select("id, name, price")
          .in("id", item.addon_ids)
          .eq("restaurant_id", restaurant.id)
          .eq("available", true);
        if (addonData) {
          for (const addon of addonData) {
            addonsPrice += Number(addon.price);
            addonNames.push(addon.name);
          }
        }
      }

      const totalItemPrice = basePrice + addonsPrice;
      serverTotal += totalItemPrice * qty;

      validatedItems.push({
        menu_item_id: mi.id, quantity: qty, price: totalItemPrice, notes: item.notes || null,
        variant_id: item.variant_id || null, addon_ids: item.addon_ids || [],
        variant_name: variantName, addon_names: addonNames,
        base_price: basePrice, addons_price: addonsPrice,
      });
    }

    if (unavailable.length > 0) {
      return NextResponse.json({ error: `Nedostupne stavke: ${unavailable.join(", ")}` }, { status: 400 });
    }

    // --- Delivery zone checks ---
    if (type === "dostava") {
      const minOrder = Number(settings.minDeliveryOrder) || 0;
      if (minOrder > 0 && serverTotal < minOrder) {
        return NextResponse.json({ error: `Minimalna narudzbina za dostavu je ${minOrder} RSD` }, { status: 400 });
      }

      const radius = Number(settings.deliveryRadius) || 0;
      if (radius > 0 && restaurant.lat && restaurant.lng && customer_lat && customer_lng) {
        const dist = haversineKm(restaurant.lat, restaurant.lng, Number(customer_lat), Number(customer_lng));
        if (dist > radius) {
          return NextResponse.json({ error: `Van zone dostave (${radius} km). Udaljenost: ${dist.toFixed(1)} km` }, { status: 400 });
        }
      }
    }

    // --- Create order ---
    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .insert({
        restaurant_id: restaurant.id,
        table_number: table_number || null,
        status: "nova",
        total: serverTotal,
        type: type || "na_mestu",
        customer_phone: customer_phone || null,
        notes: notes || null,
      })
      .select("id")
      .single();

    if (orderError || !order) {
      console.error("Order insert error:", orderError);
      return NextResponse.json({ error: `Greska pri kreiranju narudzbine: ${orderError?.message || "unknown"}` }, { status: 500 });
    }

    // --- Insert order items ---
    const { error: itemsError } = await supabaseAdmin.from("order_items").insert(
      validatedItems.map((vi) => ({ order_id: order.id, ...vi }))
    );
    if (itemsError) {
      console.error("Order items insert error:", itemsError);
    }

    // --- Create delivery record ---
    if (type === "dostava" && address?.trim()) {
      const { error: delError } = await supabaseAdmin.from("deliveries").insert({
        order_id: order.id,
        address: address.trim(),
        status: "ceka",
      });
      if (delError) {
        console.error("Delivery insert error:", delError);
      }
    }

    // --- Upsert customer for loyalty ---
    if (customer_phone?.trim()) {
      await supabaseAdmin.from("customers").upsert(
        { phone: customer_phone.trim(), restaurant_id: restaurant.id, points: 0 },
        { onConflict: "phone,restaurant_id", ignoreDuplicates: true }
      ).then(({ error }) => { if (error) console.error("Customer upsert error:", error); });
    }

    // --- Audit log (non-blocking — NEVER crashes order) ---
    try {
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
        || req.headers.get("x-real-ip") || "unknown";
      supabaseAdmin.from("audit_log").insert({
        action: "order_created",
        entity_type: "order",
        entity_id: order.id,
        ip_address: ip,
        user_agent: req.headers.get("user-agent") || "unknown",
        restaurant_id: restaurant.id,
        metadata: { type, total: serverTotal, items_count: validatedItems.length },
      }).then(({ error }) => { if (error) console.error("Audit log error:", error); });
    } catch {
      // Audit log failure must NEVER block an order
    }

    return NextResponse.json({ order_id: order.id, total: serverTotal });
  } catch (err) {
    console.error("Order creation error:", err);
    return NextResponse.json({ error: "Serverska greska. Pokusajte ponovo." }, { status: 500 });
  }
}
