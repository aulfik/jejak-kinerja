import { NextResponse, type NextRequest } from "next/server";
import { asalPublik } from "@/lib/asal";
import { COOKIE_TAHUN } from "@/lib/tata-letak";
import { tujuanAman } from "@/lib/tahun";

// GET bersifat idempoten dan tidak memutasi cookie agar aman dari CSRF lintas asal.
export function GET(request: NextRequest) {
  const ke = request.nextUrl.searchParams.get("ke");
  const origin = asalPublik(request);
  return NextResponse.redirect(tujuanAman(ke, origin));
}

// POST memutasi cookie tahun SKP terpilih lalu redirect 303 ke halaman tujuan internal.
export async function POST(request: NextRequest) {
  let tahunMentah: string | null = request.nextUrl.searchParams.get("tahun");
  let ke: string | null = request.nextUrl.searchParams.get("ke");
  if (!tahunMentah || !ke) {
    const form = await request.formData().catch(() => null);
    if (form) {
      if (!tahunMentah) tahunMentah = String(form.get("tahun") ?? "").trim() || null;
      if (!ke) ke = String(form.get("ke") ?? "").trim() || null;
    }
  }
  const tahun = Number(tahunMentah);
  const origin = asalPublik(request);
  const res = NextResponse.redirect(tujuanAman(ke, origin), 303);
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
