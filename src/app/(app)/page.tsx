import Link from "next/link";
import { ambilRencanaAktifCached } from "@/lib/data";
import { ambilProfilCached, serverSupabase } from "@/lib/sesi-server";
import { konteksTahun } from "@/lib/tahun-server";
import { RencanaBelumAda } from "@/components/rencana-belum-ada";
import { KartuTransisi } from "@/components/kartu-transisi";
import { ambilKartuTransisi } from "@/lib/transisi-server";
import { ambilDaftarMulai } from "@/lib/onboarding-server";
import { BannerHariKosong } from "@/components/banner-hari-kosong";
import { DaftarMulai } from "@/components/daftar-mulai";
import { KalenderKinerjaRingkas } from "@/components/kalender-kinerja-ringkas";
import { KartuSkorKelengkapan } from "@/components/kartu-skor-kelengkapan";
import { PanelPentingTertunda } from "@/components/panel-penting-tertunda";
import { Istilah } from "@/components/onboarding";
import { ARTI_ISTILAH } from "@/lib/onboarding";
import {
  hitungKesiapanPeriode,
  hitungSkorKelengkapanData,
  periodeKesiapanAcuan,
  susunPentingTertunda,
} from "@/lib/kesiapan";
import { isTerjadwal, mundurHari, rentangPeriode, type Periode } from "@/lib/periode";
import { HARI_DIPERIKSA, susunPengingat } from "@/lib/pengingat";
import { ambilHariLiburRentang } from "@/lib/libur-server";
import { ambilLogBerandaSetahun } from "@/lib/log-unduh";
import {
  daftarHariKerjaKosongRentang,
  mulaiPeriodeRencana,
  rentangBulan,
  rentangMingguIni,
  ringkasBulan,
  ringkasHariKerjaMingguIni,
  selBulan,
  statusHari,
} from "@/lib/kalender";
import { tahunDari } from "@/lib/tahun";
import { PageHeader, Callout, Tag, SectionTitle } from "@/components/notion/ui";
import {
  Briefcase,
  Award,
  Hash,
  UserCheck,
  CalendarRange,
  Target,
  ArrowRight,
  Clock,
  Sparkles,
  CheckCircle2,
} from "lucide-react";

const TRIWULAN: Exclude<Periode, "Tahunan">[] = ["TW1", "TW2", "TW3", "TW4"];

const LABEL_TW: Record<Exclude<Periode, "Tahunan">, { nama: string; rentang: string }> = {
  TW1: { nama: "Triwulan I", rentang: "Jan – Mar" },
  TW2: { nama: "Triwulan II", rentang: "Apr – Jun" },
  TW3: { nama: "Triwulan III", rentang: "Jul – Sep" },
  TW4: { nama: "Triwulan IV", rentang: "Okt – Des" },
};

export const metadata = { title: "Beranda · Jejak Kinerja" };

export default async function Beranda() {
  const [supabase, { tahun: tahunDibuka, denganRencana, hariIni, rencanaId }] = await Promise.all([
    serverSupabase(),
    konteksTahun(),
  ]);

  const [rencana, profile, transisi] = await Promise.all([
    ambilRencanaAktifCached(tahunDibuka, rencanaId),
    ambilProfilCached(),
    ambilKartuTransisi(supabase, hariIni, denganRencana, rencanaId ? { rencanaId } : undefined),
  ]);

  if (!rencana) {
    const [mulaiBaru, { count: menunggu }] = await Promise.all([
      denganRencana.length ? Promise.resolve(null) : ambilDaftarMulai(supabase, false, profile?.onboarding),
      supabase
        .from("logs")
        .select("id", { count: "exact", head: true })
        .eq("menunggu_rhk", true)
        .gte("tanggal", `${tahunDibuka}-01-01`)
        .lte("tanggal", `${tahunDibuka}-12-31`),
    ]);
    return (
      <>
        <RencanaBelumAda
          icon="📋"
          judul={denganRencana.length ? `SKP ${tahunDibuka}` : "Selamat datang di Jejak Kinerja"}
          tahun={tahunDibuka}
          tahunLain={denganRencana}
          menunggu={menunggu ?? 0}
        />
        {mulaiBaru && (
          <div className="mx-auto max-w-2xl pb-4">
            <DaftarMulai langkah={mulaiBaru} />
          </div>
        )}
        {transisi && (
          <div className="mx-auto max-w-2xl pb-8">
            <KartuTransisi kartu={transisi} />
          </div>
        )}
      </>
    );
  }

  const tahun = rencana.tahun;
  const tahunIni = tahunDari(hariIni);
  const bulanKalenderNum = tahun === tahunIni ? Number(hariIni.slice(5, 7)) : tahun < tahunIni ? 12 : 1;
  const bulanKalender = rentangBulan(tahun, bulanKalenderNum);
  const mingguIni = tahun === tahunIni ? rentangMingguIni(hariIni) : null;
  const awalPeriksa = mundurHari(hariIni, HARI_DIPERIKSA);
  const awalLintasTahun = mingguIni && mingguIni.mulai < awalPeriksa ? mingguIni.mulai : awalPeriksa;
  const perluLogLintasTahun = tahun === tahunIni && awalLintasTahun < `${tahun}-01-01`;
  const awalLibur = [awalPeriksa, mingguIni?.mulai ?? bulanKalender.mulai, bulanKalender.mulai].sort()[0];
  const akhirLibur = [hariIni, mingguIni?.akhir ?? bulanKalender.akhir, bulanKalender.akhir].sort().at(-1)!;

  const rhkIds = rencana.rhk.map((r) => r.id);
  const [daftarMulai, logs, libur, { data: realisasiAda }, { data: nonaktifData }, logLintasTahun] = await Promise.all([
    ambilDaftarMulai(supabase, true, profile?.onboarding),
    ambilLogBerandaSetahun(supabase, tahun),
    ambilHariLiburRentang(supabase, awalLibur, akhirLibur),
    rhkIds.length > 0
      ? supabase
          .from("realisasi")
          .select("rhk_id, periode, teks")
          .eq("tahun", tahun)
          .in("rhk_id", rhkIds)
          .neq("teks", "")
      : Promise.resolve({ data: [] }),
    rhkIds.length > 0
      ? supabase.from("rhk_nonaktif").select("rhk_id, periode, alasan").in("rhk_id", rhkIds)
      : Promise.resolve({ data: [] }),
    perluLogLintasTahun
      ? supabase.from("logs").select("tanggal, is_holiday").gte("tanggal", awalLintasTahun).lte("tanggal", hariIni)
      : Promise.resolve({ data: null }),
  ]);

  const jumlahMenunggu = logs.filter((l) => l.menunggu_rhk).length;
  const realizedLogs = logs.filter((l) => !isTerjadwal(l, hariIni) && !l.is_holiday);
  const scheduledLogs = logs.filter((l) => isTerjadwal(l, hariIni) && !l.is_holiday);

  // Hitung jumlah log per triwulan
  const countPerTw: Record<string, number> = { TW1: 0, TW2: 0, TW3: 0, TW4: 0 };
  for (const log of realizedLogs) {
    if (!log.tanggal) continue;
    for (const tw of TRIWULAN) {
      const { mulai, akhir } = rentangPeriode(tw, tahun);
      if (log.tanggal >= mulai && log.tanggal <= akhir) {
        countPerTw[tw] = (countPerTw[tw] || 0) + 1;
        break;
      }
    }
  }

  // Hitung statistik per RHK
  const statsPerRhk = new Map<
    string,
    { totalLogs: number; totalOutput: number; scheduledLogs: number }
  >();
  for (const r of rencana.rhk) {
    const rhkRealized = realizedLogs.filter((l) => l.rhk_id === r.id);
    const rhkScheduled = scheduledLogs.filter((l) => l.rhk_id === r.id);
    const totalOutput = rhkRealized.reduce((acc, cur) => acc + (cur.kuantitas ?? 1), 0);
    statsPerRhk.set(r.id, {
      totalLogs: rhkRealized.length,
      totalOutput,
      scheduledLogs: rhkScheduled.length,
    });
  }

  // Pengingat (setara HEARTBEAT.md): hari kerja tanpa log dan tenggat realisasi triwulan.
  const mulaiPeriode = mulaiPeriodeRencana(rencana.periode, tahun);
  const logTerakhir =
    tahun === tahunIni
      ? perluLogLintasTahun
        ? (logLintasTahun.data ?? []).filter((l) => l.tanggal >= awalPeriksa && l.tanggal <= hariIni)
        : logs.filter((l) => l.tanggal >= awalPeriksa && l.tanggal <= hariIni)
      : [];
  const realisasiPeriodeSet = new Set(
    (realisasiAda ?? [])
      .filter((r) => String(r.teks ?? "").trim().length > 0)
      .map((r) => r.periode as string),
  );
  const pengingat =
    tahun === tahunIni
      ? susunPengingat({
          hariIni,
          mulaiPeriode,
          tahun,
          logs: logTerakhir,
          libur,
          realisasiAda: realisasiPeriodeSet,
          jumlahRhk: rencana.rhk.length,
        })
      : [];

  const ringkasanMinggu =
    tahun === tahunIni && mingguIni
      ? ringkasHariKerjaMingguIni({
          hariIni,
          mulaiPeriode,
          logs: perluLogLintasTahun ? (logLintasTahun.data ?? []) : logs,
          libur,
        })
      : null;

  const logBulanKalender = logs.filter(
    (l) => l.tanggal >= bulanKalender.mulai && l.tanggal <= bulanKalender.akhir,
  );
  const kosongBulanIni =
    tahun === tahunIni
      ? daftarHariKerjaKosongRentang({
          mulai: bulanKalender.mulai,
          akhir: hariIni,
          hariIni,
          mulaiPeriode,
          logs: logBulanKalender,
          libur,
        }).length
      : 0;

  const sembunyikanPengingatLog = Boolean(
    ringkasanMinggu && ringkasanMinggu.kosong.length > 0 && kosongBulanIni <= ringkasanMinggu.kosong.length,
  );
  const pengingatTampil = sembunyikanPengingatLog
    ? pengingat.filter((p) => p.jenis !== "log")
    : pengingat;

  const statusKalenderBulan = selBulan(tahun, bulanKalenderNum)
    .filter((t): t is string => Boolean(t))
    .map((t) =>
      statusHari(t, {
        hariIni,
        mulaiPeriode,
        logs: logBulanKalender.filter((l) => l.tanggal === t),
        libur: libur.find((lb) => lb.tanggal === t) ?? null,
      }),
    );
  const ringkasKalender = ringkasBulan(statusKalenderBulan);
  const hariKerjaTerisi = ringkasKalender.terisi;
  const totalHariKerja = ringkasKalender.terisi + ringkasKalender.belum_diisi;

  const periodeAcuan = periodeKesiapanAcuan(tahun, hariIni);
  const tersimpanAcuan = Object.fromEntries(
    (realisasiAda ?? [])
      .filter((r) => r.periode === periodeAcuan)
      .map((r) => [r.rhk_id as string, (r.teks as string) ?? ""]),
  );
  const kesiapan = hitungKesiapanPeriode({
    periode: periodeAcuan,
    tahun,
    hariIni,
    rhk: rencana.rhk.map((r) => ({
      id: r.id,
      code: r.code,
      shortTitle: r.short_title,
      title: r.title,
      jenis: r.jenis,
      linkBukti: r.link_bukti,
    })),
    logs: logs.map((l) => ({
      id: l.id as string,
      tanggal: l.tanggal as string,
      rhk_id: (l.rhk_id as string | null) ?? null,
      nama_aktivitas: (l.nama_aktivitas as string) ?? "",
      dokumen_pendukung: (l.dokumen_pendukung as string[] | null) ?? [],
      link_bukti: (l.link_bukti as string | null) ?? null,
      is_holiday: Boolean(l.is_holiday),
      menunggu_rhk: Boolean(l.menunggu_rhk),
      diinput_portal_at: (l.diinput_portal_at as string | null) ?? null,
    })),
    tersimpan: tersimpanAcuan,
    nonaktif: nonaktifData ?? [],
    folderUtama: profile?.folder_drive_utama ?? null,
  });

  const skorKelengkapan = hitungSkorKelengkapanData({
    profil: profile ?? null,
    punyaRencana: true,
    kesiapan,
    hariKerjaTerisi,
    totalHariKerja,
  });

  const pentingTertunda = susunPentingTertunda({
    kesiapan,
    hariKerjaKosongMingguIni: ringkasanMinggu?.kosong.length ?? 0,
    tanggalKosongTerakhir: ringkasanMinggu?.kosong.at(-1) ?? null,
  });

  const rhkUtama = rencana.rhk.filter((r) => r.jenis === "Utama");
  const rhkTambahan = rencana.rhk.filter((r) => r.jenis === "Tambahan");
  const filledRhkCount = Array.from(statsPerRhk.values()).filter((s) => s.totalLogs > 0).length;

  const portalLabel = rencana.portal === "bkn" ? "e-Kinerja BKN" : "OSDM";
  const displayName = profile?.nama || "Pegawai ASN";
  const displayUnit =
    profile?.unit_kerja && profile?.instansi
      ? `${profile.unit_kerja} — ${profile.instansi}`
      : profile?.unit_kerja || profile?.instansi || "Instansi Pemerintah";

  return (
    <div className="space-y-6">
      <PageHeader
        icon="📋"
        title={displayName}
        description={displayUnit}
        actions={
          <Tag
            color={rencana.portal === "bkn" ? "blue" : "gray"}
            title={`Portal SKP ${rencana.tahun}: ${portalLabel}`}
            aria-label={`Badge portal SKP ${rencana.tahun}: ${portalLabel}`}
          >
            {portalLabel}
          </Tag>
        }
      />

      {daftarMulai && <DaftarMulai langkah={daftarMulai} />}

      {transisi && <KartuTransisi kartu={transisi} />}

      {jumlahMenunggu > 0 && transisi?.masa.baru !== tahun && (
        <Callout icon="🗂️" tone="blue">
          <p className="font-medium">{jumlahMenunggu} log {tahun} menunggu RHK</p>
          <p className="mt-0.5 text-slate-600">
            Log ini dicatat sebelum Rencana SKP {tahun} dimasukkan. Pilih RHK-nya supaya ikut terhitung di realisasi.
          </p>
          <Link href={`/log/petakan?tahun=${tahun}`} className="mt-1 inline-block text-[12px] font-medium text-blue-700 hover:underline">
            Pilih RHK →
          </Link>
        </Callout>
      )}

      {ringkasanMinggu && (
        <BannerHariKosong
          ringkasan={ringkasanMinggu}
          kosongBulanIni={kosongBulanIni}
          tampilkanTautanKalender
        />
      )}

      {pentingTertunda.length === 0 && pengingatTampil.length > 0 && (
        <Callout icon="⏰" tone="yellow">
          <p className="font-medium">Pengingat</p>
          <ul className="mt-1 space-y-1.5">
            {pengingatTampil.map((p) => (
              <li key={p.pesan} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>{p.pesan}</span>
                <Link href={p.tautan} className="text-[12px] font-medium text-blue-700 hover:underline">
                  {p.label} →
                </Link>
              </li>
            ))}
          </ul>
        </Callout>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <KartuSkorKelengkapan data={skorKelengkapan} />
        <PanelPentingTertunda items={pentingTertunda} labelPeriode={kesiapan.labelPeriode} />
      </div>

      {/* Property metadata bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 rounded-lg border border-slate-200 bg-white p-4 text-[13px]">
        <div className="flex items-start gap-2.5">
          <Briefcase className="size-4 text-slate-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <span className="text-slate-500 block text-[11px] uppercase tracking-wider">Jabatan</span>
            <span className="font-medium text-slate-700 truncate block">
              {profile?.jabatan || "Pegawai ASN / Fungsional"}
            </span>
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <Award className="size-4 text-slate-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <span className="text-slate-500 block text-[11px] uppercase tracking-wider">Pangkat / Golongan</span>
            <span className="font-medium text-slate-700 truncate block">
              {rencana.pangkat_gol || "-"}
            </span>
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <Hash className="size-4 text-slate-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <span className="text-slate-500 block text-[11px] uppercase tracking-wider">NIP</span>
            <span className="font-mono text-slate-700 truncate block">
              {profile?.nip || "-"}
            </span>
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <CalendarRange className="size-4 text-slate-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <span className="text-slate-500 block text-[11px] uppercase tracking-wider">Periode SKP</span>
            <span className="font-medium text-slate-700 block">
              {rencana.periode
                ? rencana.periode.includes(String(tahun))
                  ? rencana.periode
                  : `Tahun ${tahun} (${rencana.periode})`
                : `Tahun ${tahun}`}
            </span>
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <Target className="size-4 text-slate-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <span className="text-slate-500 block text-[11px] uppercase tracking-wider">
              Cakupan <Istilah arti={ARTI_ISTILAH.RHK}>RHK</Istilah>
            </span>
            <span className="font-medium text-slate-700 flex flex-wrap items-center gap-2">
              <Tag color={filledRhkCount === rencana.rhk.length ? "green" : "yellow"}>
                {filledRhkCount} / {rencana.rhk.length} RHK terisi
              </Tag>
              <Link
                href={`/log/petakan?tahun=${tahun}`}
                className="text-[12px] font-medium text-blue-700 hover:underline"
              >
                Pilih RHK →
              </Link>
            </span>
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <UserCheck className="size-4 text-slate-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <span className="text-slate-500 block text-[11px] uppercase tracking-wider">Status Dokumen</span>
            <span className="text-slate-700 inline-flex items-center gap-1 font-medium">
              <CheckCircle2 className="size-3.5 text-green-600" />
              <span>SKP Aktif (Versi {rencana.versi})</span>
            </span>
          </div>
        </div>
      </div>

      {/* Ringkasan Angka Triwulan */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <div className="rounded-lg border border-slate-200 bg-white p-3.5">
          <div className="text-[12px] text-slate-500 font-medium">Total log kegiatan</div>
          <div className="mt-1.5 text-[26px] font-bold leading-none text-slate-800 tabular-nums">
            {realizedLogs.length}
          </div>
          {scheduledLogs.length > 0 && (
            <div className="mt-2 flex items-center gap-1 text-[11px] text-blue-600">
              <Clock className="size-3 shrink-0" />
              <span>+{scheduledLogs.length} terjadwal</span>
            </div>
          )}
        </div>

        {TRIWULAN.map((tw) => (
          <Link
            key={tw}
            href={`/log?tw=${tw}`}
            className="group rounded-lg border border-slate-200 bg-white p-3.5 hover:border-slate-300 hover:bg-slate-50/50 transition-colors"
          >
            <div className="flex items-center justify-between text-[12px] text-slate-500">
              <span>{LABEL_TW[tw].nama}</span>
              <span className="text-[11px] text-slate-500">{LABEL_TW[tw].rentang}</span>
            </div>
            <div className="mt-1.5 text-[22px] font-bold leading-none text-slate-800 tabular-nums group-hover:text-blue-600 transition-colors">
              {countPerTw[tw]}
            </div>
            <div className="mt-2 text-[11px] text-slate-500">log kegiatan</div>
          </Link>
        ))}
      </div>

      {/* Kalender Kinerja Berwarna */}
      <KalenderKinerjaRingkas
        tahun={tahun}
        bulan={bulanKalenderNum}
        hariIni={hariIni}
        mulaiPeriode={mulaiPeriode}
        logs={logBulanKalender}
        libur={libur}
      />

      {/* Action banner */}
      <div className="rounded-lg border border-blue-100 bg-blue-50/60 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Sparkles className="size-5 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-[14px] text-blue-950">Ceritakan kegiatan hari ini</p>
            <p className="text-[13px] text-blue-800/80">
              Ketik kegiatan harian Anda seperti bercerita biasa, AI akan menyusun log e-SKP dan
              mengelompokkannya ke RHK yang tepat.
            </p>
          </div>
        </div>
        <Link
          href="/catat"
          className="shrink-0 inline-flex items-center gap-1 rounded-md bg-blue-600 px-3 py-1.5 text-[13px] font-medium text-white hover:bg-blue-700 transition-colors"
        >
          <span>Mulai Catat</span>
          <ArrowRight className="size-3.5" />
        </Link>
      </div>

      {/* RHK Lists */}
      <div className="space-y-6">
        <div>
          <SectionTitle meta={`${rhkUtama.length} RHK`}>
            Rencana Hasil Kerja Utama
          </SectionTitle>
          <div className="space-y-2 mt-2">
            {rhkUtama.map((r) => {
              const stat = statsPerRhk.get(r.id) || { totalLogs: 0, totalOutput: 0, scheduledLogs: 0 };
              return (
                <div
                  key={r.id}
                  className="rounded-lg border border-slate-200 bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-slate-300 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Tag color="default">{r.code}</Tag>
                      <span className="font-medium text-[14px] text-slate-800">
                        {r.short_title || r.title}
                      </span>
                    </div>
                    <p className="mt-1 text-[12px] text-slate-500 line-clamp-2">{r.title}</p>
                  </div>

                  <div className="flex items-center gap-4 shrink-0 text-[13px]">
                    <div className="text-right">
                      <span className="font-semibold text-slate-800 tabular-nums">
                        {stat.totalOutput}{" "}
                        <span className="text-[12px] font-normal text-slate-500">
                          {r.default_satuan || "Kegiatan"}
                        </span>
                      </span>
                      <span className="block text-[11px] text-slate-500 tabular-nums">
                        {stat.totalLogs} log{stat.scheduledLogs > 0 ? ` (+${stat.scheduledLogs})` : ""}
                      </span>
                    </div>

                    <Link
                      href={`/log?rhk=${r.id}`}
                      className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[12px] text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                    >
                      Buka Log
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {rhkTambahan.length > 0 && (
          <div>
            <SectionTitle meta={`${rhkTambahan.length} RHK`}>
              Rencana Hasil Kerja Tambahan
            </SectionTitle>
            <div className="space-y-2 mt-2">
              {rhkTambahan.map((r) => {
                const stat = statsPerRhk.get(r.id) || { totalLogs: 0, totalOutput: 0, scheduledLogs: 0 };
                return (
                  <div
                    key={r.id}
                    className="rounded-lg border border-slate-200 bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-slate-300 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Tag color="orange">{r.code}</Tag>
                        <span className="font-medium text-[14px] text-slate-800">
                          {r.short_title || r.title}
                        </span>
                      </div>
                      <p className="mt-1 text-[12px] text-slate-500 line-clamp-2">{r.title}</p>
                    </div>

                    <div className="flex items-center gap-4 shrink-0 text-[13px]">
                      <div className="text-right">
                        <span className="font-semibold text-slate-800 tabular-nums">
                          {stat.totalOutput}{" "}
                          <span className="text-[12px] font-normal text-slate-500">
                            {r.default_satuan || "Kegiatan"}
                          </span>
                        </span>
                        <span className="block text-[11px] text-slate-500 tabular-nums">
                          {stat.totalLogs} log{stat.scheduledLogs > 0 ? ` (+${stat.scheduledLogs})` : ""}
                        </span>
                      </div>

                      <Link
                        href={`/log?rhk=${r.id}`}
                        className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[12px] text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                      >
                        Buka Log
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
