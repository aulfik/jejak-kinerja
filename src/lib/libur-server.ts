import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { HariLibur } from "@/lib/kalender";
import { tahunDari } from "@/lib/tahun";

const TTL_LIBUR_MS = 24 * 60 * 60 * 1000;
const cacheLiburPerTahun = new Map<number, { data: HariLibur[]; kedaluwarsaAt: number }>();

/**
 * Mengambil daftar hari libur nasional dan cuti bersama pada rentang [mulai, akhir] dengan cache
 * memori per tahun (TTL 24 jam). Aman dibagikan antar pengguna karena `hari_libur` bersifat baca-saja
 * untuk seluruh pengguna masuk.
 */
export async function ambilHariLiburRentang(
  supabase: SupabaseClient,
  mulai: string,
  akhir: string,
): Promise<HariLibur[]> {
  if (!mulai || !akhir || mulai > akhir) return [];

  const thAwal = tahunDari(mulai);
  const thAkhir = tahunDari(akhir);
  if (!Number.isInteger(thAwal) || !Number.isInteger(thAkhir) || thAkhir < thAwal || thAkhir - thAwal > 20) {
    return [];
  }

  const tahunList: number[] = [];
  for (let t = thAwal; t <= thAkhir; t++) tahunList.push(t);

  const sekarang = Date.now();
  const perluAmbil = tahunList.filter((t) => {
    const entri = cacheLiburPerTahun.get(t);
    return !entri || entri.kedaluwarsaAt <= sekarang;
  });

  if (perluAmbil.length > 0) {
    const hasil = await Promise.all(
      perluAmbil.map(async (t) => {
        const { data, error } = await supabase
          .from("hari_libur")
          .select("tanggal, nama, jenis")
          .gte("tanggal", `${t}-01-01`)
          .lte("tanggal", `${t}-12-31`)
          .order("tanggal", { ascending: true });
        return { tahun: t, data: (data ?? []) as HariLibur[], error };
      }),
    );

    const hasilSementara = new Map<number, HariLibur[]>();
    for (const h of hasil) {
      if (!h.error) {
        cacheLiburPerTahun.set(h.tahun, {
          data: h.data,
          kedaluwarsaAt: Date.now() + TTL_LIBUR_MS,
        });
      }
      hasilSementara.set(h.tahun, h.data);
    }

    const gabung = tahunList.flatMap((t) => cacheLiburPerTahun.get(t)?.data ?? hasilSementara.get(t) ?? []);
    return gabung
      .filter((item) => item.tanggal >= mulai && item.tanggal <= akhir)
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  }

  const gabung = tahunList.flatMap((t) => cacheLiburPerTahun.get(t)?.data ?? []);
  return gabung
    .filter((item) => item.tanggal >= mulai && item.tanggal <= akhir)
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal));
}

export function bersihkanCacheHariLibur(): void {
  cacheLiburPerTahun.clear();
}
