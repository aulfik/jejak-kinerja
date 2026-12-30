import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ambilRencanaAktif, type OpsiAmbilRencana } from "@/lib/data";
import { deteksiIngatanPerluDitinjau, type Ingatan } from "@/lib/ingatan";
import { masaTransisi, susunKartuTransisi, type KartuTransisi, type MasaTransisi } from "@/lib/transisi";

/** Data kartu "Mulai SKP baru / Tutup SKP lama" di Beranda. null di luar Desember–Februari atau bila tidak perlu. */
export async function ambilKartuTransisi(
  supabase: SupabaseClient,
  hariIni: string,
  denganRencana: number[],
  opsi?: OpsiAmbilRencana,
): Promise<(KartuTransisi & { masa: MasaTransisi }) | null> {
  const masa = masaTransisi(hariIni);
  if (!masa || !denganRencana.includes(masa.lama)) return null;
  const { lama, baru } = masa;
  const adaRencanaBaru = denganRencana.includes(baru);

  const [
    rencanaLama,
    rencanaBaruRes,
    { data: daftarIngatan },
    { count: menunggu },
    { data: realisasi },
    { data: logTw4 },
  ] = await Promise.all([
    opsi ? ambilRencanaAktif(supabase, lama, undefined, opsi) : ambilRencanaAktif(supabase, lama),
    adaRencanaBaru
      ? (() => {
          let kueriBaru = supabase
            .from("rencana_skp")
            .select("created_at")
            .eq("tahun", baru)
            .eq("status", "aktif");
          if (opsi?.portal) kueriBaru = kueriBaru.eq("portal", opsi.portal);
          return kueriBaru.order("created_at", { ascending: false }).limit(1);
        })()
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
    supabase
      .from("realisasi")
      .select("rhk_id, periode, teks")
      .eq("tahun", lama)
      .in("periode", ["TW4", "Tahunan", "B12", "Final"]),
    supabase
      .from("logs")
      .select("rhk_id")
      .eq("is_holiday", false)
      .gte("tanggal", `${lama}-10-01`)
      .lte("tanggal", `${lama}-12-31`),
  ]);

  const rencanaBaruRow = Array.isArray(rencanaBaruRes.data)
    ? ((rencanaBaruRes.data[0] as { created_at?: string } | undefined) ?? null)
    : ((rencanaBaruRes.data as { created_at?: string } | null) ?? null);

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

  const adalahBkn = rencanaLama?.portal === "bkn";
  const realisasiIsi = (realisasi ?? []).filter((r) => String(r.teks ?? "").trim().length > 0);
  const hitung = (periodes: string[]) =>
    new Set(
      realisasiIsi
        .filter((r) => periodes.includes(String(r.periode)) && idRhk.has(r.rhk_id as string))
        .filter((r) => !nonaktifTw4Efektif.has(r.rhk_id as string))
        .map((r) => r.rhk_id),
    ).size;

  const ingatanPerluDitinjau =
    adaRencanaBaru && daftarIngatan?.length
      ? deteksiIngatanPerluDitinjau(daftarIngatan as Ingatan[], {
          tahunBaru: baru,
          hariIni,
          batasTinjauAt: rencanaBaruRow?.created_at ?? null,
        }).length
      : 0;

  const targetTw4 = Math.max(0, idRhk.size - nonaktifTw4Efektif.size);
  const realisasiTw4Tercapai = adalahBkn
    ? hitung(rencanaLama?.periode_evaluasi === "bulanan" ? ["B12", "TW4"] : ["TW4", "B12"])
    : hitung(["TW4"]);
  const realisasiTahunanTercapai = adalahBkn ? hitung(["Final", "Tahunan"]) : hitung(["Tahunan"]);
  const kartu = susunKartuTransisi({
    masa,
    adaRencanaLama: true,
    adaRencanaBaru,
    menungguBaru: menunggu ?? 0,
    ingatanPerluDitinjau,
    jumlahRhkLama: targetTw4,
    realisasiTw4: realisasiTw4Tercapai,
    realisasiTahunan: Math.min(realisasiTahunanTercapai, targetTw4),
  });
  return kartu ? { ...kartu, masa } : null;
}
