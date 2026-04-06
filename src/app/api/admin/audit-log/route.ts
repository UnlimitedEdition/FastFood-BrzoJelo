import { NextResponse } from "next/server";
import { getAuthenticatedAdmin, getServiceClient } from "@/lib/api-auth";

export async function GET() {
  const user = await getAuthenticatedAdmin();
  if (!user) {
    return NextResponse.json({ error: "Neovlascen pristup" }, { status: 401 });
  }

  const supabaseAdmin = getServiceClient();
  const { data } = await supabaseAdmin
    .from("audit_log")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(500);

  return NextResponse.json(data || []);
}
