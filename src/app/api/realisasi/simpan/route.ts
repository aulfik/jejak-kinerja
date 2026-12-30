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
  umpanBalikAtasan: z.string().max(2000).nullable().optional(),
  umpanBalikDitindaklanjuti: z.boolean().optional(),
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

  const { data: rhk } = await supabase
    .from("rhk")
    .select("id, rencana_skp!inner(status, tahun)")
    .eq("id", m.rhkId)
    .maybeSingle();
  if (!rhk) return NextResponse.json({ galat: "RHK tidak ditemukan." }, { status: 400 });
  const rel = (rhk as { rencana_skp?: { status?: string; tahun?: number } | { status?: string; tahun?: number }[] })
    .rencana_skp;
  const rencanaMeta = Array.isArray(rel) ? rel[0] : rel;
  if (!rencanaMeta || rencanaMeta.status !== "aktif" || rencanaMeta.tahun !== m.tahun) {
    return NextResponse.json(
      { galat: "Realisasi hanya dapat disimpan pada RHK milik rencana SKP aktif tahun yang sama." },
      { status: 400 },
    );
  }

  const teksBersih = m.teks.trim() === "" ? "" : m.teks;
  const dataDasar = {
    user_id: user.id,
    rhk_id: m.rhkId,
    indikator_kunci: "",
    periode: m.periode,
    tahun: m.tahun,
    teks: teksBersih,
  };
  const adaUmpanBalik = m.umpanBalikAtasan !== undefined || m.umpanBalikDitindaklanjuti !== undefined;
  const dataUpsert: Record<string, unknown> = { ...dataDasar };
  if (m.umpanBalikAtasan !== undefined) {
    const bersih = m.umpanBalikAtasan?.trim() || null;
    dataUpsert.umpan_balik_atasan = bersih;
    if (!bersih && m.umpanBalikDitindaklanjuti === undefined) {
      dataUpsert.umpan_balik_ditindaklanjuti = false;
    }
  }
  if (m.umpanBalikDitindaklanjuti !== undefined) {
    dataUpsert.umpan_balik_ditindaklanjuti = m.umpanBalikDitindaklanjuti;
  }

  let { error } = await supabase
    .from("realisasi")
    .upsert(dataUpsert, { onConflict: "rhk_id,indikator_kunci,periode,tahun" });
  if (error?.code === "42703") {
    if (adaUmpanBalik) {
      return NextResponse.json(
        { galat: "Kolom umpan balik atasan belum tersedia di database. Jalankan migrasi terbaru." },
        { status: 500 },
      );
    }
    ({ error } = await supabase
      .from("realisasi")
      .upsert(dataDasar, { onConflict: "rhk_id,indikator_kunci,periode,tahun" }));
  }
  if (error) return NextResponse.json({ galat: "Gagal menyimpan realisasi." }, { status: 500 });

  void picuWebhookPengguna({
    userId: user.id,
    event: "realisasi.tersimpan",
    payload: {
      rhkId: m.rhkId,
      periode: m.periode,
      tahun: m.tahun,
      panjangKarakter: teksBersih.length,
      saluran: "web",
    },
    ringkasan: `${m.periode} ${m.tahun} · RHK ${m.rhkId.slice(0, 8)}`,
  });

  return NextResponse.json({ ok: true });
}
