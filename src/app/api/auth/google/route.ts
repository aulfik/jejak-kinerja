import { NextResponse } from "next/server";
import { asalPublik } from "@/lib/asal";
import { tujuanNextAman } from "@/lib/mcp-oauth";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const origin = asalPublik(request);
  const body = (await request.json().catch(() => null)) as { next?: string } | null;
  const nextAman = tujuanNextAman(body?.next);
  const redirectTo =
    nextAman !== "/"
      ? `${origin}/auth/callback?next=${encodeURIComponent(nextAman)}`
      : `${origin}/auth/callback`;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo },
  });

  if (error || !data?.url) {
    return NextResponse.json(
      { galat: "Masuk dengan Google belum tersedia. Gunakan kode email di bawah." },
      { status: 400 },
    );
  }

  return NextResponse.json({ url: data.url });
}
