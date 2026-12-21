import { NextResponse } from "next/server";
import { z } from "zod";
import { klienIpDariRequest } from "@/lib/asal";
import { ambilSlotRateLimit, BATAS_OTP_VERIFIKASI_EMAIL, BATAS_OTP_VERIFIKASI_IP } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

const SkemaVerifikasi = z.object({
  email: z.string().trim().email().max(254),
  token: z.string().trim().regex(/^\d{6}$/),
});

export async function POST(request: Request) {
  const body = SkemaVerifikasi.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ galat: "Kode salah atau sudah kedaluwarsa." }, { status: 400 });
  }

  const emailNormal = body.data.email.toLowerCase();
  const ip = klienIpDariRequest(request);

  const slotIp = ambilSlotRateLimit(BATAS_OTP_VERIFIKASI_IP, ip);
  if (!slotIp.ok) {
    return NextResponse.json(
      { galat: slotIp.pesan },
      { status: 429, headers: { "Retry-After": String(slotIp.retryAfterDetik) } },
    );
  }

  const slotEmail = ambilSlotRateLimit(BATAS_OTP_VERIFIKASI_EMAIL, emailNormal);
  if (!slotEmail.ok) {
    slotIp.lepas();
    return NextResponse.json(
      { galat: slotEmail.pesan },
      { status: 429, headers: { "Retry-After": String(slotEmail.retryAfterDetik) } },
    );
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({
      email: emailNormal,
      token: body.data.token,
      type: "email",
    });

    if (error) {
      return NextResponse.json({ galat: "Kode salah atau sudah kedaluwarsa." }, { status: 400 });
    }

    // Akun baru dibuat otomatis saat OTP pertama; tandai untuk analitik pendaftaran.
    const dibuatPada = data.user?.created_at ? new Date(data.user.created_at).getTime() : NaN;
    const baru = Number.isFinite(dibuatPada) && Date.now() - dibuatPada < 10 * 60_000;

    return NextResponse.json({ ok: true, baru });
  } finally {
    slotEmail.lepas();
    slotIp.lepas();
  }
}
