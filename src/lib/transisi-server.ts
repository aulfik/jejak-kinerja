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

  const [
    rencanaLama,
    rencanaBaruRow,
    { data: daftarIngatan },
    { count: menunggu },
    { data: realisasi },
    { data: logTw4 },
  ] = await Promise.all([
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
      .eq("is_holiday", false)
      .eq("menunggu_rhk", true)
      .gte("tanggal", `${baru}-01-01`)
      .lte("tanggal", `${baru}-12-31`),
    supabase.from("realisasi").select("rhk_id, periode, teks").eq("tahun", lama).in("periode", ["TW4", "Tahunan"]),
    supabase
      .from("logs")
      .select("rhk_id")
      .eq("is_holiday", false)
      .gte("tanggal", `${lama}-10-01`)
      .lte("tanggal", `${lama}-12-31`),
  ]);

  const idRhkList = (rencanaLama?.rhk ?? []).map((r) => r.id);
  const idRhk = new Set(idRhkList);
  const { data: nonaktifTw4Raw } =
    idRhkList.length > 0
      ? await supabase.from("rhk_nonaktif").select("rhk_id").eq("periode", "TW4").in("rhk_id", idRhkList)
      : { data: [] };

  const logTw4Ids = new Set((logTw4 ?? []).map((l) => l.rhk_id as string).filter(Boolean));
  const nonaktifTw4Efektif = new Set(
    (nonaktifTw4Raw ?? [])
      .map((n) => n.rhk_id as string)
      .filter((id) => idRhk.has(id) && !logTw4Ids.has(id)),
  );

  const realisasiIsi = (realisasi ?? []).filter((r) => String(r.teks ?? "").trim().length > 0);
  const hitung = (periode: string) =>
    new Set(
      realisasiIsi
        .filter((r) => r.periode === periode && idRhk.has(r.rhk_id as string))
        .filter((r) => (periode !== "TW4" && periode !== "Tahunan") || !nonaktifTw4Efektif.has(r.rhk_id as string))
        .map((r) => r.rhk_id),
    ).size;

  const ingatanPerluDitinjau =
    adaRencanaBaru && daftarIngatan?.length
      ? deteksiIngatanPerluDitinjau(daftarIngatan as Ingatan[], {
          tahunBaru: baru,
          hariIni,
          batasTinjauAt: (rencanaBaruRow as { created_at?: string } | null)?.created_at ?? null,
        }).length
      : 0;

  const targetTw4 = Math.max(0, idRhk.size - nonaktifTw4Efektif.size);
  const realisasiTw4Tercapai = hitung("TW4");
  const kartu = susunKartuTransisi({
    masa,
    adaRencanaLama: true,
    adaRencanaBaru,
    menungguBaru: menunggu ?? 0,
    ingatanPerluDitinjau,
    jumlahRhkLama: targetTw4,
    realisasiTw4: realisasiTw4Tercapai,
    realisasiTahunan: Math.min(hitung("Tahunan"), targetTw4),
  });
  return kartu ? { ...kartu, masa } : null;
}
