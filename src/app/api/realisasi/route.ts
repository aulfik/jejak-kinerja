import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { GalatAI, GalatDibatalkan, panggilTerstruktur } from "@/lib/ai/klien";
import {
  periksaRealisasiBknUntukUlang,
  SkemaItemRealisasi,
  SkemaItemRealisasiBkn,
  SYSTEM_REALISASI_RHK,
  validasiItemRealisasiBkn,
  type ItemRealisasiBkn,
} from "@/lib/ai/realisasi";
import { konteksTahun } from "@/lib/tahun-server";
import { ambilRencanaAktif } from "@/lib/data";
import { hariIniJakarta, PERIODE, PERIODE_SEMUA, periodeBerjalan, rentangPeriode } from "@/lib/periode";
import { lepasKreditTahan, siapkanKreditAtauTolak } from "@/lib/kredit-server";
import { periksaNarasiRealisasi, rapikanItem } from "@/lib/narasi";
import { siapkanKonteksRealisasi } from "@/lib/realisasi-konteks";
import { ambilSlotRateLimit, BATAS_AI_PENGGUNA } from "@/lib/rate-limit";
import { buatResponStreamSse, inginStreamSse } from "@/lib/sse-server";

// Batas Vercel Hobby dengan Fluid Compute: 300 detik per permintaan.
export const maxDuration = 300;

const Masukan = z.object({
  periode: z.enum(PERIODE_SEMUA),
  /** Tahun SKP yang dibuka di halaman; tanpa ini dipakai tahun terpilih (cookie). */
  tahun: z.number().int().min(2000).max(2100).optional(),
  rencanaId: z.string().uuid().optional(),
  rhkCode: z.string(),
  indikatorKunci: z.string().trim().max(120).optional().default(""),
  putaranId: z.string().uuid().optional(),
});

// Susun draf narasi realisasi untuk satu RHK pada satu periode; mendukung JSON & SSE progres + AbortSignal.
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
  const { periode, rhkCode, indikatorKunci, putaranId, rencanaId: rencanaIdBody } = masukan.data;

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
  const { data: profil } = isBkn
    ? await supabase.from("profiles").select("folder_drive_utama").eq("id", user.id).maybeSingle()
    : { data: null };
  const bahan = await siapkanKonteksRealisasi({
    supabase,
    rencana,
    targetRhk,
    periode,
    indikatorKunci,
    mulai,
    batasAkhir,
    berjalan,
    hariIni,
    folderUtama: (profil as { folder_drive_utama?: string | null } | null)?.folder_drive_utama ?? null,
  });

  if (bahan.jenis === "langsung") {
    return NextResponse.json({
      item: isBkn ? bahan.itemBkn : bahan.item,
      berjalan,
      tahun: rencana.tahun,
      portal: isBkn ? "bkn" : "osdm",
    });
  }
  const { konteks, jumlahLog, alasanNonaktif, tautanSah } = bahan;

  const slot = ambilSlotRateLimit(BATAS_AI_PENGGUNA, user.id);
  if (!slot.ok) {
    return NextResponse.json(
      { galat: slot.pesan },
      { status: 429, headers: { "Retry-After": String(slot.retryAfterDetik) } },
    );
  }

  const jalankanRealisasi = async (
    signal: AbortSignal,
    onTahap?: (tahap: string, pesan: string) => void,
  ): Promise<
    | {
        ok: true;
        item: ReturnType<typeof rapikanItem> | ItemRealisasiBkn;
        berjalan: boolean;
        tahun: number;
        portal?: "osdm" | "bkn";
        validasi?: { kritis: string[]; tautanDibuang: string[] };
      }
    | { ok: false; status: number; payload: Record<string, unknown> }
  > => {
    onTahap?.("kredit", `Memeriksa kredit & ${jumlahLog} log ${targetRhk.code}…`);
    const kredit = await siapkanKreditAtauTolak(supabase, "realisasi", idPutaran);
    if (!kredit.ok) {
      const jsonTolak = (await kredit.response.json().catch(() => ({}))) as Record<string, unknown>;
      return { ok: false, status: kredit.response.status, payload: jsonTolak };
    }
    if (signal.aborted) {
      if (!kredit.kunciAktif) await lepasKreditTahan(supabase, idPutaran);
      return { ok: false, status: 499, payload: { galat: "Penyusunan dibatalkan.", dibatalkan: true } };
    }

    if (isBkn) {
      onTahap?.("ai", `Menyusun realisasi BKN untuk ${targetRhk.code} (${jumlahLog} log)…`);
      const hasilBkn = await panggilTerstruktur({
        fitur: "realisasi",
        saluran: "web",
        system: SYSTEM_REALISASI_RHK,
        konten: [{ type: "text", text: konteks }],
        skema: SkemaItemRealisasiBkn,
        supabase,
        userId: user.id,
        permintaanId: idPutaran,
        periode,
        signal,
        kunciAktifTerikat: kredit.kunciAktif,
        periksaLunak: true,
        periksa: (d) => periksaRealisasiBknUntukUlang(d, { rhkCode: targetRhk.code, jumlahLog }),
      });

      onTahap?.("selesai", `Memvalidasi batas karakter & tautan bukti ${targetRhk.code}…`);
      const tervalidasi = validasiItemRealisasiBkn(hasilBkn, {
        tautanSah,
        rhkCode: targetRhk.code,
        indikatorKunci,
      });
      if (alasanNonaktif) {
        tervalidasi.item.peringatan = [
          ...tervalidasi.item.peringatan,
          `RHK ini ditandai tidak aktif di ${periode} ("${alasanNonaktif}"), tetapi ada ${jumlahLog} log. Periksa kembali tandanya di Pohon Kinerja.`,
        ];
      }
      return {
        ok: true,
        item: tervalidasi.item,
        berjalan,
        tahun: rencana.tahun,
        portal: "bkn",
        validasi: { kritis: tervalidasi.kritis, tautanDibuang: tervalidasi.tautanDibuang },
      };
    }

    onTahap?.("ai", `Menyusun narasi AI untuk ${targetRhk.code} (${jumlahLog} log)…`);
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
      signal,
      kunciAktifTerikat: kredit.kunciAktif,
      periksa: (d) => periksaNarasiRealisasi(d, { rhkCode: targetRhk.code, jumlahLog }),
    });

    onTahap?.("selesai", `Merapikan hasil ${targetRhk.code}…`);
    const rapi = rapikanItem(item, targetRhk.code);
    if (alasanNonaktif) {
      rapi.peringatan = [
        ...rapi.peringatan,
        `RHK ini ditandai tidak aktif di ${periode} ("${alasanNonaktif}"), tetapi ada ${jumlahLog} log. Periksa kembali tandanya di Pohon Kinerja.`,
      ];
    }
    return { ok: true, item: rapi, berjalan, tahun: rencana.tahun };
  };

  if (!inginStreamSse(request)) {
    try {
      const hasil = await jalankanRealisasi(request.signal);
      if (!hasil.ok) {
        return NextResponse.json(hasil.payload, { status: hasil.status });
      }
      return NextResponse.json({
        item: hasil.item,
        berjalan: hasil.berjalan,
        tahun: hasil.tahun,
        ...(hasil.portal ? { portal: hasil.portal } : {}),
        ...(hasil.validasi ? { validasi: hasil.validasi } : {}),
      });
    } catch (e) {
      if (e instanceof GalatDibatalkan || request.signal.aborted) {
        return NextResponse.json({ galat: "Penyusunan dibatalkan.", dibatalkan: true }, { status: 499 });
      }
      const pesan =
        e instanceof GalatAI
          ? e.message
          : "Narasi realisasi belum bisa disusun. Coba ulangi beberapa saat lagi.";
      if (!(e instanceof GalatAI)) console.error("realisasi gagal", e);
      return NextResponse.json({ galat: pesan }, { status: 502 });
    } finally {
      slot.lepas();
    }
  }

  return buatResponStreamSse(
    request,
    async ({ signal, kirimTahap, kirimEvent }) => {
      try {
        kirimTahap("validasi", `Menyiapkan data ${targetRhk.code}…`);
        const hasil = await jalankanRealisasi(signal, kirimTahap);
        if (!hasil.ok) {
          kirimEvent("galat", { status: hasil.status, ...hasil.payload });
          return;
        }
        kirimEvent("hasil", {
          item: hasil.item,
          berjalan: hasil.berjalan,
          tahun: hasil.tahun,
          ...(hasil.portal ? { portal: hasil.portal } : {}),
          ...(hasil.validasi ? { validasi: hasil.validasi } : {}),
        });
      } catch (e) {
        if (e instanceof GalatDibatalkan || signal.aborted) {
          kirimEvent("galat", { status: 499, galat: "Penyusunan dibatalkan.", dibatalkan: true });
          return;
        }
        const pesan =
          e instanceof GalatAI
            ? e.message
            : "Narasi realisasi belum bisa disusun. Coba ulangi beberapa saat lagi.";
        if (!(e instanceof GalatAI)) console.error("realisasi gagal", e);
        kirimEvent("galat", { status: 502, galat: pesan });
      }
    },
    () => slot.lepas(),
  );
}
