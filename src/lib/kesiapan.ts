import { auditKualitasLog, statusEvaluasiTriwulan, type StatusEvaluasiTriwulan } from "@/lib/audit-log";
import { LABEL_PERIODE, rentangPeriode, triwulanDari, type Periode } from "@/lib/periode";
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
    const alasanNonaktif = nonaktifMap.get(r.id) ?? null;
    const nonaktif = alasanNonaktif !== null;
    const jumlahLog = logsRhk.length;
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
