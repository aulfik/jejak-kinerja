import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { GalatAI, panggilTerstruktur } from "@/lib/ai/klien";
import { SkemaItemRealisasi, SYSTEM_REALISASI_RHK } from "@/lib/ai/realisasi";
import { konteksTahun } from "@/lib/tahun-server";
import { ambilRencanaAktif } from "@/lib/data";
import { hariIniJakarta, PERIODE, periodeBerjalan, rentangPeriode } from "@/lib/periode";
import { tahanKreditAtauTolak } from "@/lib/kredit-server";
import { periksaNarasiRealisasi, rapikanItem } from "@/lib/narasi";
import { siapkanKonteksRealisasi } from "@/lib/realisasi-konteks";
import { ambilSlotRateLimit, BATAS_AI_PENGGUNA } from "@/lib/rate-limit";

// Batas Vercel Hobby dengan Fluid Compute: 300 detik per permintaan.
export const maxDuration = 300;

const Masukan = z.object({
  periode: z.enum(PERIODE),
  /** Tahun SKP yang dibuka di halaman; tanpa ini dipakai tahun terpilih (cookie). */
  tahun: z.number().int().min(2000).max(2100).optional(),
  rhkCode: z.string(),
  putaranId: z.string().uuid().optional(),
});

// Susun draf narasi realisasi untuk satu RHK pada satu periode; satu permintaan per RHK supaya jauh di bawah batas waktu.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ galat: "Silakan masuk dulu." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const masukan = Masukan.safeParse(body);
  if (!masukan.success) {
    return NextResponse.json({ galat: "Data permintaan tidak valid." }, { status: 400 });
  }
  const { periode, rhkCode, putaranId } = masukan.data;

  const rencana = await ambilRencanaAktif(supabase, masukan.data.tahun ?? (await konteksTahun()).tahun);
  if (!rencana) return NextResponse.json({ galat: "Belum ada Rencana SKP." }, { status: 400 });

  const targetRhk = rencana.rhk.find((r) => r.code === rhkCode);
  if (!targetRhk) {
    return NextResponse.json({ galat: `RHK ${rhkCode} tidak ditemukan.` }, { status: 400 });
  }

  const hariIni = hariIniJakarta();
  const { mulai, akhir } = rentangPeriode(periode, rencana.tahun);
  if (hariIni < mulai) {
    return NextResponse.json({ galat: "Periode ini belum dimulai." }, { status: 400 });
  }
  const berjalan = periodeBerjalan(periode, rencana.tahun, hariIni);
  const batasAkhir = berjalan ? hariIni : akhir;

  const idPutaran = putaranId ?? crypto.randomUUID();
  const bahan = await siapkanKonteksRealisasi({
    supabase,
    rencana,
    targetRhk,
    periode,
    mulai,
    batasAkhir,
    berjalan,
    hariIni,
  });
  if (bahan.jenis === "langsung") {
    return NextResponse.json({ item: bahan.item, berjalan, tahun: rencana.tahun });
  }
  const { konteks, jumlahLog, alasanNonaktif } = bahan;

  const tolak = await tahanKreditAtauTolak(supabase, "realisasi", idPutaran);
  if (tolak) return tolak;

  const slot = ambilSlotRateLimit(BATAS_AI_PENGGUNA, user.id);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  try {
    const item = await panggilTerstruktur({
      fitur: "realisasi",
      saluran: "web",
      system: SYSTEM_REALISASI_RHK,
      konten: [{ type: "text", text: konteks }],
      skema: SkemaItemRealisasi,
      supabase,
      userId: user.id,
      permintaanId: idPutaran,
      periode,
      periksa: (d) => periksaNarasiRealisasi(d, { rhkCode: targetRhk.code, jumlahLog }),
    });
    const rapi = rapikanItem(item, targetRhk.code);
    if (alasanNonaktif) {
      rapi.peringatan = [
        ...rapi.peringatan,
        `RHK ini ditandai tidak aktif di ${periode} ("${alasanNonaktif}"), tetapi ada ${jumlahLog} log. Periksa kembali tandanya di Pohon Kinerja.`,
      ];
    }
    return NextResponse.json({ item: rapi, berjalan, tahun: rencana.tahun });
  } catch (e) {
    const pesan = e instanceof GalatAI ? e.message : "Narasi realisasi belum bisa disusun. Coba ulangi beberapa saat lagi.";
    if (!(e instanceof GalatAI)) console.error("realisasi gagal", e);
    return NextResponse.json({ galat: pesan }, { status: 502 });
  } finally {
    slot.lepas();
  }
}
