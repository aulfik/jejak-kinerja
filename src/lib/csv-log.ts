import { teksBukti } from "@/lib/bukti";
import {
  susunLampiranBkn,
  type ArsipBuktiDukung,
  type ArsipRealisasi,
  type ArsipRencanaAksi,
  type DataArsipTahunan,
} from "@/lib/arsip";
import { triwulanDari, type PeriodeSemua } from "@/lib/periode";

export interface BarisLogCsv {
  tanggal: string;
  rhk_id?: string | null;
  indikator_teks?: string | null;
  nama_aktivitas: string;
  deskripsi: string | null;
  kuantitas: number | null;
  satuan: string | null;
  link_bukti?: string | null;
  dokumen_pendukung?: string[] | null;
  is_holiday?: boolean;
  rhk?: {
    code: string;
    short_title?: string | null;
    title?: string | null;
    link_bukti?: string | null;
  } | null;
}

export interface OpsiLampiranBknCsv {
  periodeEvaluasi?: string | null;
  rencanaAksi?: ArsipRencanaAksi[];
  buktiDukung?: ArsipBuktiDukung[];
  realisasi?: ArsipRealisasi[];
}

export interface OpsiSusunCsvLog {
  lampiranBkn?: OpsiLampiranBknCsv;
}

/** Lindungi sel CSV dari formula injection (=, +, -, @, tab, CR termasuk yang didahului spasi) dan kutip ganda. */
export function amankanSelCsv(val: unknown): string {
  if (val === null || val === undefined) return '""';
  let str = String(val);
  if (/^[\s\u00A0]*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function periodeLogUntukLampiran(tanggal: string, periodeEvaluasi?: string | null): PeriodeSemua | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return null;
  if (periodeEvaluasi === "bulanan") {
    return `B${tanggal.slice(5, 7)}` as PeriodeSemua;
  }
  try {
    return triwulanDari(tanggal);
  } catch {
    return null;
  }
}

/** Susun berkas CSV log harian dengan UTF-8 BOM agar karakter Indonesia terbaca rapi di Excel. */
export function susunCsvLog(
  logs: readonly BarisLogCsv[],
  folderUtama: string | null,
  opsi?: OpsiSusunCsvLog,
): Buffer {
  const bkn = opsi?.lampiranBkn;
  const headers = [
    "Tanggal",
    "RHK",
    "Output SKP",
    "Aktivitas",
    "Deskripsi",
    "Kuantitas",
    "Satuan",
    "Bukti",
    ...(bkn ? ["Realisasi BKN", "Sumber Data BKN", "Rencana Aksi BKN", "Bukti Dukung BKN"] : []),
  ];
  const lines: string[] = [headers.join(",")];

  const raList = bkn?.rencanaAksi ?? [];
  const bdList = bkn?.buktiDukung ?? [];
  const reList = bkn?.realisasi ?? [];

  for (const log of logs) {
    const rhk = log.rhk ?? null;
    const rhkText = log.is_holiday
      ? "Hari Libur"
      : rhk
        ? `${rhk.code} - ${rhk.short_title || rhk.title || ""}`
        : "";
    const outputSkp = log.is_holiday ? "" : (log.indikator_teks ?? "");
    const bukti = teksBukti(log, rhk?.link_bukti ?? null, folderUtama);

    const sel = [
      amankanSelCsv(log.tanggal),
      amankanSelCsv(rhkText),
      amankanSelCsv(outputSkp),
      amankanSelCsv(log.nama_aktivitas),
      amankanSelCsv(log.deskripsi ?? ""),
      amankanSelCsv(log.kuantitas ?? ""),
      amankanSelCsv(log.satuan ?? ""),
      amankanSelCsv(bukti),
    ];

    if (bkn) {
      const pLog = !log.is_holiday && log.rhk_id ? periodeLogUntukLampiran(log.tanggal, bkn.periodeEvaluasi) : null;
      if (pLog && log.rhk_id) {
        const realCocok = reList.filter((x) => x.rhk_id === log.rhk_id && x.periode === pLog);
        const raCocok = raList.filter((x) => x.rhk_id === log.rhk_id && x.periode === pLog);
        const bdCocok = bdList.filter((x) => x.rhk_id === log.rhk_id && x.periode === pLog);

        const realTeks = realCocok.map((x) => x.teks.trim()).filter(Boolean).join(" | ");
        const sumberTeks = realCocok.map((x) => (x.sumber_data ?? "").trim()).filter(Boolean).join(" | ");
        const raTeks = raCocok.map((x) => x.deskripsi.trim()).filter(Boolean).join(" | ");
        const bdTeks = bdCocok.map((x) => x.nama.trim()).filter(Boolean).join(" | ");

        sel.push(
          amankanSelCsv(realTeks),
          amankanSelCsv(sumberTeks),
          amankanSelCsv(raTeks),
          amankanSelCsv(bdTeks),
        );
      } else {
        sel.push('""', '""', '""', '""');
      }
    }

    lines.push(sel.join(","));
  }

  return Buffer.from("\uFEFF" + lines.join("\r\n"), "utf8");
}

/** Susun CSV lampiran terstruktur e-Kinerja BKN (15 kolom, UTF-8 BOM + CRLF). */
export function susunCsvLampiranBkn(
  data: Pick<DataArsipTahunan, "tahun" | "rhk" | "rencanaAksi" | "buktiDukung" | "realisasi">,
): Buffer {
  const headers = [
    "Kode RHK",
    "RHK",
    "Indikator Kunci",
    "Periode",
    "Jenis",
    "Urutan",
    "Deskripsi",
    "Target",
    "Trajectory",
    "Target Angka",
    "Satuan",
    "Nama Bukti Dukung",
    "URL Bukti Dukung",
    "Realisasi",
    "Sumber Data",
  ];
  const lines: string[] = [headers.join(",")];
  const kelompok = susunLampiranBkn(data);

  for (const k of kelompok) {
    const judulRhk = k.rhk.title || k.rhk.short_title;
    for (const ra of k.rencanaAksi) {
      const traj =
        ra.is_trajectory === true ? "Trajectory" : ra.is_trajectory === false ? "Non-Trajectory" : "";
      lines.push(
        [
          amankanSelCsv(k.rhk.code),
          amankanSelCsv(judulRhk),
          amankanSelCsv(k.indikatorKunci),
          amankanSelCsv(k.periode),
          amankanSelCsv("Rencana Aksi"),
          amankanSelCsv(ra.urutan),
          amankanSelCsv(ra.deskripsi),
          amankanSelCsv(ra.target),
          amankanSelCsv(traj),
          amankanSelCsv(ra.target_angka ?? ""),
          amankanSelCsv(ra.target_satuan ?? ""),
          '""',
          '""',
          '""',
          '""',
        ].join(","),
      );
    }

    k.buktiDukung.forEach((bd, idx) => {
      lines.push(
        [
          amankanSelCsv(k.rhk.code),
          amankanSelCsv(judulRhk),
          amankanSelCsv(k.indikatorKunci),
          amankanSelCsv(k.periode),
          amankanSelCsv("Bukti Dukung"),
          amankanSelCsv(idx + 1),
          '""',
          '""',
          '""',
          '""',
          '""',
          amankanSelCsv(bd.nama),
          amankanSelCsv(bd.url),
          '""',
          '""',
        ].join(","),
      );
    });

    k.realisasi.forEach((re, idx) => {
      lines.push(
        [
          amankanSelCsv(k.rhk.code),
          amankanSelCsv(judulRhk),
          amankanSelCsv(k.indikatorKunci),
          amankanSelCsv(k.periode),
          amankanSelCsv("Realisasi"),
          amankanSelCsv(idx + 1),
          '""',
          '""',
          '""',
          '""',
          '""',
          '""',
          '""',
          amankanSelCsv(re.teks),
          amankanSelCsv(re.sumber_data ?? ""),
        ].join(","),
      );
    });
  }

  return Buffer.from("\uFEFF" + lines.join("\r\n"), "utf8");
}
