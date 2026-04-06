export function getDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000; // Earth radius in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function checkLocation(
  restaurantLat: number,
  restaurantLng: number,
  radius: number
): Promise<{ inRange: boolean; distance: number }> {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) {
      resolve({ inRange: false, distance: -1 });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const distance = getDistanceMeters(
          pos.coords.latitude,
          pos.coords.longitude,
          restaurantLat,
          restaurantLng
        );
        resolve({ inRange: distance <= radius, distance: Math.round(distance) });
      },
      () => {
        resolve({ inRange: false, distance: -1 });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  });
}
