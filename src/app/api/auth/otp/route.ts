import { NextResponse } from "next/server";
import { z } from "zod";
import { asalPublik } from "@/lib/asal";
import { createClient } from "@/lib/supabase/server";

const SkemaOtp = z.object({
  email: z.string().trim().email().max(254),
});

export async function POST(request: Request) {
  const body = SkemaOtp.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ galat: "Kode belum terkirim. Periksa alamat email Anda." }, { status: 400 });
  }

  const origin = asalPublik(request);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: body.data.email,
    options: { emailRedirectTo: `${origin}/auth/callback` },
  });

  if (error) {
    return NextResponse.json({ galat: "Kode belum terkirim. Periksa alamat email Anda." }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
