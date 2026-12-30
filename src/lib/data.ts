import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { JenisPortal } from "./portal";
import { hariIniJakarta, triwulanDari } from "./periode";
import { serverSupabase } from "./sesi-server";

export type OpsiAmbilRencana = {
  rencanaId?: string | null;
  portal?: JenisPortal | null;
};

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
  eksternalId?: string | null;
  indikatorKunci?: string | null;
  targetTeks?: string | null;
  perspektif?: string | null;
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
  eksternal_id?: string | null;
  rhk_pimpinan?: string | null;
};

export type RencanaAktif = {
  id: string;
  tahun: number;
  versi: number;
  portal?: JenisPortal;
  eksternal_id?: string | null;
  periode_mulai?: string | null;
  periode_akhir?: string | null;
  label_periode?: string | null;
  status_portal?: string | null;
  pendekatan?: string | null;
  periode_evaluasi: "bulanan" | "triwulanan" | null;
  periode: string | null;
  pangkat_gol?: string | null;
  dokumen?: Record<string, unknown> | null;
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
  portal?: JenisPortal | null;
  eksternal_id?: string | null;
  periode_mulai?: string | null;
  periode_akhir?: string | null;
  label_periode?: string | null;
  status_portal?: string | null;
  pendekatan?: string | null;
  periode_evaluasi: "bulanan" | "triwulanan" | null;
  periode: string | null;
  pangkat_gol?: string | null;
  dokumen?: Record<string, unknown> | null;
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
    portal: baris.portal === "bkn" ? "bkn" : "osdm",
    eksternal_id: baris.eksternal_id ?? null,
    periode_mulai: baris.periode_mulai ?? null,
    periode_akhir: baris.periode_akhir ?? null,
    label_periode: baris.label_periode ?? null,
    status_portal: baris.status_portal ?? null,
    pendekatan: baris.pendekatan ?? null,
    periode_evaluasi: baris.periode_evaluasi ?? null,
    periode: baris.periode ?? null,
    pangkat_gol: baris.pangkat_gol ?? null,
    dokumen: baris.dokumen && typeof baris.dokumen === "object" ? baris.dokumen : null,
    ...(baris.created_at ? { created_at: baris.created_at } : {}),
    rhk,
  };
}

const SELECT_RENCANA_RHK =
  "id, tahun, versi, portal, eksternal_id, periode_mulai, periode_akhir, label_periode, status_portal, pendekatan:dokumen->>pendekatan, periode_evaluasi, periode:dokumen->>periode, pangkat_gol:dokumen->pegawai->>pangkatGol, dokumen, created_at, rhk(id, code, jenis, short_title, title, indikator, indikator_terstruktur, default_satuan, link_bukti, target_deskripsi, penugasan_dari, eksternal_id, rhk_pimpinan, urutan)";

/**
 * Rencana SKP aktif beserta RHK-nya, atau null bila belum ada.
 * Prioritas deterministik saat terdapat lebih dari satu SKP aktif pada tahun yang sama:
 * 1) `opsi.rencanaId`
 * 2) `opsi.portal`
 * 3) `profiles.portal_bawaan` (fallback "osdm")
 * 4) `created_at` terbaru.
 */
const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function ambilRencanaAktif(
  supabase: SupabaseClient,
  tahun?: number,
  userId?: string,
  opsi?: OpsiAmbilRencana,
): Promise<RencanaAktif | null> {
  let kueri = supabase
    .from("rencana_skp")
    .select(SELECT_RENCANA_RHK)
    .eq("status", "aktif")
    .order("urutan", { referencedTable: "rhk", ascending: true });
  if (userId) kueri = kueri.eq("user_id", userId);

  if (opsi?.rencanaId) {
    if (!POLA_UUID.test(opsi.rencanaId)) return null;
    const { data } = await kueri.eq("id", opsi.rencanaId).limit(1);
    const baris = (data as unknown as RencanaDenganRhkRow[] | null)?.[0];
    return baris ? rapikanRencanaRow(baris) : null;
  }

  if (tahun) kueri = kueri.eq("tahun", tahun);
  if (opsi?.portal) kueri = kueri.eq("portal", opsi.portal);

  const { data } = await kueri
    .order("tahun", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(opsi?.portal ? 1 : 20);
  const barisList = (data as unknown as RencanaDenganRhkRow[] | null) ?? [];
  if (barisList.length === 0) return null;
  if (barisList.length === 1 || opsi?.portal) return rapikanRencanaRow(barisList[0]);

  let portalPrioritas: JenisPortal = "osdm";
  try {
    let qp = supabase.from("profiles").select("portal_bawaan");
    if (userId) qp = qp.eq("id", userId);
    const { data: prof } = await qp.limit(1);
    const p = (prof as { portal_bawaan?: string | null }[] | null)?.[0]?.portal_bawaan;
    if (p === "bkn" || p === "osdm") portalPrioritas = p;
  } catch {
    portalPrioritas = "osdm";
  }

  const tahunTerpilih = barisList[0].tahun;
  const padaTahun = barisList.filter((r) => r.tahun === tahunTerpilih);
  const cocokPortal = padaTahun.find((r) => (r.portal === "bkn" ? "bkn" : "osdm") === portalPrioritas);
  return rapikanRencanaRow(cocokPortal ?? padaTahun[0] ?? barisList[0]);
}

export const ambilRencanaAktifCached = cache(
  async (
    tahun?: number,
    rencanaId?: string | null,
    portal?: JenisPortal | null,
  ): Promise<RencanaAktif | null> =>
    ambilRencanaAktif(
      await serverSupabase(),
      tahun,
      undefined,
      rencanaId || portal ? { rencanaId, portal } : undefined,
    ),
);

export type ItemDaftarRencanaRingkas = {
  id: string;
  tahun: number;
  versi: number;
  portal: JenisPortal;
  labelPeriode: string | null;
  periode: string | null;
  jabatan: string | null;
  createdAt: string | null;
};

/** Daftar ringkas seluruh SKP aktif pada satu tahun (dipakai komponen PemilihRencana). */
export const ambilDaftarRencanaTahunCached = cache(
  async (tahun: number): Promise<ItemDaftarRencanaRingkas[]> => {
    const supabase = await serverSupabase();
    const { data } = await supabase
      .from("rencana_skp")
      .select(
        "id, tahun, versi, portal, label_periode, periode:dokumen->>periode, jabatan:dokumen->pegawai->>jabatan, created_at",
      )
      .eq("tahun", tahun)
      .eq("status", "aktif")
      .order("created_at", { ascending: false });
    return ((data ?? []) as {
      id: string;
      tahun: number;
      versi: number;
      portal?: string | null;
      label_periode?: string | null;
      periode?: string | null;
      jabatan?: string | null;
      created_at?: string | null;
    }[]).map((r) => ({
      id: r.id,
      tahun: r.tahun,
      versi: r.versi,
      portal: r.portal === "bkn" ? "bkn" : "osdm",
      labelPeriode: r.label_periode ?? null,
      periode: r.periode ?? null,
      jabatan: r.jabatan ?? null,
      createdAt: r.created_at ?? null,
    }));
  },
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
