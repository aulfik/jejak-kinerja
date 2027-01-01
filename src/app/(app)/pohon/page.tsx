import { ambilRencanaAktifCached } from "@/lib/data";
import { ambilProfilCached, serverSupabase } from "@/lib/sesi-server";
import { PageHeader, Tag } from "@/components/notion/ui";
import { PanelCerminKinerja } from "@/components/panel-cermin-kinerja";
import { PanelKesiapan } from "@/components/panel-kesiapan";
import { PanelPentingTertunda } from "@/components/panel-penting-tertunda";
import { hitungCerminKinerja } from "@/lib/cermin-kinerja";
import { hitungKesiapanPeriode, periodeKesiapanAcuan, susunPentingTertunda } from "@/lib/kesiapan";
import { hariIniJakarta, rentangPeriode } from "@/lib/periode";
import type { LogPohon, RhkPohon } from "@/lib/pohon";
import { PohonKinerja } from "../rencana/pohon-kinerja";
import { konteksTahun } from "@/lib/tahun-server";
import { RencanaBelumAda } from "@/components/rencana-belum-ada";

export const metadata = { title: "Pohon Kinerja · Jejak Kinerja" };

export default async function HalamanPohon() {
  const [supabase, { tahun, denganRencana, rencanaId }] = await Promise.all([serverSupabase(), konteksTahun()]);
  const rencana = await ambilRencanaAktifCached(tahun, rencanaId);

  if (!rencana) {
    return <RencanaBelumAda icon="🌳" judul={`Pohon Kinerja ${tahun}`} tahun={tahun} tahunLain={denganRencana} />;
  }

  const hariIni = hariIniJakarta();
  const periodeAcuan = periodeKesiapanAcuan(rencana.tahun, hariIni);
  const rentangAcuan = rentangPeriode(periodeAcuan, rencana.tahun);
  const daftarRhk = rencana.rhk;
  const ids = daftarRhk.map((r) => r.id);
  const [{ data: logs }, { data: nonaktif }, { data: realisasi }, menungguRes, profil, aiUsageRes] = await Promise.all([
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
    supabase
      .from("ai_usage")
      .select("kredit_tertagih")
      .eq("tagih", true)
      .neq("model", "reservasi")
      .gte("created_at", `${rentangAcuan.mulai}T00:00:00+07:00`)
      .lte("created_at", `${rentangAcuan.akhir}T23:59:59+07:00`),
  ]);

  const aiRows = !aiUsageRes.error && Array.isArray(aiUsageRes.data) ? aiUsageRes.data : null;
  const kreditAiPeriode = aiRows
    ? aiRows.reduce((acc, row) => acc + Number((row as { kredit_tertagih?: number | null }).kredit_tertagih ?? 0), 0)
    : null;
  const jumlahPanggilanAi = aiRows ? aiRows.length : 0;

  const tersimpanAcuan = Object.fromEntries(
    (realisasi ?? [])
      .filter((r) => r.periode === periodeAcuan)
      .map((r) => [r.rhk_id as string, (r.teks as string) ?? ""]),
  );
  const rhkMasukan = daftarRhk.map((r) => ({
    id: r.id,
    code: r.code,
    shortTitle: r.short_title,
    title: r.title,
    jenis: r.jenis,
    linkBukti: r.link_bukti,
  }));
  const logMasukan = (logs ?? []) as (LogPohon & { diinput_portal_at?: string | null })[];

  const kesiapanPohon = hitungKesiapanPeriode({
    periode: periodeAcuan,
    tahun: rencana.tahun,
    hariIni,
    rhk: rhkMasukan,
    logs: logMasukan,
    tersimpan: tersimpanAcuan,
    nonaktif: nonaktif ?? [],
    folderUtama: profil?.folder_drive_utama ?? null,
    jumlahMenungguRhk: menungguRes.count ?? 0,
  });

  const pentingTertunda = susunPentingTertunda({ kesiapan: kesiapanPohon });
  const cerminKinerja = hitungCerminKinerja({
    periode: periodeAcuan,
    tahun: rencana.tahun,
    hariIni,
    rhk: rhkMasukan,
    logs: logMasukan,
    tersimpan: tersimpanAcuan,
    nonaktif: nonaktif ?? [],
    folderUtama: profil?.folder_drive_utama ?? null,
    kreditAiPeriode,
    jumlahPanggilanAi,
  });

  const portalLabel = rencana.portal === "bkn" ? "e-Kinerja BKN" : "OSDM";

  return (
    <div className="space-y-5">
      <PageHeader
        icon="🌳"
        title={`Pohon Kinerja ${rencana.tahun}`}
        description="Hubungan RHK, log harian, dan narasi realisasi periodik sepanjang tahun."
        actions={<Tag color={rencana.portal === "bkn" ? "blue" : "gray"}>{portalLabel}</Tag>}
      />
      <PanelKesiapan ringkasan={kesiapanPohon} ringkas />
      <PanelPentingTertunda
        items={pentingTertunda}
        labelPeriode={kesiapanPohon.labelPeriode}
        ringkas
        batasTampil={4}
      />
      <PanelCerminKinerja ringkasan={cerminKinerja} />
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
