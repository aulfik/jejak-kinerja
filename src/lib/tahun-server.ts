import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { serverSupabase } from "@/lib/sesi-server";
import { hariIniJakarta } from "@/lib/periode";
import { COOKIE_TAHUN } from "@/lib/tata-letak";
import { pilihTahun, tahunDari, type KonteksTahun } from "@/lib/tahun";

/** Tahun SKP yang sedang dibuka untuk permintaan ini (sekali per render; layout dan halaman berbagi hasil). */
export const konteksTahun = cache(async (): Promise<KonteksTahun & { hariIni: string; logCount: number }> => {
  const supabase = await serverSupabase();
  const [toko, { data: rencanaRows }, { data: logRows }] = await Promise.all([
    cookies(),
    supabase.from("rencana_skp").select("tahun").eq("status", "aktif"),
    supabase.from("logs").select("tanggal").limit(1000),
  ]);

  const hitungLog: Record<number, number> = {};
  for (const row of logRows ?? []) {
    const t = typeof row.tanggal === "string" ? tahunDari(row.tanggal) : NaN;
    if (Number.isInteger(t) && t >= 2000 && t <= 2100) {
      hitungLog[t] = (hitungLog[t] ?? 0) + 1;
    }
  }

  const hariIni = hariIniJakarta();
  const denganRencana = (rencanaRows ?? []).map((r) => r.tahun as number);
  let denganLog = Object.keys(hitungLog).map(Number);

  // Bila jumlah baris mencapai batas 1000 PostgREST, pastikan tahun paling awal & jumlah log tahun terpilih tetap akurat.
  let logCountOverride: number | null = null;
  if ((logRows ?? []).length >= 1000) {
    const awalKonteks = pilihTahun({
      cookie: toko.get(COOKIE_TAHUN)?.value,
      denganRencana,
      denganLog,
      hariIni,
    });
    const [{ data: palingAwal }, { count: jumlahExact }] = await Promise.all([
      supabase.from("logs").select("tanggal").order("tanggal", { ascending: true }).limit(1),
      supabase
        .from("logs")
        .select("id", { count: "exact", head: true })
        .gte("tanggal", `${awalKonteks.tahun}-01-01`)
        .lte("tanggal", `${awalKonteks.tahun}-12-31`),
    ]);
    const tAwal = typeof palingAwal?.[0]?.tanggal === "string" ? tahunDari(palingAwal[0].tanggal) : NaN;
    if (Number.isInteger(tAwal) && tAwal >= 2000 && tAwal <= 2100 && !denganLog.includes(tAwal)) {
      denganLog = [...denganLog, tAwal];
    }
    if (typeof jumlahExact === "number") logCountOverride = jumlahExact;
  }

  const konteks = pilihTahun({
    cookie: toko.get(COOKIE_TAHUN)?.value,
    denganRencana,
    denganLog,
    hariIni,
  });

  return {
    ...konteks,
    hariIni,
    logCount: logCountOverride ?? hitungLog[konteks.tahun] ?? 0,
  };
});
