import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";

export default async function Home() {
  // Redirect to the first (or default) restaurant menu
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const { data: restaurant } = await supabase
    .from("restaurants")
    .select("slug")
    .order("created_at")
    .limit(1)
    .single();

  if (restaurant) {
    redirect(`/r/${restaurant.slug}`);
  }

  // Fallback if no restaurants exist
  redirect("/admin/login");
}
