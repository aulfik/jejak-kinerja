import { ambilDaftarRencanaTahunCached, ambilRencanaAktifCached } from "@/lib/data";
import {
  daftarPeriodeUntukEvaluasi,
  PERIODE,
  periodeBerjalan,
  rentangPeriode,
  triwulanDari,
  type Periode,
  type PeriodeSemua,
} from "@/lib/periode";
import { konteksTahun } from "@/lib/tahun-server";
import { tahunDari } from "@/lib/tahun";
import { ambilKontakAdmin } from "@/lib/kontak-server";
import { kinerjaHarianAktif } from "@/lib/portal";
import { RencanaBelumAda } from "@/components/rencana-belum-ada";
import { PemilihRencana } from "@/components/pemilih-rencana";
import { ambilKreditCached, ambilProfilCached, serverSupabase } from "@/lib/sesi-server";
import { Realisasi, type LogRingkasRealisasi } from "./realisasi";
import {
  RealisasiBkn,
  type BuktiDukungItem,
  type RealisasiBknTersimpan,
  type RencanaAksiItem,
  type TautanCepatBkn,
} from "./realisasi-bkn";
import { KiatHalaman, Istilah } from "@/components/onboarding";
import { ARTI_ISTILAH } from "@/lib/onboarding";

export const metadata = { title: "Realisasi · Jejak Kinerja" };

export default async function HalamanRealisasi({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string; rencana?: string; tab?: string }>;
}) {
  const [supabase, { tahun, denganRencana, hariIni, rencanaId: rencanaCookie }, sp] = await Promise.all([
    serverSupabase(),
    konteksTahun(),
    searchParams,
  ]);
  const rencanaId = sp.rencana?.trim() || rencanaCookie;
  const [rencana, daftarRencanaTahun] = await Promise.all([
    ambilRencanaAktifCached(tahun, rencanaId),
    ambilDaftarRencanaTahunCached(tahun),
  ]);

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

  if (rencana.portal === "bkn") {
    const daftarPeriode = daftarPeriodeUntukEvaluasi(rencana.periode_evaluasi, "bkn");
    const defaultBulan: PeriodeSemua =
      tahun < tahunDari(hariIni) ? "B12" : (`B${hariIni.slice(5, 7)}` as PeriodeSemua);
    const defaultBkn: PeriodeSemua =
      rencana.periode_evaluasi === "bulanan"
        ? defaultBulan
        : triwulanDari(tahun < tahunDari(hariIni) ? `${tahun}-12-31` : hariIni);
    const periodeBkn: PeriodeSemua =
      p && daftarPeriode.includes(p as PeriodeSemua) ? (p as PeriodeSemua) : defaultBkn;
    const subtabAwal = sp.tab === "bukti-realisasi" ? "bukti-realisasi" : "rencana-aksi";
    const { mulai, akhir } = rentangPeriode(periodeBkn, rencana.tahun);
    const batasAkhir = periodeBerjalan(periodeBkn, rencana.tahun, hariIni) ? hariIni : akhir;
    const rhkIds = rencana.rhk.map((r) => r.id);

    const [resReal, resRa, resBd, { data: logs }, kredit, profil] = await Promise.all([
      rhkIds.length
        ? (async () => {
            const r1 = await supabase
              .from("realisasi")
              .select("rhk_id, indikator_kunci, teks, sumber_data, umpan_balik_atasan, umpan_balik_ditindaklanjuti")
              .in("rhk_id", rhkIds)
              .eq("periode", periodeBkn)
              .eq("tahun", rencana.tahun);
            if (r1.error?.code === "42703") {
              return supabase
                .from("realisasi")
                .select("rhk_id, teks")
                .in("rhk_id", rhkIds)
                .eq("periode", periodeBkn)
                .eq("tahun", rencana.tahun);
            }
            return r1;
          })()
        : Promise.resolve({ data: [] as Record<string, unknown>[] }),
      rhkIds.length
        ? supabase
            .from("rencana_aksi")
            .select("id, rhk_id, indikator_kunci, periode, tahun, urutan, deskripsi, target, is_trajectory, target_angka, target_satuan, eksternal_id, diinput_portal_at")
            .in("rhk_id", rhkIds)
            .eq("periode", periodeBkn)
            .eq("tahun", rencana.tahun)
            .order("urutan", { ascending: true })
            .order("created_at", { ascending: true })
        : Promise.resolve({ data: [] as Record<string, unknown>[] }),
      rhkIds.length
        ? supabase
            .from("bukti_dukung")
            .select("id, rhk_id, indikator_kunci, periode, tahun, nama, url, log_id, eksternal_id, diinput_portal_at")
            .in("rhk_id", rhkIds)
            .eq("periode", periodeBkn)
            .eq("tahun", rencana.tahun)
            .order("created_at", { ascending: true })
        : Promise.resolve({ data: [] as Record<string, unknown>[] }),
      supabase
        .from("logs")
        .select("id, rhk_id, nama_aktivitas, link_bukti")
        .eq("is_holiday", false)
        .not("rhk_id", "is", null)
        .gte("tanggal", mulai)
        .lte("tanggal", batasAkhir)
        .order("tanggal"),
      ambilKreditCached(),
      ambilProfilCached(),
    ]);

    const realisasiAwal: RealisasiBknTersimpan[] = ((resReal.data ?? []) as Record<string, unknown>[]).map((row) => ({
      rhkId: row.rhk_id as string,
      indikatorKunci: (row.indikator_kunci as string | null) ?? "",
      teks: (row.teks as string | null) ?? "",
      sumberData: (row.sumber_data as string | null) ?? "",
      umpanBalikAtasan: (row.umpan_balik_atasan as string | null) ?? "",
      umpanBalikDitindaklanjuti: Boolean(row.umpan_balik_ditindaklanjuti),
    }));

    const rencanaAksiAwal: RencanaAksiItem[] = ((resRa.data ?? []) as Record<string, unknown>[]).map((row) => ({
      id: row.id as string,
      rhkId: row.rhk_id as string,
      indikatorKunci: (row.indikator_kunci as string | null) ?? "",
      periode: row.periode as string,
      tahun: Number(row.tahun),
      urutan: Number(row.urutan ?? 1),
      deskripsi: row.deskripsi as string,
      target: (row.target as string | null) ?? "",
      isTrajectory:
        row.is_trajectory === null || row.is_trajectory === undefined ? null : Boolean(row.is_trajectory),
      targetAngka:
        row.target_angka === null || row.target_angka === undefined ? null : Number(row.target_angka),
      targetSatuan: (row.target_satuan as string | null) ?? null,
      eksternalId: (row.eksternal_id as string | null) ?? null,
      diinputPortalAt: (row.diinput_portal_at as string | null) ?? null,
    }));

    const buktiDukungAwal: BuktiDukungItem[] = ((resBd.data ?? []) as Record<string, unknown>[]).map((row) => ({
      id: row.id as string,
      rhkId: row.rhk_id as string,
      indikatorKunci: (row.indikator_kunci as string | null) ?? "",
      periode: row.periode as string,
      tahun: Number(row.tahun),
      nama: row.nama as string,
      url: row.url as string,
      logId: (row.log_id as string | null) ?? null,
      eksternalId: (row.eksternal_id as string | null) ?? null,
      diinputPortalAt: (row.diinput_portal_at as string | null) ?? null,
    }));

    const tautanCepatByRhk: Record<string, TautanCepatBkn[]> = {};
    const folderUtama = profil?.folder_drive_utama ?? null;
    for (const r of rencana.rhk) {
      const daftar: TautanCepatBkn[] = [];
      for (const l of logs ?? []) {
        if (l.rhk_id === r.id && typeof l.link_bukti === "string" && l.link_bukti.trim()) {
          daftar.push({
            nama: (l.nama_aktivitas as string) || "Bukti log",
            url: l.link_bukti.trim(),
            logId: l.id as string,
            sumber: "log",
          });
        }
      }
      if (r.link_bukti?.trim()) {
        daftar.push({ nama: `Folder ${r.code}`, url: r.link_bukti.trim(), logId: null, sumber: "rhk" });
      }
      if (folderUtama?.trim()) {
        daftar.push({ nama: "Folder Drive Utama", url: folderUtama.trim(), logId: null, sumber: "drive" });
      }
      tautanCepatByRhk[r.id] = daftar;
    }

    return (
      <>
        <div className="mb-3">
          <PemilihRencana daftarRencana={daftarRencanaTahun} aktifId={rencana.id} />
        </div>
        <RealisasiBkn
          key={`${rencana.id}-${periodeBkn}`}
          rencanaId={rencana.id}
          tahun={rencana.tahun}
          periode={periodeBkn}
          daftarPeriode={daftarPeriode}
          pendekatan={rencana.pendekatan ?? null}
          labelPeriodeSkp={rencana.label_periode ?? rencana.periode ?? null}
          isKinerjaHarian={kinerjaHarianAktif(rencana.dokumen)}
          subtabAwal={subtabAwal}
          rhk={rencana.rhk.map((r) => ({
            id: r.id,
            code: r.code,
            jenis: r.jenis,
            shortTitle: r.short_title,
            title: r.title,
            rhkPimpinan: r.rhk_pimpinan ?? null,
            indikator: r.indikator,
            indikatorTerstruktur: Array.isArray(r.indikator_terstruktur) ? r.indikator_terstruktur : [],
            targetDeskripsi: r.target_deskripsi ?? null,
            linkBukti: r.link_bukti,
          }))}
          rencanaAksiAwal={rencanaAksiAwal}
          buktiDukungAwal={buktiDukungAwal}
          realisasiAwal={realisasiAwal}
          tautanCepatByRhk={tautanCepatByRhk}
          kredit={kredit?.saldo ?? null}
        />
      </>
    );
  }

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
      <div className="mb-3">
        <PemilihRencana daftarRencana={daftarRencanaTahun} aktifId={rencana.id} />
      </div>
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
