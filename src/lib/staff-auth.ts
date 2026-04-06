export interface StaffSession {
  id: string;
  name: string;
  role: "kitchen" | "reception";
  restaurantId: string;
}

const STORAGE_KEY = "brzojelo-staff";

export function getStaffSession(): StaffSession | null {
  if (typeof window === "undefined") return null;
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return null;
  try {
    return JSON.parse(saved);
  } catch {
    return null;
  }
}

export function saveStaffSession(session: StaffSession) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clearStaffSession() {
  localStorage.removeItem(STORAGE_KEY);
}

export async function verifyStaffPin(
  pin: string,
  role: "kitchen" | "reception",
  staffId?: string
): Promise<StaffSession | null> {
  try {
    const res = await fetch("/api/auth/verify-staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin, role, staff_id: staffId || null }),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export interface StaffListItem {
  id: string;
  name: string;
  restaurant_id: string;
}

export async function fetchStaffList(role: "kitchen" | "reception"): Promise<StaffListItem[]> {
  try {
    const res = await fetch(`/api/auth/staff-list?role=${role}`);
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}
