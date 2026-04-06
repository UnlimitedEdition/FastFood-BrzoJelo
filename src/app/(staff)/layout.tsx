"use client";

import { usePathname } from "next/navigation";
import { AdminNav } from "@/components/admin-nav";

export default function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  // AdminNav only on admin management pages, NOT on login/pickup/system-admin/kitchen/driver/orders
  const showNav =
    pathname.startsWith("/admin/") &&
    pathname !== "/admin/login" &&
    pathname !== "/admin/pickup" &&
    !pathname.startsWith("/system-admin");

  return (
    <>
      {showNav && <AdminNav />}
      <main className="flex-1">{children}</main>
    </>
  );
}
