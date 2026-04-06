"use client";

import { usePathname } from "next/navigation";
import { AdminNav } from "@/components/admin-nav";

export default function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  // AdminNav on admin management pages, orders, and station pages
  const showNav =
    (pathname.startsWith("/admin/") &&
      pathname !== "/admin/login" &&
      pathname !== "/admin/pickup" &&
      !pathname.startsWith("/system-admin")) ||
    pathname.startsWith("/station/") ||
    pathname === "/orders";

  return (
    <>
      {showNav && <AdminNav />}
      <main className="flex-1">{children}</main>
    </>
  );
}
