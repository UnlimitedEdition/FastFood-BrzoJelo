import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";

// Server-side admin auth check for API routes
export async function getAuthenticatedAdmin() {
  const cookieStore = await cookies();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll() {
          // API routes don't need to set cookies
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

// Check if user is a system admin
export async function isSystemAdmin(userId: string) {
  const supabaseAdmin = getServiceClient();
  const { data } = await supabaseAdmin
    .from("system_admins")
    .select("id")
    .eq("user_id", userId)
    .single();
  return !!data;
}

// Service client (for operations that need elevated privileges)
export function getServiceClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  }
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key);
}
