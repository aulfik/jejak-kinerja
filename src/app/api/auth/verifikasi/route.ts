import { NextResponse } from "next/server";
import { z } from "zod";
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

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    email: body.data.email,
    token: body.data.token,
    type: "email",
  });

  if (error) {
    return NextResponse.json({ galat: "Kode salah atau sudah kedaluwarsa." }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
