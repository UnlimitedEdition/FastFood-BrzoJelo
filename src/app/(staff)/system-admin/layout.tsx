import SystemAdminShell from "@/components/system-admin-shell";

export const dynamic = "force-dynamic";

export default function SystemAdminLayout({ children }: { children: React.ReactNode }) {
  return <SystemAdminShell>{children}</SystemAdminShell>;
}
