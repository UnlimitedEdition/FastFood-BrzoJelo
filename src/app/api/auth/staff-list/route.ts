import { NextRequest, NextResponse } from "next/server";
import { getServiceClient } from "@/lib/api-auth";

// Returns list of active staff names for a role (no PINs!)
export async function GET(req: NextRequest) {
  const supabaseAdmin = getServiceClient();
  const role = req.nextUrl.searchParams.get("role");

  if (!role || !["kitchen", "reception"].includes(role)) {
    return NextResponse.json({ error: "Nedostaje role" }, { status: 400 });
  }

  const { data } = await supabaseAdmin
    .from("staff_pins")
    .select("id, name, restaurant_id")
    .eq("role", role)
    .eq("active", true)
    .order("name");

  return NextResponse.json(data || []);
}
