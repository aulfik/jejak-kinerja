import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { tentukanRhkLog } from "@/lib/rhk-log";
import { SkemaTanggalIso, SkemaUuid } from "@/lib/validasi";
import { picuWebhookPengguna } from "@/lib/webhook-server";

const MasukanEdit = z
  .object({
    tanggal: SkemaTanggalIso,
    rhkId: z.string().uuid().nullable().optional(),
    indikatorTeks: z.string().trim().max(500).nullable().optional(),
    namaAktivitas: z.string().trim().min(1).max(300),
    deskripsi: z.string().trim().min(10).max(4000),
    kuantitas: z.number().finite().min(0).max(1_000_000).nullable().optional(),
    satuan: z.string().trim().max(100).nullable().optional(),
    dokumenPendukung: z.array(z.string().trim().min(1).max(300)).max(30).optional().default([]),
    linkBukti: z.string().trim().url().startsWith("https://").max(500).nullable().optional(),
    isHoliday: z.boolean().optional().default(false),
  });

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!SkemaUuid.safeParse(id).success) {
    return NextResponse.json({ galat: "ID log tidak valid." }, { status: 400 });
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const hasil = MasukanEdit.safeParse(body);
  if (!hasil.success) {
    return NextResponse.json(
      { galat: hasil.error.issues[0]?.message ?? "Data log belum lengkap." },
      { status: 400 },
    );
  }
  const m = hasil.data;

  // Pastikan log milik pengguna ada.
  const { data: logAda } = await supabase.from("logs").select("id, rhk_id").eq("id", id).maybeSingle();
  if (!logAda) return NextResponse.json({ galat: "Log tidak ditemukan." }, { status: 404 });

  // RHK harus dari Rencana SKP aktif tahun tanggal log; tanpa Rencana tahun itu → menunggu RHK.
  const rhk = await tentukanRhkLog(supabase, m);
  if (!rhk.ok) return NextResponse.json({ galat: rhk.galat }, { status: 400 });
  const rhkBerubah = (logAda as { rhk_id?: string | null }).rhk_id !== rhk.rhkId;

  // Update log milik pengguna sendiri
  const { error, count } = await supabase
    .from("logs")
    .update(
      {
        rhk_id: rhk.rhkId,
        ...(m.indikatorTeks !== undefined || m.isHoliday || rhkBerubah
          ? { indikator_teks: m.isHoliday ? null : m.indikatorTeks || null }
          : {}),
        menunggu_rhk: rhk.menunggu,
        tanggal: m.tanggal,
        nama_aktivitas: m.namaAktivitas,
        deskripsi: m.deskripsi,
        kuantitas: m.isHoliday ? null : (m.kuantitas ?? 1),
        satuan: m.isHoliday ? null : (m.satuan ?? "Kegiatan"),
        dokumen_pendukung: m.dokumenPendukung,
        ...(m.linkBukti !== undefined || m.isHoliday
          ? { link_bukti: m.isHoliday ? null : m.linkBukti ?? null }
          : {}),
        is_holiday: m.isHoliday,
      },
      { count: "exact" },
    )
    .eq("id", id);

  if (error) return NextResponse.json({ galat: "Gagal memperbarui log." }, { status: 500 });
  if (!count) return NextResponse.json({ galat: "Log tidak ditemukan." }, { status: 404 });

  void picuWebhookPengguna({
    userId: user.id,
    event: "log.diperbarui",
    payload: {
      logId: id,
      tanggal: m.tanggal,
      rhkId: rhk.rhkId,
      menungguRhk: rhk.menunggu,
      namaAktivitas: m.namaAktivitas,
      kuantitas: m.isHoliday ? null : (m.kuantitas ?? 1),
      satuan: m.isHoliday ? null : (m.satuan ?? "Kegiatan"),
      isHoliday: m.isHoliday,
      saluran: "web",
    },
    ringkasan: `${m.tanggal} · ${m.namaAktivitas}`,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!SkemaUuid.safeParse(id).success) {
    return NextResponse.json({ galat: "ID log tidak valid." }, { status: 400 });
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  // RLS membatasi penghapusan ke log milik pengguna sendiri.
  const { error, count } = await supabase.from("logs").delete({ count: "exact" }).eq("id", id);
  if (error) return NextResponse.json({ galat: "Gagal menghapus log." }, { status: 500 });
  if (!count) return NextResponse.json({ galat: "Log tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
