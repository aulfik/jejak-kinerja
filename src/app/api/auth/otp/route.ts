import { NextResponse } from "next/server";
import { z } from "zod";
import { asalPublik, klienIpDariRequest } from "@/lib/asal";
import { ambilSlotRateLimit, BATAS_OTP_KIRIM_EMAIL, BATAS_OTP_KIRIM_IP } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

const SkemaOtp = z.object({
  email: z.string().trim().email().max(254),
});

export async function POST(request: Request) {
  const body = SkemaOtp.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ galat: "Kode belum terkirim. Periksa alamat email Anda." }, { status: 400 });
  }

  const emailNormal = body.data.email.toLowerCase();
  const ip = klienIpDariRequest(request);

  const slotIp = ambilSlotRateLimit(BATAS_OTP_KIRIM_IP, ip);
  if (!slotIp.ok) {
    return NextResponse.json(
      { galat: slotIp.pesan },
      { status: 429, headers: { "Retry-After": String(slotIp.retryAfterDetik) } },
    );
  }

  const slotEmail = ambilSlotRateLimit(BATAS_OTP_KIRIM_EMAIL, emailNormal);
  if (!slotEmail.ok) {
    slotIp.lepas();
    return NextResponse.json(
      { galat: slotEmail.pesan },
      { status: 429, headers: { "Retry-After": String(slotEmail.retryAfterDetik) } },
    );
  }

  try {
    const origin = asalPublik(request);
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: emailNormal,
      options: { emailRedirectTo: `${origin}/auth/callback` },
    });

    if (error) {
      return NextResponse.json({ galat: "Kode belum terkirim. Periksa alamat email Anda." }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } finally {
    slotEmail.lepas();
    slotIp.lepas();
  }
}
