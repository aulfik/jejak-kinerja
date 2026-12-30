import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ambilRencanaAktif, type OpsiAmbilRencana } from "@/lib/data";
import { ambilHariLiburRentang } from "@/lib/libur-server";
import { mulaiPeriodeRencana, rentangBulan } from "@/lib/kalender";
import { ambilKredit } from "@/lib/kredit-server";
import { hitungPengingatOtomatis, type NotifikasiBaris } from "@/lib/notifikasi";
import { hariIniJakarta, rentangPeriode, triwulanDari, type PeriodeBulanan } from "@/lib/periode";
import { serverSupabase } from "@/lib/sesi-server";

export async function ambilNotifikasiPengguna(
  supabase: SupabaseClient,
  limit = 50,
): Promise<{ items: NotifikasiBaris[]; belumDibaca: number }> {
  const [{ data, error }, { count }] = await Promise.all([
    supabase
      .from("notifikasi")
      .select("id, jenis, judul, isi, tautan, dibaca_at, created_at")
      .order("created_at", { ascending: false })
      .limit(limit),
    supabase.from("notifikasi").select("id", { count: "exact", head: true }).is("dibaca_at", null),
  ]);
  if (error) console.error("Gagal memuat notifikasi:", error.message);
  return {
    items: (data as NotifikasiBaris[] | null) ?? [],
    belumDibaca: count ?? 0,
  };
}

/**
 * Mengevaluasi kondisi SKP bulan/triwulan berjalan, saldo kredit, dan ingatan kedaluwarsa,
 * lalu menyisipkan pengingat baru secara idempoten (tidak menduplikasi kunci yang sama).
 */
export async function sinkronkanNotifikasiPengguna(
  supabase: SupabaseClient,
  userId: string,
  tahun: number,
  hariIni: string = hariIniJakarta(),
  opsi?: OpsiAmbilRencana,
): Promise<void> {
  try {
    const yr = Number(hariIni.slice(0, 4));
    const mo = Number(hariIni.slice(5, 7));
    const { mulai, akhir } = rentangBulan(yr, mo);
    const tw = triwulanDari(hariIni);
    const kodeBulan = `B${String(mo).padStart(2, "0")}` as PeriodeBulanan;

    const { mulai: mulaiTw, akhir: akhirTw } = rentangPeriode(tw, tahun);
    const [rencana, { data: logsBulan }, { data: logsTw }, liburBulan, { data: realisasiTw }, { data: ingatanList }, kredit] =
      await Promise.all([
        opsi ? ambilRencanaAktif(supabase, tahun, undefined, opsi) : ambilRencanaAktif(supabase, tahun),
        supabase.from("logs").select("tanggal, is_holiday").gte("tanggal", mulai).lte("tanggal", akhir),
        supabase.from("logs").select("rhk_id, is_holiday").gte("tanggal", mulaiTw).lte("tanggal", akhirTw),
        ambilHariLiburRentang(supabase, mulai, akhir),
        supabase.from("realisasi").select("rhk_id, teks").eq("tahun", tahun).eq("periode", tw),
        supabase.from("ingatan").select("id, aktif, berlaku_sampai"),
        ambilKredit(supabase),
      ]);

    const rhkIds = rencana?.rhk.map((r) => r.id) ?? [];
    const { data: nonaktifTwRaw } =
      rhkIds.length > 0
        ? await supabase.from("rhk_nonaktif").select("rhk_id").eq("periode", tw).in("rhk_id", rhkIds)
        : { data: [] };
    const logTwIds = new Set(
      (logsTw ?? [])
        .filter((l) => !l.is_holiday && l.rhk_id)
        .map((l) => l.rhk_id as string),
    );
    const nonaktifEfektif = new Set(
      (nonaktifTwRaw ?? [])
        .map((n) => n.rhk_id as string)
        .filter((id) => !logTwIds.has(id)),
    );

    let realisasiRows = realisasiTw ?? [];
    if (rencana?.portal === "bkn" && rencana.periode_evaluasi === "bulanan") {
      const { data: realisasiBulan } = await supabase
        .from("realisasi")
        .select("rhk_id, teks")
        .eq("tahun", tahun)
        .eq("periode", kodeBulan);
      if (realisasiBulan) realisasiRows = realisasiBulan;
    }

    const realisasiSet = new Set(
      realisasiRows
        .filter((r) => String(r.teks ?? "").trim().length > 0)
        .map((r) => r.rhk_id as string),
    );
    const rhkAktifTanpaRealisasiTw = rencana
      ? rencana.rhk.filter((r) => !nonaktifEfektif.has(r.id) && !realisasiSet.has(r.id)).length
      : 0;
    const jumlahIngatanKedaluwarsa = (ingatanList ?? []).filter(
      (i) => i.aktif && i.berlaku_sampai && i.berlaku_sampai < hariIni,
    ).length;

    const kandidat = hitungPengingatOtomatis({
      hariIni,
      tahun,
      mulaiPeriode: mulaiPeriodeRencana(rencana?.periode, tahun),
      punyaRencana: Boolean(rencana),
      logsBulanIni: (logsBulan ?? []) as { tanggal: string; is_holiday: boolean }[],
      liburBulanIni: liburBulan,
      rhkAktifTanpaRealisasiTw,
      saldoKredit: kredit?.saldo ?? null,
      jumlahIngatanKedaluwarsa,
    });

    if (kandidat.length === 0) return;

    const { error: errUpsert } = await supabase.from("notifikasi").upsert(
      kandidat.map((k) => ({
        user_id: userId,
        kunci: k.kunci,
        jenis: k.jenis,
        judul: k.judul,
        isi: k.isi,
        tautan: k.tautan,
      })),
      { onConflict: "user_id,kunci", ignoreDuplicates: true },
    );
    if (errUpsert) console.error("Gagal menyisipkan pengingat notifikasi:", errUpsert.message);
  } catch (err) {
    console.error("Sinkronisasi notifikasi dilewati:", err);
  }
}

/** Mencatat hasil impor log massal secara best-effort tanpa mengganggu alur impor utama. */
export async function catatNotifikasiImporLog(
  supabase: SupabaseClient,
  userId: string,
  jumlahTersimpan: number,
  tahunLabel?: string,
): Promise<void> {
  if (jumlahTersimpan <= 0) return;
  try {
    await supabase.from("notifikasi").insert({
      user_id: userId,
      jenis: "impor_log",
      judul: `Impor massal ${jumlahTersimpan} log berhasil disimpan`,
      isi: tahunLabel
        ? `Catatan kegiatan periode ${tahunLabel} telah masuk ke daftar Log Harian Anda.`
        : "Catatan kegiatan hasil impor telah masuk ke daftar Log Harian Anda.",
      tautan: "/log",
    });
  } catch (err) {
    console.error("Gagal mencatat notifikasi impor log:", err);
  }
}

export const hitungBelumDibacaCached = cache(async (): Promise<number> => {
  const supabase = await serverSupabase();
  const { count, error } = await supabase
    .from("notifikasi")
    .select("id", { count: "exact", head: true })
    .is("dibaca_at", null);
  if (error) return 0;
  return count ?? 0;
});
