"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { ModuleKey } from "@/lib/types/database";

interface ModuleGateProps {
  moduleKey: ModuleKey;
  children: React.ReactNode;
}

export default function ModuleGate({ moduleKey, children }: ModuleGateProps) {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    async function check() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setAllowed(false); return; }

      const { data: restaurant } = await supabase
        .from("restaurants")
        .select("id")
        .eq("owner_id", user.id)
        .single();

      if (!restaurant) { setAllowed(false); return; }

      const { data: mod } = await supabase
        .from("restaurant_modules")
        .select("enabled")
        .eq("restaurant_id", restaurant.id)
        .eq("module_key", moduleKey)
        .eq("enabled", true)
        .maybeSingle();

      if (!mod) {
        router.replace("/admin/menu");
        return;
      }
      setAllowed(true);
    }
    check();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleKey]);

  if (allowed === null) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-muted">Učitavanje...</div>
      </div>
    );
  }

  if (!allowed) return null;

  return <>{children}</>;
}
