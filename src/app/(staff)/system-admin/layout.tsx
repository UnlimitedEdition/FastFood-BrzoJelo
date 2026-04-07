import SystemAdminShell from "@/components/system-admin-shell";

export default function SystemAdminLayout({ children }: { children: React.ReactNode }) {
  return <SystemAdminShell>{children}</SystemAdminShell>;
}
