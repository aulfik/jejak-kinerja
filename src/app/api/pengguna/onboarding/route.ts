import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { KUNCI_ONBOARDING, rapikanOnboarding } from "@/lib/onboarding";

const Masukan = z.object({ tandai: z.array(z.enum(KUNCI_ONBOARDING)).min(1), nilai: z.boolean().default(true) });

// Tandai langkah onboarding (tur dilihat, kiat ditutup, daftar periksa ditutup). Kunci lain diabaikan.
export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });
  const m = Masukan.safeParse(await request.json().catch(() => null));
  if (!m.success) return NextResponse.json({ galat: "Data tidak valid." }, { status: 400 });

  const { data } = await supabase.from("profiles").select("onboarding").eq("id", user.id).maybeSingle();
  const status: Record<string, boolean> = rapikanOnboarding(data?.onboarding);
  for (const k of m.data.tandai) {
    if (m.data.nilai) status[k] = true;
    else delete status[k];
  }
  const { error } = await supabase.from("profiles").update({ onboarding: status }).eq("id", user.id);
  if (error) return NextResponse.json({ galat: "Gagal menyimpan." }, { status: 500 });
  return NextResponse.json({ onboarding: status });
}
