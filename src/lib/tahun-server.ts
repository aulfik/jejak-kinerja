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
  const [toko, { data: rencanaRows }, rpcRingkasan] = await Promise.all([
    cookies(),
    supabase.from("rencana_skp").select("tahun").eq("status", "aktif"),
    supabase.rpc("ringkasan_tahun_log_saya"),
  ]);

  const hitungLog: Record<number, number> = {};
  if (!rpcRingkasan.error && Array.isArray(rpcRingkasan.data)) {
    for (const row of rpcRingkasan.data as { tahun?: number; jumlah?: number | string }[]) {
      const t = Number(row.tahun);
      const jml = Number(row.jumlah ?? 0);
      if (Number.isInteger(t) && t >= 2000 && t <= 2100 && Number.isFinite(jml) && jml > 0) {
        hitungLog[t] = jml;
      }
    }
  } else {
    // Fallback aman bila RPC belum diterapkan pada lingkungan tertentu.
    const { data: logRows } = await supabase
      .from("logs")
      .select("tanggal")
      .order("tanggal", { ascending: true })
      .limit(1000);
    for (const row of logRows ?? []) {
      const t = typeof row.tanggal === "string" ? tahunDari(row.tanggal) : NaN;
      if (Number.isInteger(t) && t >= 2000 && t <= 2100) {
        hitungLog[t] = (hitungLog[t] ?? 0) + 1;
      }
    }
  }

  const hariIni = hariIniJakarta();
  const denganRencana = (rencanaRows ?? []).map((r) => r.tahun as number);
  const denganLog = Object.keys(hitungLog).map(Number);

  const konteks = pilihTahun({
    cookie: toko.get(COOKIE_TAHUN)?.value,
    denganRencana,
    denganLog,
    hariIni,
  });

  return {
    ...konteks,
    hariIni,
    logCount: hitungLog[konteks.tahun] ?? 0,
  };
});
