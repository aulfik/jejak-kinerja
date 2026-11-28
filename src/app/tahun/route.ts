import { NextResponse, type NextRequest } from "next/server";
import { asalPublik } from "@/lib/asal";
import { COOKIE_TAHUN } from "@/lib/tata-letak";
import { tujuanAman } from "@/lib/tahun";

// Pindah tahun SKP terpilih lalu buka halaman tujuan, mis. dari kartu "Tutup SKP 2026" saat 2027 sedang dibuka.
// Tujuan hanya jalur internal supaya tidak bisa dipakai sebagai pengalih ke situs lain.
export function GET(request: NextRequest) {
  const tahun = Number(request.nextUrl.searchParams.get("tahun"));
  const ke = request.nextUrl.searchParams.get("ke");
  const origin = asalPublik(request);
  const res = NextResponse.redirect(tujuanAman(ke, origin));
  if (Number.isInteger(tahun) && tahun >= 2000 && tahun <= 2100) {
    res.cookies.set(COOKIE_TAHUN, String(tahun), {
      path: "/",
      maxAge: 31_536_000,
      sameSite: "lax",
      secure: origin.startsWith("https:"),
    });
  }
  return res;
}
