import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { GalatAI, GalatDibatalkan, panggilTerstruktur } from "@/lib/ai/klien";
import { SkemaRevisiRealisasi, SYSTEM_REVISI_REALISASI } from "@/lib/ai/revisi";
import { konteksPengguna } from "@/lib/konteks-pengguna";
import { siapkanKreditAtauTolak } from "@/lib/kredit-server";
import { konteksTahun } from "@/lib/tahun-server";
import { ambilRencanaAktif } from "@/lib/data";
import { hariIniJakarta, PERIODE, PERIODE_SEMUA, periodeBerjalan, rentangPeriode } from "@/lib/periode";
import { BATAS_KARAKTER_PORTAL_BKN } from "@/lib/portal";
import { periksaNarasiRealisasi, rapikanItem } from "@/lib/narasi";
import { siapkanKonteksRealisasi } from "@/lib/realisasi-konteks";
import { riwayatKeTeks, SkemaRiwayat } from "@/lib/chat-revisi";
import { amanXml } from "@/lib/privasi";
import { ambilSlotRateLimit, BATAS_AI_PENGGUNA } from "@/lib/rate-limit";

export const maxDuration = 300;

const Masukan = z.object({
  periode: z.enum(PERIODE_SEMUA),
  /** Tahun SKP yang dibuka di halaman; tanpa ini dipakai tahun terpilih (cookie). */
  tahun: z.number().int().min(2000).max(2100).optional(),
  rencanaId: z.string().uuid().optional(),
  rhkCode: z.string(),
  indikatorKunci: z.string().trim().max(120).optional().default(""),
  narasi: z.string().max(10000),
  pesan: z.string().trim().min(1).max(4000),
  riwayat: SkemaRiwayat,
});

// Perbaiki narasi realisasi satu RHK lewat chat. Kredit dipotong sesuai token; tidak menyimpan apa pun.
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
  const { periode, rhkCode, indikatorKunci, narasi, pesan, riwayat, rencanaId: rencanaIdBody } = masukan.data;

  const ctx = await konteksTahun();
  const tahunDipakai = masukan.data.tahun ?? ctx.tahun;
  const rencanaIdDipakai = rencanaIdBody ?? (tahunDipakai === ctx.tahun ? ctx.rencanaId : null);
  const rencana = await ambilRencanaAktif(
    supabase,
    tahunDipakai,
    undefined,
    rencanaIdDipakai ? { rencanaId: rencanaIdDipakai } : undefined,
  );
  if (!rencana) return NextResponse.json({ galat: "Belum ada Rencana SKP." }, { status: 400 });
  const isBkn = rencana.portal === "bkn";
  if (!isBkn && !(PERIODE as readonly string[]).includes(periode)) {
    return NextResponse.json(
      { galat: "Periode ini hanya berlaku untuk Rencana SKP e-Kinerja BKN." },
      { status: 400 },
    );
  }
  const targetRhk = rencana.rhk.find((r) => r.code === rhkCode);
  if (!targetRhk) return NextResponse.json({ galat: `RHK ${rhkCode} tidak ditemukan.` }, { status: 400 });

  const hariIni = hariIniJakarta();
  const { mulai, akhir } = rentangPeriode(periode, rencana.tahun);
  if (hariIni < mulai) return NextResponse.json({ galat: "Periode ini belum dimulai." }, { status: 400 });
  const berjalan = periodeBerjalan(periode, rencana.tahun, hariIni);

  const bahan = await siapkanKonteksRealisasi({
    supabase,
    rencana,
    targetRhk,
    periode,
    indikatorKunci,
    mulai,
    batasAkhir: berjalan ? hariIni : akhir,
    berjalan,
    hariIni,
  });
  if (bahan.jenis === "langsung") {
    return NextResponse.json(
      { galat: "Belum ada log untuk RHK ini pada periode ini. Catat kegiatannya dulu di halaman Catat." },
      { status: 400 },
    );
  }

  const teks = [
    (await konteksPengguna(supabase, user.id, "revisi-realisasi")).teks,
    bahan.konteks,
    `<narasi_sekarang>\n${amanXml(narasi)}\n</narasi_sekarang>`,
    `<percakapan_sebelumnya>\n${riwayatKeTeks(riwayat)}\n</percakapan_sebelumnya>`,
    `<permintaan>\n${amanXml(pesan)}\n</permintaan>`,
  ].join("\n");

  const slot = ambilSlotRateLimit(BATAS_AI_PENGGUNA, user.id);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
    const permintaanId = crypto.randomUUID();
    const kredit = await siapkanKreditAtauTolak(supabase, "revisi_realisasi", permintaanId);
    if (!kredit.ok) return kredit.response;

    const { balasan, ...item } = await panggilTerstruktur({
      permintaanId,
      fitur: "realisasi",
      fiturCatat: "revisi_realisasi",
      system: SYSTEM_REVISI_REALISASI,
      konten: [{ type: "text", text: teks }],
      skema: SkemaRevisiRealisasi,
      supabase,
      userId: user.id,
      periode,
      signal: request.signal,
      kunciAktifTerikat: kredit.kunciAktif,
      periksaLunak: true,
      periksa: (d) => {
        const masalahDasar = periksaNarasiRealisasi(d, { rhkCode: targetRhk.code, jumlahLog: bahan.jumlahLog });
        if (masalahDasar) return masalahDasar;
        if (isBkn && d.narasi.trim().length > BATAS_KARAKTER_PORTAL_BKN.realisasi) {
          return `Untuk e-Kinerja BKN, teks realisasi (${d.narasi.trim().length} karakter) wajib maksimal ${BATAS_KARAKTER_PORTAL_BKN.realisasi} karakter.`;
        }
        return null;
      },
    });
    const rapi = rapikanItem(item, targetRhk.code);
    if (isBkn && rapi.narasi.trim().length > BATAS_KARAKTER_PORTAL_BKN.realisasi) {
      rapi.peringatan = [
        ...rapi.peringatan,
        `Realisasi (${rapi.narasi.trim().length} karakter) melebihi batas e-Kinerja BKN (${BATAS_KARAKTER_PORTAL_BKN.realisasi} karakter). Ringkas sebelum menyimpan.`,
      ];
    }
    return NextResponse.json({ item: rapi, balasan });
  } catch (e) {
    if (e instanceof GalatDibatalkan || request.signal.aborted) {
      return NextResponse.json({ galat: "Revisi realisasi dibatalkan.", dibatalkan: true }, { status: 499 });
    }
    const galat = e instanceof GalatAI ? e.message : "Narasi belum bisa diperbaiki. Coba kirim ulang permintaan Anda.";
    if (!(e instanceof GalatAI)) console.error("revisi realisasi gagal", e);
    return NextResponse.json({ galat }, { status: 502 });
  } finally {
    slot.lepas();
  }
}
