import { NextResponse } from "next/server";
import { asalPublik } from "@/lib/asal";
import { createClient } from "@/lib/supabase/server";

// Keluar dari perangkat ini, atau dari semua perangkat bila ?semua=1.
export async function POST(request: Request) {
  const supabase = await createClient();
  const semua = new URL(request.url).searchParams.get("semua") === "1";
  await supabase.auth.signOut({ scope: semua ? "global" : "local" });
  return NextResponse.redirect(new URL("/masuk", asalPublik(request)), { status: 303 });
}
