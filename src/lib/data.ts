import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { hariIniJakarta, triwulanDari } from "./periode";
import { serverSupabase } from "./sesi-server";

export type IndikatorTerstrukturRhk = {
  teks: string;
  aspek?: string[];
  target?: {
    operator?: string;
    nilai?: number;
    satuan?: string;
    per?: string | null;
    catatan?: string | null;
  } | null;
  jenisBukti?: string[];
  catatan?: string;
};

export type RhkRingkas = {
  id: string;
  code: string;
  jenis: "Utama" | "Tambahan";
  short_title: string;
  title: string;
  indikator: string[];
  indikator_terstruktur?: IndikatorTerstrukturRhk[];
  default_satuan: string | null;
  link_bukti: string | null;
  target_deskripsi?: string | null;
  penugasan_dari?: string[];
};

export type RencanaAktif = {
  id: string;
  tahun: number;
  versi: number;
  periode_evaluasi: "bulanan" | "triwulanan" | null;
  periode: string | null;
  pangkat_gol?: string | null;
  created_at?: string;
  rhk: RhkRingkas[];
};

export type RhkStatistik = {
  rhkId: string;
  totalLogs: number;
  totalOutput: number;
  terjadwal: number;
  twBreakdown: {
    TW1: number;
    TW2: number;
    TW3: number;
    TW4: number;
  };
};

type RencanaDenganRhkRow = {
  id: string;
  tahun: number;
  versi: number;
  periode_evaluasi: "bulanan" | "triwulanan" | null;
  periode: string | null;
  pangkat_gol?: string | null;
  created_at?: string;
  rhk: (RhkRingkas & { urutan?: number })[] | null;
};

function rapikanRencanaRow(baris: RencanaDenganRhkRow): RencanaAktif {
  const rhk = [...(baris.rhk ?? [])]
    .sort((a, b) => (a.urutan ?? 0) - (b.urutan ?? 0))
    .map((item) => {
      const { urutan: _u, ...r } = item;
      void _u;
      return r as RhkRingkas;
    });
  return {
    id: baris.id,
    tahun: baris.tahun,
    versi: baris.versi,
    periode_evaluasi: baris.periode_evaluasi ?? null,
    periode: baris.periode ?? null,
    pangkat_gol: baris.pangkat_gol ?? null,
    ...(baris.created_at ? { created_at: baris.created_at } : {}),
    rhk,
  };
}

const SELECT_RENCANA_RHK =
  "id, tahun, versi, periode_evaluasi, periode:dokumen->>periode, pangkat_gol:dokumen->pegawai->>pangkatGol, created_at, rhk(id, code, jenis, short_title, title, indikator, indikator_terstruktur, default_satuan, link_bukti, target_deskripsi, penugasan_dari, urutan)";

/**
 * Rencana SKP aktif beserta RHK-nya, atau null bila belum ada. Dengan `tahun`: Rencana SKP tahun itu
 * (lihat konteksTahun / tahunDari); tanpa `tahun`: yang terbaru.
 */
export async function ambilRencanaAktif(
  supabase: SupabaseClient,
  tahun?: number,
  userId?: string,
): Promise<RencanaAktif | null> {
  let kueri = supabase
    .from("rencana_skp")
    .select(SELECT_RENCANA_RHK)
    .eq("status", "aktif")
    .order("urutan", { referencedTable: "rhk", ascending: true });
  if (userId) kueri = kueri.eq("user_id", userId);
  if (tahun) kueri = kueri.eq("tahun", tahun);
  const { data: rencana } = await kueri.order("tahun", { ascending: false }).limit(1).maybeSingle();
  if (!rencana) return null;
  return rapikanRencanaRow(rencana as unknown as RencanaDenganRhkRow);
}

export const ambilRencanaAktifCached = cache(async (tahun?: number): Promise<RencanaAktif | null> =>
  ambilRencanaAktif(await serverSupabase(), tahun),
);

export const ambilSemuaRencanaAktifCached = cache(async (): Promise<RencanaAktif[]> => {
  const supabase = await serverSupabase();
  const { data } = await supabase
    .from("rencana_skp")
    .select(SELECT_RENCANA_RHK)
    .eq("status", "aktif")
    .order("tahun", { ascending: false })
    .order("urutan", { referencedTable: "rhk", ascending: true });
  return ((data ?? []) as unknown as RencanaDenganRhkRow[]).map(rapikanRencanaRow);
});

/** Ambil ringkasan statistik agregat per RHK (ber-RLS). */
export async function ambilStatistikRhk(
  supabase: SupabaseClient,
  rhkIds?: string[],
): Promise<Record<string, RhkStatistik>> {
  let query = supabase.from("rhk_statistik").select("*");
  if (rhkIds && rhkIds.length > 0) {
    query = query.in("rhk_id", rhkIds);
  }
  const { data, error } = await query;
  if (!error && data) {
    const hasil: Record<string, RhkStatistik> = {};
    for (const row of data) {
      hasil[row.rhk_id] = {
        rhkId: row.rhk_id,
        totalLogs: Number(row.total_logs || 0),
        totalOutput: Number(row.total_output || 0),
        terjadwal: Number(row.terjadwal || 0),
        twBreakdown: {
          TW1: Number(row.tw1 || 0),
          TW2: Number(row.tw2 || 0),
          TW3: Number(row.tw3 || 0),
          TW4: Number(row.tw4 || 0),
        },
      };
    }
    return hasil;
  }

  // Fallback agregasi langsung dari tabel logs ber-RLS
  const logsQuery = supabase
    .from("logs")
    .select("id, rhk_id, kuantitas, tanggal, is_holiday");
  if (rhkIds && rhkIds.length > 0) {
    logsQuery.in("rhk_id", rhkIds);
  }
  const { data: logsData } = await logsQuery;
  const hasil: Record<string, RhkStatistik> = {};
  const hariIni = hariIniJakarta();

  for (const id of rhkIds ?? []) {
    hasil[id] = {
      rhkId: id,
      totalLogs: 0,
      totalOutput: 0,
      terjadwal: 0,
      twBreakdown: { TW1: 0, TW2: 0, TW3: 0, TW4: 0 },
    };
  }

  for (const log of logsData ?? []) {
    if (!log.rhk_id || log.is_holiday) continue;
    if (!hasil[log.rhk_id]) {
      hasil[log.rhk_id] = {
        rhkId: log.rhk_id,
        totalLogs: 0,
        totalOutput: 0,
        terjadwal: 0,
        twBreakdown: { TW1: 0, TW2: 0, TW3: 0, TW4: 0 },
      };
    }
    const s = hasil[log.rhk_id];
    if (log.tanggal > hariIni) {
      s.terjadwal += 1;
    } else {
      s.totalLogs += 1;
      s.totalOutput += Number(log.kuantitas || 0);
      const tw = triwulanDari(log.tanggal);
      s.twBreakdown[tw] += 1;
    }
  }

  return hasil;
}

export { namaHari, mundurHari } from "./periode";
