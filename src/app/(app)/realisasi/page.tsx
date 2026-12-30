import { ambilRencanaAktifCached } from "@/lib/data";
import { PERIODE, periodeBerjalan, rentangPeriode, triwulanDari, type Periode } from "@/lib/periode";
import { konteksTahun } from "@/lib/tahun-server";
import { tahunDari } from "@/lib/tahun";
import { ambilKontakAdmin } from "@/lib/kontak-server";
import { RencanaBelumAda } from "@/components/rencana-belum-ada";
import { ambilKreditCached, ambilProfilCached, serverSupabase } from "@/lib/sesi-server";
import { Realisasi, type LogRingkasRealisasi } from "./realisasi";
import { KiatHalaman, Istilah } from "@/components/onboarding";
import { ARTI_ISTILAH } from "@/lib/onboarding";

export const metadata = { title: "Realisasi · Jejak Kinerja" };

export default async function HalamanRealisasi({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string; rencana?: string }>;
}) {
  const [supabase, { tahun, denganRencana, hariIni, rencanaId: rencanaCookie }, sp] = await Promise.all([
    serverSupabase(),
    konteksTahun(),
    searchParams,
  ]);
  const rencanaId = sp.rencana?.trim() || rencanaCookie;
  const rencana = await ambilRencanaAktifCached(tahun, rencanaId);

  if (!rencana) {
    return (
      <RencanaBelumAda
        icon="📊"
        judul={`Realisasi ${tahun}`}
        tahun={tahun}
        tahunLain={denganRencana}
        keterangan="Realisasi disusun dari log yang sudah punya RHK."
      />
    );
  }

  const { periode: p } = sp;
  const periode: Periode = PERIODE.includes(p as Periode)
    ? (p as Periode)
    : // Tahun lalu (mis. Januari 2027 membuka 2026) → TW4, tenggat yang sedang berjalan.
      triwulanDari(tahun < tahunDari(hariIni) ? `${tahun}-12-31` : hariIni);

  const { mulai, akhir } = rentangPeriode(periode, rencana.tahun);
  const batasAkhir = periodeBerjalan(periode, rencana.tahun, hariIni) ? hariIni : akhir;
  const rhkIds = rencana.rhk.map((r) => r.id);

  type BarisRealisasi = {
    rhk_id: string;
    teks: string;
    updated_at: string;
    umpan_balik_atasan?: string | null;
    umpan_balik_ditindaklanjuti?: boolean | null;
  };

  async function ambilRealisasiPeriode(): Promise<BarisRealisasi[]> {
    const res = await supabase
      .from("realisasi")
      .select("rhk_id, teks, updated_at, umpan_balik_atasan, umpan_balik_ditindaklanjuti")
      .eq("periode", periode)
      .eq("tahun", rencana!.tahun);
    if (res.error?.code === "42703") {
      const fallback = await supabase
        .from("realisasi")
        .select("rhk_id, teks, updated_at")
        .eq("periode", periode)
        .eq("tahun", rencana!.tahun);
      return (fallback.data ?? []) as BarisRealisasi[];
    }
    return (res.data ?? []) as BarisRealisasi[];
  }

  const [tersimpanRows, { data: logs }, { count: menungguCount }, { data: nonaktif }, kredit, profil, kontakAdmin] =
    await Promise.all([
      ambilRealisasiPeriode(),
      supabase
        .from("logs")
        .select(
          "id, tanggal, rhk_id, indikator_teks, nama_aktivitas, deskripsi, kuantitas, satuan, dokumen_pendukung, link_bukti, diinput_portal_at",
        )
        .eq("is_holiday", false)
        .not("rhk_id", "is", null)
        .gte("tanggal", mulai)
        .lte("tanggal", batasAkhir)
        .order("tanggal"),
      supabase
        .from("logs")
        .select("id", { count: "exact", head: true })
        .eq("menunggu_rhk", true)
        .eq("is_holiday", false)
        .gte("tanggal", mulai)
        .lte("tanggal", batasAkhir),
      rhkIds.length > 0
        ? supabase.from("rhk_nonaktif").select("rhk_id, periode, alasan").in("rhk_id", rhkIds)
        : Promise.resolve({ data: [] }),
      ambilKreditCached(),
      ambilProfilCached(),
      ambilKontakAdmin(),
    ]);

  const tersimpanMap: Record<string, string> = {};
  const umpanBalikAwal: Record<string, { teks: string; ditindaklanjuti: boolean }> = {};
  for (const row of tersimpanRows) {
    tersimpanMap[row.rhk_id] = row.teks;
    if (row.umpan_balik_atasan || row.umpan_balik_ditindaklanjuti) {
      umpanBalikAwal[row.rhk_id] = {
        teks: row.umpan_balik_atasan ?? "",
        ditindaklanjuti: Boolean(row.umpan_balik_ditindaklanjuti),
      };
    }
  }

  const logsByRhk: Record<string, LogRingkasRealisasi[]> = {};
  for (const l of logs ?? []) {
    const rhkId = l.rhk_id as string | null;
    if (!rhkId) continue;
    (logsByRhk[rhkId] ??= []).push({
      id: l.id as string,
      tanggal: l.tanggal as string,
      indikator_teks: (l.indikator_teks as string | null) ?? null,
      nama_aktivitas: l.nama_aktivitas as string,
      deskripsi: l.deskripsi as string,
      kuantitas: l.kuantitas as number | null,
      satuan: l.satuan as string | null,
      dokumen_pendukung: (l.dokumen_pendukung as string[] | null) ?? [],
      link_bukti: (l.link_bukti as string | null) ?? null,
      diinput_portal_at: (l.diinput_portal_at as string | null) ?? null,
    });
  }

  return (
    <>
      <KiatHalaman kunci="kiat:realisasi" judul="Cara menyusun realisasi">
        <p>Pilih periode (<Istilah arti={ARTI_ISTILAH.TW}>TW</Istilah> atau Tahunan), tinjau log harian terhubung pada setiap <Istilah arti={ARTI_ISTILAH.RHK}>RHK</Istilah>, lalu edit manual atau tekan <strong>Susun dengan AI</strong> per RHK maupun sekaligus.</p>
      </KiatHalaman>
      <Realisasi
        key={`${rencana.tahun}-${periode}`}
        periode={periode}
        tahun={rencana.tahun}
        hariIni={hariIni}
        folderUtama={profil?.folder_drive_utama ?? null}
        rhk={rencana.rhk.map((r) => ({
          id: r.id,
          code: r.code,
          shortTitle: r.short_title,
          title: r.title,
          jenis: r.jenis,
          indikator: r.indikator,
          indikatorTerstruktur: Array.isArray(r.indikator_terstruktur) ? r.indikator_terstruktur : [],
          targetDeskripsi: r.target_deskripsi ?? null,
          defaultSatuan: r.default_satuan ?? null,
          linkBukti: r.link_bukti,
        }))}
        tersimpan={tersimpanMap}
        umpanBalikAwal={umpanBalikAwal}
        logsByRhk={logsByRhk}
        nonaktif={nonaktif ?? []}
        jumlahMenungguRhk={menungguCount ?? 0}
        waAdmin={kontakAdmin.wa}
        telegramAdmin={kontakAdmin.telegram}
        kredit={kredit?.saldo ?? null}
      />
    </>
  );
}
