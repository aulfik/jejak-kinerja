import { NextResponse } from "next/server";
import { asalPublik } from "@/lib/asal";
import { tujuanNextAman } from "@/lib/mcp-oauth";
import { createClient } from "@/lib/supabase/server";

// Tujuan redirect setelah masuk dengan Google atau tautan email.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const origin = asalPublik(request);
  const code = searchParams.get("code");
  const nextAman = tujuanNextAman(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${nextAman}`);
    }
  }

  return NextResponse.redirect(`${origin}/masuk?galat=1`);
}
