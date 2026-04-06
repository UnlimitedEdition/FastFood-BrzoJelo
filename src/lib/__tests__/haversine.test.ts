import { describe, it, expect } from "vitest";

// Extract haversine from orders route for testing
function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

describe("haversine distance calculation", () => {
  it("same point returns 0", () => {
    expect(haversineKm(44.8176, 20.4569, 44.8176, 20.4569)).toBe(0);
  });

  it("Belgrade center to Novi Beograd (~5km)", () => {
    // Knez Mihailova to Blok 45
    const dist = haversineKm(44.8176, 20.4569, 44.7937, 20.4002);
    expect(dist).toBeGreaterThan(3);
    expect(dist).toBeLessThan(7);
  });

  it("Belgrade to Nis (~240km)", () => {
    const dist = haversineKm(44.8176, 20.4569, 43.3209, 21.8954);
    expect(dist).toBeGreaterThan(200);
    expect(dist).toBeLessThan(280);
  });

  it("short distance (~1km)", () => {
    // ~1km apart in Belgrade
    const dist = haversineKm(44.8176, 20.4569, 44.8230, 20.4650);
    expect(dist).toBeGreaterThan(0.5);
    expect(dist).toBeLessThan(2);
  });

  it("rejects delivery outside 5km radius", () => {
    const restaurantLat = 44.8176;
    const restaurantLng = 20.4569;
    const deliveryRadius = 5; // km

    // Customer far away (~15km)
    const dist = haversineKm(restaurantLat, restaurantLng, 44.7000, 20.3000);
    expect(dist > deliveryRadius).toBe(true);
  });

  it("accepts delivery inside 5km radius", () => {
    const restaurantLat = 44.8176;
    const restaurantLng = 20.4569;
    const deliveryRadius = 5;

    // Customer nearby (~1km)
    const dist = haversineKm(restaurantLat, restaurantLng, 44.8200, 20.4600);
    expect(dist < deliveryRadius).toBe(true);
  });
});
