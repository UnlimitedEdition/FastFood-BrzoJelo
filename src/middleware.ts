import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_ADMIN = [
  "/admin/menu", "/admin/qr", "/admin/analytics", "/admin/inventory",
  "/admin/marketing", "/admin/staff", "/admin/settings", "/admin/drivers", "/admin/audit",
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isAdminProtected = PROTECTED_ADMIN.some((p) => pathname.startsWith(p));
  const isSystemAdmin = pathname.startsWith("/system-admin");

  if (!isAdminProtected && !isSystemAdmin) return NextResponse.next();

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    return NextResponse.redirect(url);
  }

  // System admin routes — verify user is in system_admins table
  if (isSystemAdmin) {
    const { data: sysAdmin } = await supabase
      .from("system_admins")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (!sysAdmin) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/menu";
      return NextResponse.redirect(url);
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: ["/admin/:path*", "/system-admin/:path*"],
};
