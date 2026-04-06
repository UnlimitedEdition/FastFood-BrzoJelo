import { NextRequest, NextResponse } from "next/server";

const CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME;
const API_KEY = process.env.CLOUDINARY_API_KEY;
const API_SECRET = process.env.CLOUDINARY_API_SECRET;

export async function POST(req: NextRequest) {
  if (!CLOUD_NAME || !API_KEY || !API_SECRET) {
    return NextResponse.json({ error: "Cloudinary nije konfigurisan" }, { status: 500 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "Fajl nije prosledjen" }, { status: 400 });
    }

    // Validate file type
    if (!file.type.startsWith("image/")) {
      return NextResponse.json({ error: "Samo slike su dozvoljene" }, { status: 400 });
    }

    // Validate size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "Maksimalna veličina je 5MB" }, { status: 400 });
    }

    // Generate signature for Cloudinary upload
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = "brzojelo-menu";

    // Create signature
    const signatureStr = `folder=${folder}&timestamp=${timestamp}${API_SECRET}`;
    const encoder = new TextEncoder();
    const data = encoder.encode(signatureStr);
    const hashBuffer = await crypto.subtle.digest("SHA-1", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const signature = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");

    // Upload to Cloudinary
    const cloudFormData = new FormData();
    cloudFormData.append("file", file);
    cloudFormData.append("api_key", API_KEY);
    cloudFormData.append("timestamp", timestamp.toString());
    cloudFormData.append("signature", signature);
    cloudFormData.append("folder", folder);

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
      { method: "POST", body: cloudFormData }
    );

    const result = await res.json();

    if (!res.ok) {
      return NextResponse.json({ error: "Upload neuspešan" }, { status: 500 });
    }

    return NextResponse.json({ url: result.secure_url });
  } catch {
    return NextResponse.json({ error: "Serverska greška" }, { status: 500 });
  }
}
