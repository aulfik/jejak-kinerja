import { teksBukti } from "@/lib/bukti";

export interface BarisLogCsv {
  tanggal: string;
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

/** Lindungi sel CSV dari formula injection (=, +, -, @, tab, CR termasuk yang didahului spasi) dan kutip ganda. */
export function amankanSelCsv(val: unknown): string {
  if (val === null || val === undefined) return '""';
  let str = String(val);
  if (/^[\s\u00A0]*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/** Susun berkas CSV log harian dengan UTF-8 BOM agar karakter Indonesia terbaca rapi di Excel. */
export function susunCsvLog(logs: readonly BarisLogCsv[], folderUtama: string | null): Buffer {
  const headers = ["Tanggal", "RHK", "Output SKP", "Aktivitas", "Deskripsi", "Kuantitas", "Satuan", "Bukti"];
  const lines: string[] = [headers.join(",")];

  for (const log of logs) {
    const rhk = log.rhk ?? null;
    const rhkText = log.is_holiday
      ? "Hari Libur"
      : rhk
        ? `${rhk.code} - ${rhk.short_title || rhk.title || ""}`
        : "";
    const outputSkp = log.is_holiday ? "" : (log.indikator_teks ?? "");
    const bukti = teksBukti(log, rhk?.link_bukti ?? null, folderUtama);

    lines.push(
      [
        amankanSelCsv(log.tanggal),
        amankanSelCsv(rhkText),
        amankanSelCsv(outputSkp),
        amankanSelCsv(log.nama_aktivitas),
        amankanSelCsv(log.deskripsi ?? ""),
        amankanSelCsv(log.kuantitas ?? ""),
        amankanSelCsv(log.satuan ?? ""),
        amankanSelCsv(bukti),
      ].join(","),
    );
  }

  return Buffer.from("\uFEFF" + lines.join("\r\n"), "utf8");
}
