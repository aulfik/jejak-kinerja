import { NextResponse } from "next/server";
import { asalPublik } from "@/lib/asal";
import { createClient } from "@/lib/supabase/server";

// Keluar dari perangkat ini, atau dari semua perangkat bila ?semua=1.
export async function POST(request: Request) {
  const supabase = await createClient();
  const semua = new URL(request.url).searchParams.get("semua") === "1";
  await supabase.auth.signOut({ scope: semua ? "global" : "local" });
  const origin = asalPublik(request);
  const res = NextResponse.redirect(new URL("/masuk", origin), { status: 303 });
  res.cookies.delete({ name: "jk_drive_oauth", path: "/api/integrasi/drive" });
  if (origin.startsWith("https://") || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
    res.headers.set("Clear-Site-Data", '"storage", "cache"');
  }
  return res;
}
