import { NextResponse } from "next/server";
import { asalPublik } from "@/lib/asal";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const origin = asalPublik(request);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback` },
  });

  if (error || !data?.url) {
    return NextResponse.json(
      { galat: "Masuk dengan Google belum tersedia. Gunakan kode email di bawah." },
      { status: 400 },
    );
  }

  return NextResponse.json({ url: data.url });
}
