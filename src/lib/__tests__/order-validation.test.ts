import { describe, it, expect } from "vitest";

// Simulate order validation logic from /api/orders
function validateOrder(body: {
  restaurant_slug?: string;
  items?: { menu_item_id: string; quantity: number }[];
  type?: string;
  address?: string;
  customer_phone?: string;
  customer_lat?: number | null;
  customer_lng?: number | null;
}): { valid: boolean; error?: string } {
  if (!body.restaurant_slug || !body.items || !Array.isArray(body.items) || body.items.length === 0) {
    return { valid: false, error: "Nedostaju podaci" };
  }

  if (body.type === "dostava") {
    if (!body.address?.trim()) {
      return { valid: false, error: "Adresa za dostavu je obavezna" };
    }
    if (!body.customer_phone?.trim()) {
      return { valid: false, error: "Telefon za dostavu je obavezan" };
    }
  }

  return { valid: true };
}

function checkMinOrder(total: number, minDeliveryOrder: number, type: string): string | null {
  if (type === "dostava" && minDeliveryOrder > 0 && total < minDeliveryOrder) {
    return `Minimalna narudžbina za dostavu je ${minDeliveryOrder} RSD`;
  }
  return null;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function checkDeliveryZone(
  restaurantLat: number | null,
  restaurantLng: number | null,
  customerLat: number | null,
  customerLng: number | null,
  deliveryRadius: number,
  type: string
): string | null {
  if (type !== "dostava") return null;
  if (!restaurantLat || !restaurantLng || !customerLat || !customerLng) return null;
  if (deliveryRadius <= 0) return null;

  const dist = haversineKm(restaurantLat, restaurantLng, customerLat, customerLng);
  if (dist > deliveryRadius) {
    return `Adresa je van zone dostave (${deliveryRadius} km). Udaljenost: ${dist.toFixed(1)} km`;
  }
  return null;
}

describe("order validation", () => {
  it("rejects empty items", () => {
    const r = validateOrder({ restaurant_slug: "test", items: [] });
    expect(r.valid).toBe(false);
  });

  it("rejects missing slug", () => {
    const r = validateOrder({ items: [{ menu_item_id: "x", quantity: 1 }] });
    expect(r.valid).toBe(false);
  });

  it("accepts valid dine-in order", () => {
    const r = validateOrder({
      restaurant_slug: "test",
      items: [{ menu_item_id: "x", quantity: 1 }],
      type: "na_mestu",
    });
    expect(r.valid).toBe(true);
  });

  it("rejects delivery without address", () => {
    const r = validateOrder({
      restaurant_slug: "test",
      items: [{ menu_item_id: "x", quantity: 1 }],
      type: "dostava",
      customer_phone: "0641234567",
    });
    expect(r.valid).toBe(false);
    expect(r.error).toContain("Adresa");
  });

  it("rejects delivery without phone", () => {
    const r = validateOrder({
      restaurant_slug: "test",
      items: [{ menu_item_id: "x", quantity: 1 }],
      type: "dostava",
      address: "Knez Mihailova 10",
    });
    expect(r.valid).toBe(false);
    expect(r.error).toContain("Telefon");
  });

  it("accepts valid delivery order", () => {
    const r = validateOrder({
      restaurant_slug: "test",
      items: [{ menu_item_id: "x", quantity: 1 }],
      type: "dostava",
      address: "Knez Mihailova 10",
      customer_phone: "0641234567",
    });
    expect(r.valid).toBe(true);
  });
});

describe("minimum delivery order", () => {
  it("rejects below minimum", () => {
    const err = checkMinOrder(400, 500, "dostava");
    expect(err).toContain("500 RSD");
  });

  it("accepts at minimum", () => {
    expect(checkMinOrder(500, 500, "dostava")).toBeNull();
  });

  it("skips check for non-delivery", () => {
    expect(checkMinOrder(100, 500, "na_mestu")).toBeNull();
  });

  it("skips check if min is 0", () => {
    expect(checkMinOrder(100, 0, "dostava")).toBeNull();
  });
});

describe("delivery zone check", () => {
  const rLat = 44.8176;
  const rLng = 20.4569;

  it("rejects if customer is outside radius", () => {
    const err = checkDeliveryZone(rLat, rLng, 44.7000, 20.3000, 5, "dostava");
    expect(err).toContain("van zone dostave");
  });

  it("accepts if customer is inside radius", () => {
    const err = checkDeliveryZone(rLat, rLng, 44.8200, 20.4600, 5, "dostava");
    expect(err).toBeNull();
  });

  it("skips if not delivery type", () => {
    const err = checkDeliveryZone(rLat, rLng, 44.0, 20.0, 5, "na_mestu");
    expect(err).toBeNull();
  });

  it("skips if no GPS coordinates", () => {
    const err = checkDeliveryZone(rLat, rLng, null, null, 5, "dostava");
    expect(err).toBeNull();
  });

  it("skips if radius is 0", () => {
    const err = checkDeliveryZone(rLat, rLng, 44.0, 20.0, 0, "dostava");
    expect(err).toBeNull();
  });
});
