import { NextResponse } from "next/server";
import { z } from "zod";
import { autentikasiEkstensi } from "@/lib/ekstensi";
import { ambilSlotRateLimit, BATAS_EKSTENSI_IMPOR } from "@/lib/rate-limit";
import { adaDuplikat, BATAS_BARIS_IMPOR } from "@/lib/impor-log";
import { catatNotifikasiImporLog } from "@/lib/notifikasi-server";

const Tanggal = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const Baris = z.object({
  tanggal: Tanggal,
  rhkId: z.string().uuid().nullable(),
  indikatorTeks: z.string().trim().max(500).nullable().optional().default(null),
  isHoliday: z.boolean().optional().default(false),
  namaAktivitas: z.string().trim().min(1).max(300),
  deskripsi: z.string().trim().min(1).max(2000),
  kuantitas: z.number().min(0).max(1_000_000).nullable().optional().default(null),
  satuan: z.string().trim().max(50).nullable().optional().default(null),
  linkBukti: z.string().trim().url().startsWith("https://").max(500).nullable().optional().default(null),
});

const KolomLog = z.enum(["tanggal", "namaAktivitas", "deskripsi", "rhkId", "indikatorTeks", "kuantitas", "satuan", "linkBukti"]);

const Masukan = z.object({
  sumber: z.enum(["modal", "kalender"]).default("modal"),
  perbaruiId: z.string().uuid().optional(),
  kolom: z.array(KolomLog).min(1).max(8).optional(),
  baris: z.array(Baris).min(1).max(BATAS_BARIS_IMPOR),
});

function deskripsiSah(namaAktivitas: string, deskripsi: string): string {
  const bersih = deskripsi.trim();
  if (bersih.length >= 10) return bersih.slice(0, 2000);
  const gabung = namaAktivitas.trim().length >= 10 ? namaAktivitas.trim() : `${namaAktivitas.trim()} (${bersih})`;
  return (gabung.length >= 10 ? gabung : `${gabung} — catatan portal`).slice(0, 2000);
}

/**
 * Impor atau perbarui log harian dari DOM portal yang sedang dibuka pengguna (read-only → konfirmasi → simpan).
 * Seluruh baris yang tersimpan otomatis ditandai `diinput_portal_at = now()`.
 */
export async function POST(request: Request) {
  const auth = await autentikasiEkstensi(request);
  if (!auth.ok) return NextResponse.json({ galat: auth.galat, kode: auth.kode }, { status: auth.status });
  const { supabase, user } = auth;

  const slot = ambilSlotRateLimit(BATAS_EKSTENSI_IMPOR, `ext-impor-log:${user.id}`);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
  const masukan = Masukan.safeParse(await request.json().catch(() => null));
  if (!masukan.success) {
    const isu = masukan.error.issues[0];
    return NextResponse.json({ galat: `Data impor tidak valid (${isu?.path.join(".")}: ${isu?.message}).` }, { status: 400 });
  }
  const { perbaruiId, kolom, baris } = masukan.data;
  if (perbaruiId && baris.length !== 1) {
    return NextResponse.json({ galat: "Pembaruan log hanya berlaku untuk satu baris." }, { status: 400 });
  }

  const tahunList = [...new Set(baris.map((b) => Number(b.tanggal.slice(0, 4))))];
  const { data: rhk } = await supabase
    .from("rhk")
    .select("id, rencana_skp!inner(tahun, status)")
    .eq("rencana_skp.status", "aktif")
    .in("rencana_skp.tahun", tahunList);
  const rhkTahun = new Map((rhk ?? []).map((r) => [r.id as string, (r.rencana_skp as unknown as { tahun: number }).tahun]));
  const sekarang = new Date().toISOString();

  // Pembaruan satu log yang sudah ada di Jejak Kinerja (dari modal #modalUbah).
  if (perbaruiId) {
    const b = baris[0];
    const tahun = Number(b.tanggal.slice(0, 4));
    if (!b.isHoliday && b.rhkId && rhkTahun.get(b.rhkId) !== tahun) {
      return NextResponse.json({ galat: `RHK bukan dari Rencana SKP ${tahun}.` }, { status: 400 });
    }
    const pilih = kolom ? new Set(kolom) : null;
    const rhkId = b.isHoliday ? null : b.rhkId;
    const menunggu = !b.isHoliday && !rhkId;
    const pembaruan: Record<string, unknown> = { diinput_portal_at: sekarang };
    if (!pilih || pilih.has("rhkId")) {
      pembaruan.rhk_id = rhkId;
      pembaruan.menunggu_rhk = menunggu;
      pembaruan.is_holiday = b.isHoliday;
      if (b.isHoliday) {
        pembaruan.indikator_teks = null;
        pembaruan.kuantitas = null;
        pembaruan.satuan = null;
        pembaruan.link_bukti = null;
      }
    }
    if (!pilih || pilih.has("indikatorTeks")) pembaruan.indikator_teks = b.isHoliday ? null : b.indikatorTeks || null;
    if (!pilih || pilih.has("tanggal")) pembaruan.tanggal = b.tanggal;
    if (!pilih || pilih.has("namaAktivitas")) pembaruan.nama_aktivitas = b.namaAktivitas;
    if (!pilih || pilih.has("deskripsi")) pembaruan.deskripsi = deskripsiSah(b.namaAktivitas, b.deskripsi);
    if (!pilih || pilih.has("kuantitas")) pembaruan.kuantitas = b.isHoliday ? null : b.kuantitas;
    if (!pilih || pilih.has("satuan")) pembaruan.satuan = b.isHoliday ? null : b.satuan || null;
    if (!pilih || pilih.has("linkBukti")) pembaruan.link_bukti = b.isHoliday ? null : b.linkBukti;

    const { data: diubah, error } = await supabase
      .from("logs")
      .update(pembaruan)
      .eq("id", perbaruiId)
      .select("id")
      .maybeSingle();
    if (error) return NextResponse.json({ galat: "Gagal memperbarui log." }, { status: 500 });
    if (!diubah) return NextResponse.json({ galat: "Log tidak ditemukan." }, { status: 404 });
    return NextResponse.json({
      tersimpan: 0,
      diperbarui: 1,
      dilewatiDuplikat: 0,
      menungguRhk: (!pilih || pilih.has("rhkId")) && menunggu ? 1 : 0,
      ditolak: [],
    });
  }

  // Impor log baru: saring duplikat terhadap rentang tanggal yang dikirim.
  const tanggalTerurut = baris.map((b) => b.tanggal).sort();
  const { data: logAda } = await supabase
    .from("logs")
    .select("tanggal, nama_aktivitas")
    .gte("tanggal", tanggalTerurut[0])
    .lte("tanggal", tanggalTerurut[tanggalTerurut.length - 1])
    .limit(5000);
  const daftarAda = (logAda ?? []) as { tanggal: string; nama_aktivitas: string }[];

  const ditolak: { indeks: number; galat: string }[] = [];
  const sisip: Record<string, unknown>[] = [];
  let dilewatiDuplikat = 0;

  baris.forEach((b, i) => {
    const tahun = Number(b.tanggal.slice(0, 4));
    if (!b.isHoliday && b.rhkId && rhkTahun.get(b.rhkId) !== tahun) {
      return ditolak.push({ indeks: i, galat: `RHK bukan dari Rencana SKP ${tahun}.` });
    }
    if (adaDuplikat({ tanggal: b.tanggal, namaAktivitas: b.namaAktivitas }, daftarAda)) {
      dilewatiDuplikat++;
      return;
    }
    const rhkId = b.isHoliday ? null : b.rhkId;
    const menunggu = !b.isHoliday && !rhkId;
    daftarAda.push({ tanggal: b.tanggal, nama_aktivitas: b.namaAktivitas });
    sisip.push({
      user_id: user.id,
      rhk_id: rhkId,
      indikator_teks: b.isHoliday ? null : b.indikatorTeks || null,
      menunggu_rhk: menunggu,
      tanggal: b.tanggal,
      nama_aktivitas: b.namaAktivitas,
      deskripsi: deskripsiSah(b.namaAktivitas, b.deskripsi),
      kuantitas: b.isHoliday ? null : b.kuantitas,
      satuan: b.isHoliday ? null : b.satuan || null,
      dokumen_pendukung: [],
      link_bukti: b.isHoliday ? null : b.linkBukti,
      is_holiday: b.isHoliday,
      diinput_portal_at: sekarang,
    });
  });

  let tersimpan = 0;
  if (sisip.length) {
    const { data, error } = await supabase.from("logs").insert(sisip).select("id");
    if (error) {
      console.error("impor ekstensi log gagal", error);
      return NextResponse.json({ galat: "Log gagal disimpan. Tidak ada yang tersimpan; coba lagi.", ditolak }, { status: 500 });
    }
    tersimpan = data?.length ?? 0;
  }
  if (tersimpan > 0) {
    await catatNotifikasiImporLog(supabase, user.id, tersimpan, tahunList.sort().join(", "));
  }
  const menungguRhk = sisip.filter((s) => s.menunggu_rhk).length;
  return NextResponse.json({ tersimpan, diperbarui: 0, dilewatiDuplikat, menungguRhk, ditolak });
  } finally {
    slot.lepas();
  }
}
