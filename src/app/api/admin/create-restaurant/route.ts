import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: NextRequest) {
  try {
    const { name, slug, address, phone, owner_email } = await req.json();

    if (!name?.trim() || !slug?.trim() || !owner_email?.trim()) {
      return NextResponse.json({ error: "Naziv, slug i email vlasnika su obavezni" }, { status: 400 });
    }

    // Check slug uniqueness
    const { data: existing } = await supabaseAdmin
      .from("restaurants")
      .select("id")
      .eq("slug", slug.trim())
      .single();

    if (existing) {
      return NextResponse.json({ error: "Slug vec postoji" }, { status: 400 });
    }

    // Create or find user
    let userId: string;

    // Try to find existing user by email
    const { data: users } = await supabaseAdmin.auth.admin.listUsers();
    const existingUser = users?.users?.find((u) => u.email === owner_email.trim());

    if (existingUser) {
      userId = existingUser.id;
    } else {
      // Create new user with random password (owner will reset via email)
      const tempPassword = crypto.randomUUID().slice(0, 16) + "Aa1!";
      const { data: newUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email: owner_email.trim(),
        password: tempPassword,
        email_confirm: true,
      });

      if (authError || !newUser?.user) {
        return NextResponse.json({ error: `Greska pri kreiranju korisnika: ${authError?.message}` }, { status: 500 });
      }
      userId = newUser.user.id;
    }

    // Create restaurant
    const { error: restError } = await supabaseAdmin.from("restaurants").insert({
      name: name.trim(),
      slug: slug.trim(),
      address: address?.trim() || "",
      phone: phone?.trim() || "",
      owner_id: userId,
      settings: {},
    });

    if (restError) {
      return NextResponse.json({ error: `Greska: ${restError.message}` }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Create restaurant error:", err);
    return NextResponse.json({ error: "Serverska greska" }, { status: 500 });
  }
}
