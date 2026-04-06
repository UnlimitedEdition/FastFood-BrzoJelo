const KEY = "brzojelo-recent-orders";

interface RecentOrder {
  orderId: string;
  restaurantSlug: string;
  total: number;
  createdAt: string;
}

export function saveRecentOrder(order: RecentOrder) {
  const existing = getRecentOrders();
  const updated = [order, ...existing.filter((o) => o.orderId !== order.orderId)].slice(0, 10);
  localStorage.setItem(KEY, JSON.stringify(updated));
}

export function getRecentOrders(): RecentOrder[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}

export function getActiveOrdersForSlug(slug: string): RecentOrder[] {
  // Return orders from last 2 hours for this restaurant
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  return getRecentOrders().filter(
    (o) => o.restaurantSlug === slug && new Date(o.createdAt).getTime() > cutoff
  );
}
