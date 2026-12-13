import { ambilRencanaAktifCached } from "@/lib/data";
import { ambilProfilCached, serverSupabase } from "@/lib/sesi-server";
import { PageHeader } from "@/components/notion/ui";
import { hariIniJakarta } from "@/lib/periode";
import type { LogPohon, RhkPohon } from "@/lib/pohon";
import { PohonKinerja } from "../rencana/pohon-kinerja";
import { konteksTahun } from "@/lib/tahun-server";
import { RencanaBelumAda } from "@/components/rencana-belum-ada";

export const metadata = { title: "Pohon Kinerja · Jejak Kinerja" };

export default async function HalamanPohon() {
  const [supabase, { tahun, denganRencana }] = await Promise.all([serverSupabase(), konteksTahun()]);
  const rencana = await ambilRencanaAktifCached(tahun);

  if (!rencana) {
    return <RencanaBelumAda icon="🌳" judul={`Pohon Kinerja ${tahun}`} tahun={tahun} tahunLain={denganRencana} />;
  }

  const daftarRhk = rencana.rhk;
  const ids = daftarRhk.map((r) => r.id);
  const [{ data: logs }, { data: nonaktif }, { data: realisasi }, profil] = await Promise.all([
    ids.length
      ? supabase
          .from("logs")
          .select(
            "id, tanggal, rhk_id, indikator_teks, nama_aktivitas, deskripsi, kuantitas, satuan, dokumen_pendukung, link_bukti, is_holiday",
          )
          .in("rhk_id", ids)
          .gte("tanggal", `${rencana.tahun}-01-01`)
          .lte("tanggal", `${rencana.tahun}-12-31`)
          .order("tanggal")
      : Promise.resolve({ data: [] as LogPohon[] }),
    ids.length
      ? supabase.from("rhk_nonaktif").select("rhk_id, periode, alasan").in("rhk_id", ids)
      : Promise.resolve({ data: [] }),
    ids.length
      ? supabase.from("realisasi").select("rhk_id, periode, teks").in("rhk_id", ids).eq("tahun", rencana.tahun)
      : Promise.resolve({ data: [] }),
    ambilProfilCached(),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        icon="🌳"
        title={`Pohon Kinerja ${rencana.tahun}`}
        description="Hubungan RHK, log harian, dan narasi realisasi periodik sepanjang tahun."
      />
      <PohonKinerja
        key={rencana.tahun}
        tahun={rencana.tahun}
        rhk={daftarRhk as RhkPohon[]}
        logs={(logs ?? []) as LogPohon[]}
        nonaktif={nonaktif ?? []}
        realisasi={realisasi ?? []}
        hariIni={hariIniJakarta()}
        folderUtama={profil?.folder_drive_utama ?? null}
      />
    </div>
  );
}
