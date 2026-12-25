import { NextResponse } from "next/server";
import { asalPublik } from "@/lib/asal";
import { createClient } from "@/lib/supabase/server";

/**
 * Cookie sesi Supabase: `sb-<ref>-auth-token`, potongannya (`.0`, `.1`, ...),
 * dan verifier PKCE `sb-<ref>-auth-token-code-verifier`.
 */
export function daftarCookieSesi(headerCookie: string): string[] {
  return headerCookie
    .split(";")
    .map((bagian) => bagian.split("=")[0].trim())
    .filter((nama) => nama.startsWith("sb-") && (nama.includes("-auth-token") || nama.includes("-code-verifier")));
}

// Keluar dari perangkat ini, atau dari semua perangkat bila ?semua=1.
export async function POST(request: Request) {
  const semua = new URL(request.url).searchParams.get("semua") === "1";
  const namaSesi = daftarCookieSesi(request.headers.get("cookie") || "");

  try {
    const supabase = await createClient();
    await supabase.auth.signOut({ scope: semua ? "global" : "local" });
  } catch (galat) {
    // Sesi bisa saja sudah tidak berlaku (mis. refresh token kedaluwarsa/dicabut).
    // Keluar tetap harus berhasil di perangkat ini: lanjut hapus cookie dan arahkan ke /masuk.
    console.error("[keluar] signOut gagal:", galat instanceof Error ? galat.message : galat);
  }

  const origin = asalPublik(request);
  const res = NextResponse.redirect(new URL("/masuk", origin), { status: 303 });

  // Hapus semua cookie sesi Supabase yang dikirim peramban (termasuk potongan .0, .1, ...)
  // tanpa menunggu adapter storage, agar tidak ada sisa sesi yang membuat /masuk memantulkan ke /.
  for (const nama of namaSesi) {
    res.cookies.delete({ name: nama, path: "/" });
  }

  res.cookies.delete({ name: "jk_drive_oauth", path: "/api/integrasi/drive" });
  if (origin.startsWith("https://") || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
    res.headers.set("Clear-Site-Data", '"storage", "cache"');
  }
  return res;
}
