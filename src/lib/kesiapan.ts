import { auditKualitasLog, statusEvaluasiTriwulan, type StatusEvaluasiTriwulan } from "@/lib/audit-log";
import { LABEL_PERIODE, rentangPeriode, triwulanDari, type Periode } from "@/lib/periode";
import { KOLOM_PROFIL, LABEL_PROFIL } from "@/lib/profil";
import { tahunDari } from "@/lib/tahun";

export interface RhkKesiapanMasukan {
  id: string;
  code: string;
  shortTitle: string;
  title?: string;
  jenis?: "Utama" | "Tambahan";
  linkBukti?: string | null;
}

export interface LogKesiapanMasukan {
  id: string;
  tanggal: string;
  rhk_id: string | null;
  nama_aktivitas: string;
  deskripsi?: string;
  dokumen_pendukung?: string[] | null;
  link_bukti?: string | null;
  is_holiday?: boolean;
  menunggu_rhk?: boolean;
  diinput_portal_at?: string | null;
}

export interface NonaktifRhkMasukan {
  rhk_id: string;
  periode: string;
  alasan: string;
}

export type AspekGapRhk = "log" | "narasi" | "bukti";

export interface StatusRhkKesiapan {
  id: string;
  code: string;
  shortTitle: string;
  jenis: "Utama" | "Tambahan";
  nonaktif: boolean;
  alasanNonaktif: string | null;
  jumlahLog: number;
  jumlahLogTanpaBukti: number;
  jumlahLogPortal: number;
  logOk: boolean;
  narasiOk: boolean;
  buktiOk: boolean;
  siap: boolean;
  gap: AspekGapRhk[];
}

export interface ChecklistEvaluasiItem {
  id: string;
  label: string;
  selesai: boolean;
  detail: string;
  tautan: string;
  labelAksi: string;
}

export interface RingkasanKesiapan {
  periode: Periode;
  tahun: number;
  labelPeriode: string;
  adalahAkhirTahun: boolean;
  statusWaktu: StatusEvaluasiTriwulan;
  totalRhk: number;
  rhkSiap: number;
  rhkNonaktif: number;
  persenSiap: number;
  totalLogKerja: number;
  totalLogPortal: number;
  gap: {
    rhkTanpaLog: number;
    rhkTanpaNarasi: number;
    rhkKurangBukti: number;
    logTanpaBukti: number;
    logMenungguRhk: number;
    logDuplikat: number;
    totalGap: number;
  };
  daftarRhk: StatusRhkKesiapan[];
  checklist: ChecklistEvaluasiItem[];
}

/** Menentukan periode acuan kesiapan untuk suatu tahun (TW berjalan pada tahun ini, Tahunan untuk tahun lalu). */
export function periodeKesiapanAcuan(tahun: number, hariIni: string): Periode {
  const tahunIni = tahunDari(hariIni);
  if (tahun === tahunIni) return triwulanDari(hariIni);
  if (tahun < tahunIni) return "Tahunan";
  return "TW1";
}

/** Menghitung kedekatan waktu evaluasi untuk TW1–TW4 maupun tutup tahun (Tahunan). */
export function statusWaktuKesiapan(periode: Periode, tahun: number, hariIni: string): StatusEvaluasiTriwulan {
  if (periode !== "Tahunan") {
    return statusEvaluasiTriwulan(periode, tahun, hariIni);
  }
  const msSekarang = Date.parse(`${hariIni}T00:00:00Z`);
  const msAkhir = Date.parse(`${tahun}-12-31T00:00:00Z`);
  if (!Number.isFinite(msSekarang) || !Number.isFinite(msAkhir)) {
    return { mendekatiEvaluasi: false, sisaHari: null, label: null };
  }
  const sisaHari = Math.round((msAkhir - msSekarang) / 86_400_000);
  if (sisaHari >= 0 && sisaHari <= 31) {
    return {
      mendekatiEvaluasi: true,
      sisaHari,
      label: sisaHari === 0 ? `Hari terakhir tahun ${tahun}` : `${sisaHari} hari menjelang tutup tahun ${tahun}`,
    };
  }
  if (sisaHari < 0 && sisaHari >= -14) {
    return {
      mendekatiEvaluasi: true,
      sisaHari,
      label: `Masa evaluasi akhir tahun ${tahun}`,
    };
  }
  return { mendekatiEvaluasi: false, sisaHari: null, label: null };
}

/** Menghitung kesiapan per RHK, total gap, dan checklist sebelum evaluasi akhir periode. */
export function hitungKesiapanPeriode(o: {
  periode: Periode;
  tahun: number;
  hariIni: string;
  rhk: RhkKesiapanMasukan[];
  logs: LogKesiapanMasukan[];
  tersimpan: Record<string, string>;
  nonaktif?: NonaktifRhkMasukan[];
  folderUtama?: string | null;
  jumlahMenungguRhk?: number;
}): RingkasanKesiapan {
  const { mulai, akhir } = rentangPeriode(o.periode, o.tahun);
  const batasAkhir = akhir < o.hariIni ? akhir : o.hariIni;

  const logsKerja = o.logs.filter(
    (l) => !l.is_holiday && l.tanggal >= mulai && l.tanggal <= batasAkhir,
  );
  const logsTerhubung = logsKerja.filter((l) => Boolean(l.rhk_id) && !l.menunggu_rhk);
  const logMenungguRhk =
    o.jumlahMenungguRhk !== undefined
      ? o.jumlahMenungguRhk
      : logsKerja.filter((l) => l.menunggu_rhk || !l.rhk_id).length;

  const rhkMap = new Map(
    o.rhk.map((r) => [r.id, { id: r.id, code: r.code, link_bukti: r.linkBukti ?? null }]),
  );
  const audit = auditKualitasLog(logsTerhubung, rhkMap, o.folderUtama ?? null, o.hariIni);

  const logsPerRhk = new Map<string, LogKesiapanMasukan[]>();
  for (const l of logsTerhubung) {
    if (!l.rhk_id) continue;
    const arr = logsPerRhk.get(l.rhk_id);
    if (arr) arr.push(l);
    else logsPerRhk.set(l.rhk_id, [l]);
  }

  const nonaktifMap = new Map<string, string>();
  if (o.periode !== "Tahunan") {
    for (const n of o.nonaktif ?? []) {
      if (n.periode === o.periode && !nonaktifMap.has(n.rhk_id)) {
        nonaktifMap.set(n.rhk_id, n.alasan);
      }
    }
  }

  let rhkSiap = 0;
  let rhkNonaktif = 0;
  let rhkTanpaLog = 0;
  let rhkTanpaNarasi = 0;
  let rhkKurangBukti = 0;

  const daftarRhk: StatusRhkKesiapan[] = o.rhk.map((r) => {
    const logsRhk = logsPerRhk.get(r.id) ?? [];
    const jumlahLog = logsRhk.length;
    const alasanNonaktif = nonaktifMap.get(r.id) ?? null;
    // Aturan kanonik: log kerja mengalahkan tanda nonaktif pada periode yang sama.
    const nonaktif = alasanNonaktif !== null && jumlahLog === 0;
    const jumlahLogTanpaBukti = logsRhk.filter((l) => audit.tanpaBuktiIds.has(l.id)).length;
    const jumlahLogPortal = logsRhk.filter((l) => Boolean(l.diinput_portal_at)).length;

    const logOk = nonaktif || jumlahLog > 0;
    const narasiOk = nonaktif || Boolean(o.tersimpan[r.id]?.trim());
    const buktiOk = nonaktif || (jumlahLog > 0 && jumlahLogTanpaBukti === 0);
    const siap = nonaktif || (logOk && narasiOk && buktiOk);

    const gap: AspekGapRhk[] = [];
    if (!logOk) gap.push("log");
    if (!narasiOk) gap.push("narasi");
    if (!buktiOk) gap.push("bukti");

    if (nonaktif) rhkNonaktif += 1;
    if (siap) rhkSiap += 1;
    if (!nonaktif && !logOk) rhkTanpaLog += 1;
    if (!nonaktif && !narasiOk) rhkTanpaNarasi += 1;
    if (!nonaktif && logOk && !buktiOk) rhkKurangBukti += 1;

    return {
      id: r.id,
      code: r.code,
      shortTitle: r.shortTitle,
      jenis: r.jenis ?? "Utama",
      nonaktif,
      alasanNonaktif,
      jumlahLog,
      jumlahLogTanpaBukti,
      jumlahLogPortal,
      logOk,
      narasiOk,
      buktiOk,
      siap,
      gap,
    };
  });

  const totalRhk = o.rhk.length;
  const persenSiap = totalRhk === 0 ? 100 : Math.round((rhkSiap / totalRhk) * 100);
  const logTanpaBukti = audit.tanpaBuktiIds.size;
  const logDuplikat = audit.duplikatIds.size;
  const totalGap = rhkTanpaLog + rhkTanpaNarasi + logTanpaBukti + logMenungguRhk + logDuplikat;
  const totalLogKerja = logsTerhubung.length;
  const totalLogPortal = logsTerhubung.filter((l) => Boolean(l.diinput_portal_at)).length;

  const twQuery = o.periode === "Tahunan" ? "tw=semua" : `tw=${o.periode}`;

  const checklist: ChecklistEvaluasiItem[] = [
    {
      id: "menunggu_rhk",
      label: "Semua log harian sudah terhubung ke RHK",
      selesai: logMenungguRhk === 0,
      detail:
        logMenungguRhk === 0
          ? "Tidak ada log yang menunggu pemetaan RHK."
          : `Masih ada ${logMenungguRhk} log menunggu RHK.`,
      tautan: o.periode === "Tahunan" ? `/log/petakan?tahun=${o.tahun}` : `/log?tw=${o.periode}&jenis=Menunggu`,
      labelAksi: "Hubungkan RHK",
    },
    {
      id: "log_rhk",
      label: "Seluruh RHK aktif memiliki log kegiatan",
      selesai: rhkTanpaLog === 0,
      detail:
        rhkTanpaLog === 0
          ? "Semua RHK aktif sudah memiliki catatan log."
          : `${rhkTanpaLog} RHK belum memiliki log (atau tandai tidak aktif di Pohon Kinerja bila tidak ada penugasan).`,
      tautan: "/catat",
      labelAksi: "Catat kegiatan",
    },
    {
      id: "bukti_dukung",
      label: "Seluruh log kerja dilengkapi bukti dukung",
      selesai: logTanpaBukti === 0,
      detail:
        logTanpaBukti === 0
          ? "Semua log kerja memiliki dokumen atau tautan bukti."
          : `${logTanpaBukti} log belum memiliki dokumen atau tautan bukti.`,
      tautan: `/log?${twQuery}&jenis=TanpaBukti`,
      labelAksi: "Lengkapi bukti",
    },
    {
      id: "duplikat_log",
      label: "Tidak ada log duplikat pada periode ini",
      selesai: logDuplikat === 0,
      detail:
        logDuplikat === 0
          ? "Tidak ditemukan indikasi log duplikat."
          : `Terdeteksi ${logDuplikat} log berpotensi duplikat.`,
      tautan: `/log?${twQuery}&jenis=Duplikat`,
      labelAksi: "Tinjau duplikat",
    },
    {
      id: "narasi_realisasi",
      label: "Narasi realisasi seluruh RHK sudah tersimpan",
      selesai: rhkTanpaNarasi === 0,
      detail:
        rhkTanpaNarasi === 0
          ? "Narasi realisasi seluruh RHK aktif sudah tersimpan."
          : `Masih ada ${rhkTanpaNarasi} RHK yang narasi realisasinya belum disimpan.`,
      tautan: `/realisasi?periode=${o.periode}&status=belum`,
      labelAksi: "Susun narasi",
    },
    {
      id: "salin_arsip",
      label: "Siap salin ke portal e-Kinerja dan unduh arsip",
      selesai: totalGap === 0 && totalRhk > 0,
      detail: `${totalLogPortal} dari ${totalLogKerja} log sudah ditandai masuk portal.`,
      tautan: `/log?${twQuery}`,
      labelAksi: "Buka Log & Salin",
    },
  ];

  return {
    periode: o.periode,
    tahun: o.tahun,
    labelPeriode: LABEL_PERIODE[o.periode],
    adalahAkhirTahun: o.periode === "Tahunan" || o.periode === "TW4",
    statusWaktu: statusWaktuKesiapan(o.periode, o.tahun, o.hariIni),
    totalRhk,
    rhkSiap,
    rhkNonaktif,
    persenSiap,
    totalLogKerja,
    totalLogPortal,
    gap: {
      rhkTanpaLog,
      rhkTanpaNarasi,
      rhkKurangBukti,
      logTanpaBukti,
      logMenungguRhk,
      logDuplikat,
      totalGap,
    },
    daftarRhk,
    checklist,
  };
}

export type AspekKelengkapan =
  | "profil"
  | "rencana_rhk"
  | "log_hari_kerja"
  | "bukti_dukung"
  | "narasi_realisasi"
  | "input_portal";

export interface ItemKelengkapanData {
  kode: AspekKelengkapan;
  label: string;
  skor: number;
  skorMaks: number;
  persen: number;
  lengkap: boolean;
  ringkasan: string;
  tautan: string;
  labelAksi: string;
}

export interface SkorKelengkapanData {
  skor: number;
  tingkat: "sangat_lengkap" | "cukup" | "perlu_lengkapi";
  labelTingkat: string;
  periode: Periode;
  tahun: number;
  labelPeriode: string;
  butir: ItemKelengkapanData[];
  belumLengkap: ItemKelengkapanData[];
}

/** Menghitung skor kelengkapan data kinerja (0 sampai 100) beserta rincian aspek yang belum lengkap. */
export function hitungSkorKelengkapanData(o: {
  profil: Partial<Record<(typeof KOLOM_PROFIL)[number], string | null>> | null;
  punyaRencana: boolean;
  kesiapan: RingkasanKesiapan;
  hariKerjaTerisi: number;
  totalHariKerja: number;
}): SkorKelengkapanData {
  const { profil, punyaRencana, kesiapan, hariKerjaTerisi, totalHariKerja } = o;
  const twQuery = kesiapan.periode === "Tahunan" ? "tw=semua" : `tw=${kesiapan.periode}`;

  // 1. Profil pegawai (maks 10)
  const kolomTerisi = KOLOM_PROFIL.filter((k) => Boolean(profil?.[k]?.trim()));
  const kolomKosong = KOLOM_PROFIL.filter((k) => !profil?.[k]?.trim()).map((k) => LABEL_PROFIL[k]);
  const skorProfil = Math.round((kolomTerisi.length / KOLOM_PROFIL.length) * 10);

  // 2. Rencana & RHK (maks 15)
  const skorRhk =
    !punyaRencana || kesiapan.totalRhk === 0
      ? 0
      : 8 + Math.round(((kesiapan.totalRhk - kesiapan.gap.rhkTanpaLog) / kesiapan.totalRhk) * 7);

  // 3. Log per hari kerja (maks 20)
  const hariAman = Math.max(0, totalHariKerja);
  const skorLogHariKerja =
    hariAman <= 0 ? 20 : Math.round((Math.min(Math.max(0, hariKerjaTerisi), hariAman) / hariAman) * 20);

  // 4. Bukti per log (maks 25)
  const semuaNonaktif = kesiapan.totalRhk > 0 && kesiapan.rhkNonaktif === kesiapan.totalRhk;
  const logDenganBukti = Math.max(0, kesiapan.totalLogKerja - kesiapan.gap.logTanpaBukti);
  const skorBukti =
    kesiapan.totalLogKerja === 0
      ? semuaNonaktif
        ? 25
        : 0
      : Math.round((logDenganBukti / kesiapan.totalLogKerja) * 25);

  // 5. Narasi per RHK (maks 20)
  const rhkBernarasi = Math.max(0, kesiapan.totalRhk - kesiapan.gap.rhkTanpaNarasi);
  const skorNarasi =
    kesiapan.totalRhk === 0 ? 0 : Math.round((rhkBernarasi / kesiapan.totalRhk) * 20);

  // 6. Status input portal (maks 10)
  const skorPortal =
    kesiapan.totalLogKerja === 0
      ? semuaNonaktif
        ? 10
        : 0
      : Math.round((kesiapan.totalLogPortal / kesiapan.totalLogKerja) * 10);

  const buatButir = (
    kode: AspekKelengkapan,
    label: string,
    skorButir: number,
    skorMaks: number,
    ringkasan: string,
    tautan: string,
    labelAksi: string,
  ): ItemKelengkapanData => ({
    kode,
    label,
    skor: skorButir,
    skorMaks,
    persen: skorMaks > 0 ? Math.round((skorButir / skorMaks) * 100) : 100,
    lengkap: skorButir >= skorMaks,
    ringkasan,
    tautan,
    labelAksi,
  });

  const butir: ItemKelengkapanData[] = [
    buatButir(
      "profil",
      "Profil pegawai",
      skorProfil,
      10,
      kolomKosong.length === 0
        ? `Semua ${KOLOM_PROFIL.length} data profil lengkap.`
        : `Belum terisi: ${kolomKosong.join(", ")}.`,
      "/pengaturan/akun",
      "Lengkapi profil",
    ),
    buatButir(
      "rencana_rhk",
      "Rencana & cakupan RHK",
      skorRhk,
      15,
      !punyaRencana || kesiapan.totalRhk === 0
        ? "Belum ada Rencana SKP atau daftar RHK aktif."
        : kesiapan.gap.rhkTanpaLog === 0
          ? `Semua ${kesiapan.totalRhk} RHK sudah punya catatan log.`
          : `${kesiapan.totalRhk - kesiapan.gap.rhkTanpaLog} dari ${kesiapan.totalRhk} RHK aktif terisi log.`,
      !punyaRencana || kesiapan.totalRhk === 0 ? "/rencana" : "/catat",
      !punyaRencana || kesiapan.totalRhk === 0 ? "Impor SKP" : "Catat RHK kosong",
    ),
    buatButir(
      "log_hari_kerja",
      "Disiplin log hari kerja",
      skorLogHariKerja,
      20,
      hariAman <= 0
        ? "Belum ada hari kerja berjalan yang perlu diisi."
        : `${Math.min(hariKerjaTerisi, hariAman)} dari ${hariAman} hari kerja bulan ini terisi log.`,
      "/catat",
      "Catat log harian",
    ),
    buatButir(
      "bukti_dukung",
      "Bukti dukung kegiatan",
      skorBukti,
      25,
      kesiapan.totalLogKerja === 0
        ? semuaNonaktif
          ? "Seluruh RHK ditandai nonaktif pada periode ini."
          : "Belum ada log kegiatan dengan bukti dukung."
        : kesiapan.gap.logTanpaBukti === 0
          ? `Semua ${kesiapan.totalLogKerja} log kerja sudah dilengkapi bukti.`
          : `${kesiapan.gap.logTanpaBukti} dari ${kesiapan.totalLogKerja} log belum memiliki bukti dukung.`,
      `/log?${twQuery}&jenis=TanpaBukti`,
      "Lengkapi bukti",
    ),
    buatButir(
      "narasi_realisasi",
      "Narasi realisasi RHK",
      skorNarasi,
      20,
      kesiapan.totalRhk === 0
        ? "Belum ada RHK untuk disusun realisasinya."
        : kesiapan.gap.rhkTanpaNarasi === 0
          ? `Semua ${kesiapan.totalRhk} RHK sudah memiliki narasi realisasi.`
          : `${kesiapan.gap.rhkTanpaNarasi} RHK belum memiliki narasi realisasi.`,
      `/realisasi?periode=${kesiapan.periode}&status=belum`,
      "Susun narasi",
    ),
    buatButir(
      "input_portal",
      "Status salin ke portal",
      skorPortal,
      10,
      kesiapan.totalLogKerja === 0
        ? semuaNonaktif
          ? "Tidak ada log yang perlu disalin ke portal."
          : "Belum ada log yang disalin ke portal."
        : kesiapan.totalLogPortal >= kesiapan.totalLogKerja
          ? `Semua ${kesiapan.totalLogKerja} log sudah masuk portal.`
          : `${kesiapan.totalLogPortal} dari ${kesiapan.totalLogKerja} log sudah ditandai masuk portal.`,
      `/log?${twQuery}`,
      "Salin ke portal",
    ),
  ];

  const skor = butir.reduce((acc, b) => acc + b.skor, 0);
  const tingkat: SkorKelengkapanData["tingkat"] =
    skor >= 85 ? "sangat_lengkap" : skor >= 60 ? "cukup" : "perlu_lengkapi";
  const labelTingkat =
    tingkat === "sangat_lengkap"
      ? "Lengkap"
      : tingkat === "cukup"
        ? "Cukup baik"
        : "Perlu dilengkapi";
  const belumLengkap = butir
    .filter((b) => !b.lengkap)
    .sort((a, b) => b.skorMaks - b.skor - (a.skorMaks - a.skor));

  return {
    skor,
    tingkat,
    labelTingkat,
    periode: kesiapan.periode,
    tahun: kesiapan.tahun,
    labelPeriode: kesiapan.labelPeriode,
    butir,
    belumLengkap,
  };
}

export type UrgensiTertunda = "kritis" | "tinggi" | "sedang";

export type KategoriTertunda =
  | "tenggat"
  | "narasi"
  | "bukti"
  | "menunggu_rhk"
  | "log_rhk"
  | "hari_kosong"
  | "portal";

export interface ItemPentingTertunda {
  id: string;
  kategori: KategoriTertunda;
  urgensi: UrgensiTertunda;
  skorUrgensi: number;
  judul: string;
  dampak: string;
  tautan: string;
  labelAksi: string;
}

/** Menurunkan daftar pekerjaan penting yang tertunda dari gap kesiapan, diurutkan menurut urgensi. */
export function susunPentingTertunda(o: {
  kesiapan: RingkasanKesiapan;
  hariKerjaKosongMingguIni?: number;
  tanggalKosongTerakhir?: string | null;
}): ItemPentingTertunda[] {
  const { kesiapan, hariKerjaKosongMingguIni = 0, tanggalKosongTerakhir = null } = o;
  const { periode, tahun, gap, statusWaktu, daftarRhk } = kesiapan;
  const mendekati = statusWaktu.mendekatiEvaluasi;
  const twQuery = periode === "Tahunan" ? "tw=semua" : `tw=${periode}`;
  const items: ItemPentingTertunda[] = [];

  if (mendekati && gap.totalGap > 0) {
    items.push({
      id: "tenggat-evaluasi",
      kategori: "tenggat",
      urgensi: "kritis",
      skorUrgensi: 100,
      judul: statusWaktu.label
        ? `${statusWaktu.label}: masih ada ${gap.totalGap} pekerjaan belum tuntas`
        : `Tenggat evaluasi ${periode} dekat: ${gap.totalGap} gap tersisa`,
      dampak: "Jika terus tertunda mendekati tutup periode, penilaian dan pengisian portal terancam terburu-buru.",
      tautan: `/realisasi?periode=${periode}&mode=kesiapan`,
      labelAksi: "Buka Mode Kesiapan",
    });
  }

  if (gap.rhkTanpaNarasi > 0) {
    const kodeNarasi = daftarRhk
      .filter((r) => !r.nonaktif && !r.narasiOk)
      .slice(0, 3)
      .map((r) => r.code);
    const rujukanKode = kodeNarasi.length > 0 ? ` (${kodeNarasi.join(", ")})` : "";
    items.push({
      id: "narasi-tertunda",
      kategori: "narasi",
      urgensi: mendekati ? "kritis" : "tinggi",
      skorUrgensi: mendekati ? 90 : 75,
      judul: `${gap.rhkTanpaNarasi} RHK belum memiliki narasi realisasi ${periode}${rujukanKode}`,
      dampak: "Tanpa narasi tersimpan, capaian kerja pada RHK terkait tidak tercatat di laporan e-SKP.",
      tautan: `/realisasi?periode=${periode}&status=belum`,
      labelAksi: "Susun narasi",
    });
  }

  if (gap.logTanpaBukti > 0) {
    items.push({
      id: "bukti-tertunda",
      kategori: "bukti",
      urgensi: mendekati ? "kritis" : "tinggi",
      skorUrgensi: mendekati ? 85 : 70,
      judul: `${gap.logTanpaBukti} log kegiatan belum dilengkapi bukti dukung`,
      dampak: "Kegiatan yang tidak disertai dokumen atau tautan bukti berisiko tidak terbaca atau diragukan saat verifikasi.",
      tautan: `/log?${twQuery}&jenis=TanpaBukti`,
      labelAksi: "Lengkapi bukti",
    });
  }

  if (gap.rhkTanpaLog > 0) {
    const kodeKosong = daftarRhk
      .filter((r) => !r.nonaktif && !r.logOk)
      .slice(0, 3)
      .map((r) => r.code);
    const rujukanKode = kodeKosong.length > 0 ? ` (${kodeKosong.join(", ")})` : "";
    items.push({
      id: "log-rhk-tertunda",
      kategori: "log_rhk",
      urgensi: mendekati ? "tinggi" : "sedang",
      skorUrgensi: mendekati ? 78 : 55,
      judul: `${gap.rhkTanpaLog} RHK aktif belum memiliki log kegiatan di ${periode}${rujukanKode}`,
      dampak: "RHK utama atau tambahan tanpa rekam jejak log sulit dipertanggungjawabkan pada akhir periode.",
      tautan: "/catat",
      labelAksi: "Catat kegiatan",
    });
  }

  const belumPortal = Math.max(0, kesiapan.totalLogKerja - kesiapan.totalLogPortal);
  if (belumPortal > 0) {
    items.push({
      id: "portal-tertunda",
      kategori: "portal",
      urgensi: mendekati ? "tinggi" : "sedang",
      skorUrgensi: mendekati ? 72 : 40,
      judul: `${belumPortal} log belum ditandai masuk portal ${periode}`,
      dampak: "Menumpuk pemindahan ke e-Kinerja di akhir bulan membuat proses salin rawan terlewat.",
      tautan: `/log?${twQuery}`,
      labelAksi: "Salin ke portal",
    });
  }

  if (gap.logMenungguRhk > 0) {
    items.push({
      id: "menunggu-rhk-tertunda",
      kategori: "menunggu_rhk",
      urgensi: "tinggi",
      skorUrgensi: 65,
      judul: `${gap.logMenungguRhk} log masih berstatus Menunggu RHK`,
      dampak: "Log belum masuk hitungan realisasi periode sebelum dipetakan ke RHK yang sesuai.",
      tautan: `/log/petakan?tahun=${tahun}`,
      labelAksi: "Petakan RHK",
    });
  }

  if (hariKerjaKosongMingguIni > 0) {
    items.push({
      id: "hari-kosong-minggu-ini",
      kategori: "hari_kosong",
      urgensi: "sedang",
      skorUrgensi: 50,
      judul: `${hariKerjaKosongMingguIni} hari kerja minggu ini belum tercatat lognya`,
      dampak: "Kebiasaan menunda catatan harian membuat detail kegiatan dan dokumen lebih cepat terlupa.",
      tautan: tanggalKosongTerakhir ? `/catat?tanggal=${tanggalKosongTerakhir}` : "/catat",
      labelAksi: "Catat sekarang",
    });
  }

  return items.sort((a, b) => b.skorUrgensi - a.skorUrgensi);
}
