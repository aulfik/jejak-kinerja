import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { PERIODE } from "@/lib/periode";
import { picuWebhookPengguna } from "@/lib/webhook-server";

const Masukan = z.object({
  rhkId: z.string().uuid(),
  periode: z.enum(PERIODE),
  tahun: z.number().int().min(2000).max(2100),
  teks: z.string().max(10000),
});

// Simpan (atau timpa) narasi realisasi satu RHK pada satu periode, setelah disetujui pengguna.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const hasil = Masukan.safeParse(body);
  if (!hasil.success) return NextResponse.json({ galat: "Data realisasi tidak valid." }, { status: 400 });
  const m = hasil.data;

  const { data: rhk } = await supabase.from("rhk").select("id").eq("id", m.rhkId).maybeSingle();
  if (!rhk) return NextResponse.json({ galat: "RHK tidak ditemukan." }, { status: 400 });

  const { error } = await supabase.from("realisasi").upsert(
    { user_id: user.id, rhk_id: m.rhkId, periode: m.periode, tahun: m.tahun, teks: m.teks },
    { onConflict: "rhk_id,periode,tahun" },
  );
  if (error) return NextResponse.json({ galat: "Gagal menyimpan realisasi." }, { status: 500 });

  void picuWebhookPengguna({
    userId: user.id,
    event: "realisasi.tersimpan",
    payload: {
      rhkId: m.rhkId,
      periode: m.periode,
      tahun: m.tahun,
      panjangKarakter: m.teks.length,
      saluran: "web",
    },
    ringkasan: `${m.periode} ${m.tahun} · RHK ${m.rhkId.slice(0, 8)}`,
  });

  return NextResponse.json({ ok: true });
}
