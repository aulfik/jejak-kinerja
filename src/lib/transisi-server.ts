import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ambilRencanaAktif } from "@/lib/data";
import { deteksiIngatanPerluDitinjau, type Ingatan } from "@/lib/ingatan";
import { masaTransisi, susunKartuTransisi, type KartuTransisi, type MasaTransisi } from "@/lib/transisi";

/** Data kartu "Mulai SKP baru / Tutup SKP lama" di Beranda. null di luar Desember–Februari atau bila tidak perlu. */
export async function ambilKartuTransisi(
  supabase: SupabaseClient,
  hariIni: string,
  denganRencana: number[],
): Promise<(KartuTransisi & { masa: MasaTransisi }) | null> {
  const masa = masaTransisi(hariIni);
  if (!masa || !denganRencana.includes(masa.lama)) return null;
  const { lama, baru } = masa;
  const adaRencanaBaru = denganRencana.includes(baru);

  const [rencanaLama, rencanaBaruRow, { data: daftarIngatan }, { count: menunggu }, { data: realisasi }] = await Promise.all([
    ambilRencanaAktif(supabase, lama),
    adaRencanaBaru
      ? supabase.from("rencana_skp").select("created_at").eq("tahun", baru).eq("status", "aktif").maybeSingle()
      : Promise.resolve({ data: null }),
    adaRencanaBaru
      ? supabase.from("ingatan").select("id, jenis, isi, sumber, skill, aktif, berlaku_sampai, updated_at")
      : Promise.resolve({ data: null }),
    supabase
      .from("logs")
      .select("id", { count: "exact", head: true })
      .eq("menunggu_rhk", true)
      .gte("tanggal", `${baru}-01-01`)
      .lte("tanggal", `${baru}-12-31`),
    supabase.from("realisasi").select("rhk_id, periode").eq("tahun", lama).in("periode", ["TW4", "Tahunan"]).neq("teks", ""),
  ]);
  const idRhk = new Set((rencanaLama?.rhk ?? []).map((r) => r.id));
  const hitung = (periode: string) =>
    new Set((realisasi ?? []).filter((r) => r.periode === periode && idRhk.has(r.rhk_id as string)).map((r) => r.rhk_id)).size;

  const ingatanPerluDitinjau =
    adaRencanaBaru && daftarIngatan?.length
      ? deteksiIngatanPerluDitinjau(daftarIngatan as Ingatan[], {
          tahunBaru: baru,
          hariIni,
          batasTinjauAt: (rencanaBaruRow as { created_at?: string } | null)?.created_at ?? null,
        }).length
      : 0;

  const kartu = susunKartuTransisi({
    masa,
    adaRencanaLama: true,
    adaRencanaBaru,
    menungguBaru: menunggu ?? 0,
    ingatanPerluDitinjau,
    jumlahRhkLama: idRhk.size,
    realisasiTw4: hitung("TW4"),
    realisasiTahunan: hitung("Tahunan"),
  });
  return kartu ? { ...kartu, masa } : null;
}
