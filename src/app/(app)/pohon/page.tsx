import { ambilRencanaAktifCached } from "@/lib/data";
import { ambilProfilCached, serverSupabase } from "@/lib/sesi-server";
import { PageHeader } from "@/components/notion/ui";
import { PanelKesiapan } from "@/components/panel-kesiapan";
import { hitungKesiapanPeriode, periodeKesiapanAcuan } from "@/lib/kesiapan";
import { hariIniJakarta, rentangPeriode } from "@/lib/periode";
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

  const hariIni = hariIniJakarta();
  const periodeAcuan = periodeKesiapanAcuan(rencana.tahun, hariIni);
  const rentangAcuan = rentangPeriode(periodeAcuan, rencana.tahun);
  const daftarRhk = rencana.rhk;
  const ids = daftarRhk.map((r) => r.id);
  const [{ data: logs }, { data: nonaktif }, { data: realisasi }, menungguRes, profil] = await Promise.all([
    ids.length
      ? supabase
          .from("logs")
          .select(
            "id, tanggal, rhk_id, indikator_teks, nama_aktivitas, deskripsi, kuantitas, satuan, dokumen_pendukung, link_bukti, is_holiday, diinput_portal_at",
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
    supabase
      .from("logs")
      .select("id", { count: "exact", head: true })
      .eq("menunggu_rhk", true)
      .eq("is_holiday", false)
      .gte("tanggal", rentangAcuan.mulai)
      .lte("tanggal", rentangAcuan.akhir),
    ambilProfilCached(),
  ]);

  const tersimpanAcuan = Object.fromEntries(
    (realisasi ?? [])
      .filter((r) => r.periode === periodeAcuan)
      .map((r) => [r.rhk_id as string, (r.teks as string) ?? ""]),
  );
  const kesiapanPohon = hitungKesiapanPeriode({
    periode: periodeAcuan,
    tahun: rencana.tahun,
    hariIni,
    rhk: daftarRhk.map((r) => ({
      id: r.id,
      code: r.code,
      shortTitle: r.short_title,
      title: r.title,
      jenis: r.jenis,
      linkBukti: r.link_bukti,
    })),
    logs: (logs ?? []) as (LogPohon & { diinput_portal_at?: string | null })[],
    tersimpan: tersimpanAcuan,
    nonaktif: nonaktif ?? [],
    folderUtama: profil?.folder_drive_utama ?? null,
    jumlahMenungguRhk: menungguRes.count ?? 0,
  });

  return (
    <div className="space-y-5">
      <PageHeader
        icon="🌳"
        title={`Pohon Kinerja ${rencana.tahun}`}
        description="Hubungan RHK, log harian, dan narasi realisasi periodik sepanjang tahun."
      />
      <PanelKesiapan ringkasan={kesiapanPohon} ringkas />
      <PohonKinerja
        key={rencana.tahun}
        tahun={rencana.tahun}
        rhk={daftarRhk as RhkPohon[]}
        logs={(logs ?? []) as LogPohon[]}
        nonaktif={nonaktif ?? []}
        realisasi={realisasi ?? []}
        hariIni={hariIni}
        folderUtama={profil?.folder_drive_utama ?? null}
      />
    </div>
  );
}
