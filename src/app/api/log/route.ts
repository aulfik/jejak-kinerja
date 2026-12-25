import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { DrafLog } from "@/lib/ai/log";
import { tentukanRhkLog } from "@/lib/rhk-log";
import { SkemaTanggalIso } from "@/lib/validasi";
import { picuWebhookPengguna } from "@/lib/webhook-server";

const Masukan = z
  .object({
    tanggal: SkemaTanggalIso,
    rhkId: z.string().uuid().nullable(),
    indikatorTeks: z.string().trim().max(500).nullable().optional(),
    namaAktivitas: z.string().trim().min(1).max(300),
    deskripsi: z.string().trim().min(10).max(4000),
    kuantitas: z.number().finite().min(0).max(1_000_000).nullable(),
    satuan: z.string().trim().max(100).nullable(),
    dokumenPendukung: z.array(z.string().trim().min(1).max(300)).max(30),
    linkBukti: z.string().trim().url().startsWith("https://").max(500).nullable().optional(),
    isHoliday: z.boolean(),
    // Jejak ke draf asal (opsional): pesan asisten dan indeks entrinya.
    pesanId: z.string().uuid().optional(),
    indeks: z.number().int().min(0).optional(),
  });

// Simpan satu log yang sudah disetujui pengguna.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const hasil = Masukan.safeParse(body);
  if (!hasil.success) {
    return NextResponse.json(
      { galat: hasil.error.issues[0]?.message ?? "Data log belum lengkap." },
      { status: 400 },
    );
  }
  const m = hasil.data;

  // RHK harus dari Rencana SKP aktif tahun tanggal log; tanpa Rencana tahun itu → menunggu RHK.
  const rhk = await tentukanRhkLog(supabase, m);
  if (!rhk.ok) return NextResponse.json({ galat: rhk.galat }, { status: 400 });

  const { data: log, error } = await supabase
    .from("logs")
    .insert({
      user_id: user.id,
      rhk_id: rhk.rhkId,
      indikator_teks: m.isHoliday ? null : m.indikatorTeks || null,
      menunggu_rhk: rhk.menunggu,
      tanggal: m.tanggal,
      nama_aktivitas: m.namaAktivitas,
      deskripsi: m.deskripsi,
      kuantitas: m.isHoliday ? null : m.kuantitas,
      satuan: m.isHoliday ? null : m.satuan,
      dokumen_pendukung: m.dokumenPendukung,
      link_bukti: m.isHoliday ? null : m.linkBukti ?? null,
      is_holiday: m.isHoliday,
      sumber_chat_id: m.pesanId ?? null,
    })
    .select("id")
    .single();

  if (error || !log) {
    return NextResponse.json({ galat: "Gagal menyimpan log." }, { status: 500 });
  }

  // Tandai entri di draf sebagai tersimpan supaya tidak disetujui dua kali.
  if (m.pesanId !== undefined && m.indeks !== undefined) {
    const { data: pesan } = await supabase
      .from("chat_messages")
      .select("draf")
      .eq("id", m.pesanId)
      .maybeSingle();
    const draf = pesan?.draf as (DrafLog & { tersimpan?: Record<number, string> }) | null;
    if (draf) {
      draf.tersimpan = { ...(draf.tersimpan ?? {}), [m.indeks]: log.id };
      await supabase.from("chat_messages").update({ draf }).eq("id", m.pesanId);
    }
  }

  void picuWebhookPengguna({
    userId: user.id,
    event: "log.tersimpan",
    payload: {
      logId: log.id,
      tanggal: m.tanggal,
      rhkId: rhk.rhkId,
      menungguRhk: rhk.menunggu,
      namaAktivitas: m.namaAktivitas,
      kuantitas: m.isHoliday ? null : m.kuantitas,
      satuan: m.isHoliday ? null : m.satuan,
      isHoliday: m.isHoliday,
      saluran: "web",
    },
    ringkasan: `${m.tanggal} · ${m.namaAktivitas}`,
  });

  return NextResponse.json({ id: log.id });
}
