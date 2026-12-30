import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { serverSupabase } from "@/lib/sesi-server";
import { hariIniJakarta } from "@/lib/periode";
import { COOKIE_RENCANA, COOKIE_TAHUN } from "@/lib/tata-letak";
import { pilihTahun, tahunDari, type KonteksTahun } from "@/lib/tahun";

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Tahun SKP dan rencanaId opsional yang sedang dibuka untuk permintaan ini (sekali per render). */
export const konteksTahun = cache(
  async (): Promise<KonteksTahun & { hariIni: string; logCount: number; rencanaId: string | null }> => {
    const supabase = await serverSupabase();
    const [toko, { data: rencanaRows }, rpcRingkasan] = await Promise.all([
      cookies(),
      supabase.from("rencana_skp").select("id, tahun").eq("status", "aktif"),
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
    const daftarRencana = (rencanaRows ?? []) as { id?: string; tahun: number }[];
    const denganRencana = [...new Set(daftarRencana.map((r) => r.tahun))];
    const denganLog = Object.keys(hitungLog).map(Number);

    const konteks = pilihTahun({
      cookie: toko.get(COOKIE_TAHUN)?.value,
      denganRencana,
      denganLog,
      hariIni,
    });

    const cookieRencana = toko.get(COOKIE_RENCANA)?.value?.trim() ?? "";
    const rencanaId =
      POLA_UUID.test(cookieRencana) && daftarRencana.some((r) => r.id === cookieRencana && r.tahun === konteks.tahun)
        ? cookieRencana
        : null;

    return {
      ...konteks,
      hariIni,
      logCount: hitungLog[konteks.tahun] ?? 0,
      rencanaId,
    };
  },
);
