import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { GalatAI, panggilTerstruktur } from "@/lib/ai/klien";
import { SkemaRevisiLog, SYSTEM_REVISI_LOG } from "@/lib/ai/revisi";
import { konteksPengguna } from "@/lib/konteks-pengguna";
import { tahanKreditAtauTolak } from "@/lib/kredit-server";
import { saringUsulan } from "@/lib/ingatan";
import { ambilRencanaAktif, namaHari } from "@/lib/data";
import { tahunDari } from "@/lib/tahun";
import { hariIniJakarta } from "@/lib/periode";
import { riwayatKeTeks, SkemaRiwayat } from "@/lib/chat-revisi";
import { balasanTanpaPerubahan, buangIdInternal, susunUsulanLog, type LogTersimpan } from "@/lib/usulan-log";
import { amanXml } from "@/lib/privasi";

export const maxDuration = 120;

const Tanggal = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const Masukan = z.object({
  pesan: z.string().trim().min(1).max(4000),
  riwayat: SkemaRiwayat,
  mulai: Tanggal,
  akhir: Tanggal,
});

const BATAS_LOG = 300;

// Usulkan perubahan log tersimpan lewat chat. Kredit dipotong sesuai token; perubahan diterapkan pengguna sendiri.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const masukan = Masukan.safeParse(await request.json().catch(() => null));
  if (!masukan.success) {
    return NextResponse.json({ galat: "Pesan kosong atau data tidak valid." }, { status: 400 });
  }
  const { pesan, riwayat, mulai, akhir } = masukan.data;

  // RHK dari Rencana SKP tahun ujung rentang (router Catat memakai 30 hari terakhir, bisa melintasi tahun).
  // Tahun tanpa Rencana SKP tetap bisa: isi log diperbaiki, RHK-nya menunggu.
  const tahun = tahunDari(akhir);
  const [rencana, rencanaAwal] = await Promise.all([
    ambilRencanaAktif(supabase, tahun),
    tahunDari(mulai) !== tahun ? ambilRencanaAktif(supabase, tahunDari(mulai)) : Promise.resolve(null),
  ]);
  const daftarRhk = rencana?.rhk ?? [];

  const { data } = await supabase
    .from("logs")
    .select("id, tanggal, rhk_id, nama_aktivitas, deskripsi, kuantitas, satuan, dokumen_pendukung, is_holiday")
    .gte("tanggal", mulai)
    .lte("tanggal", akhir)
    .order("tanggal")
    .limit(BATAS_LOG);
  const logs = (data ?? []) as LogTersimpan[];
  const kodeRhk = new Map([...(rencanaAwal?.rhk ?? []), ...daftarRhk].map((r) => [r.id, r.code]));
  const hariIni = hariIniJakarta();

  const konteks = [
    `<hari_ini>${hariIni} (${namaHari(hariIni)})</hari_ini>`,
    `<rhk_aktif tahun="${tahun}">`,
    ...(rencana
      ? daftarRhk.map((r) => `${r.code} | ${r.short_title} | satuan bawaan: ${r.default_satuan ?? "-"}`)
      : [`(Rencana SKP ${tahun} belum ada: jangan mengusulkan rhkCode.)`]),
    `</rhk_aktif>`,
    `<log_tersimpan rentang="${mulai} s.d. ${akhir}">`,
    ...logs.map((l) =>
      amanXml(
        l.is_holiday
          ? `${l.id} | ${l.tanggal} | LIBUR | ${l.nama_aktivitas}`
          : `${l.id} | ${l.tanggal} | ${l.rhk_id ? (kodeRhk.get(l.rhk_id) ?? "?") : "MENUNGGU RHK"} | ${l.nama_aktivitas} | ${l.deskripsi} | ${l.kuantitas ?? "-"} ${l.satuan ?? ""} | bukti: ${(l.dokumen_pendukung ?? []).join("; ") || "-"}`,
      ),
    ),
    `</log_tersimpan>`,
    `<percakapan_sebelumnya>\n${riwayatKeTeks(riwayat)}\n</percakapan_sebelumnya>`,
    `<permintaan>\n${amanXml(pesan)}\n</permintaan>`,
  ].join("\n");

  const pengguna = await konteksPengguna(supabase, user.id, "revisi-log");

  const permintaanId = crypto.randomUUID();
  const tolak = await tahanKreditAtauTolak(supabase, "revisi_log", permintaanId);
  if (tolak) return tolak;

  try {
    const revisi = await panggilTerstruktur({
      permintaanId,
      fitur: "log",
      fiturCatat: "revisi_log",
      system: SYSTEM_REVISI_LOG,
      konten: [{ type: "text", text: `${pengguna.teks}\n${konteks}` }],
      skema: SkemaRevisiLog,
      supabase,
      userId: user.id,
    });
    const { usulan, ditolak, tanpaPerubahan } = susunUsulanLog(revisi.usulan, logs, daftarRhk, {
      tahunAktif: tahun,
      semuaRhk: [...(rencanaAwal?.rhk ?? []), ...daftarRhk],
    });
    return NextResponse.json({
      // Model kadang "mengusulkan" isi yang sudah sama; jangan janjikan usulan yang tidak tampil.
      balasan: balasanTanpaPerubahan(usulan.length, tanpaPerubahan) ?? buangIdInternal(revisi.balasan),
      pertanyaan: revisi.pertanyaan.map(buangIdInternal),
      usulanIngatan: saringUsulan(revisi.usulanIngatan, pengguna.ingatan),
      usulan,
      ditolak,
    });
  } catch (e) {
    const galat = e instanceof GalatAI ? e.message : "Usulan perubahan log belum bisa disusun. Coba kirim ulang permintaan Anda.";
    if (!(e instanceof GalatAI)) console.error("revisi log gagal", e);
    return NextResponse.json({ galat }, { status: 502 });
  }
}
