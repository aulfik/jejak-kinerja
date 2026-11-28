import type { HariLibur } from "@/lib/kalender";

export interface LogUntukIcal {
  id: string;
  tanggal: string;
  nama_aktivitas: string;
  volume?: number | null;
  satuan?: string | null;
  rhk_code?: string | null;
  rhk_title?: string | null;
  is_holiday?: boolean | null;
}

/** Escape nilai teks sesuai RFC 5545 (aman terhadap newline/CR/CRLF/backslash/semicolon/comma). */
export function escapeIcal(teks: string): string {
  return teks
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

/** Menggeser tanggal ISO YYYY-MM-DD maju 1 hari untuk DTEND VALUE=DATE (eksklusif). */
export function tambahSatuHari(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) throw new Error(`Tanggal tidak valid: ${iso}`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function compactTanggal(iso: string): string {
  return iso.replace(/-/g, "");
}

/** Lipat baris panjang sesuai aturan iCalendar (<= 75 oktet, kelanjutan diawali 1 spasi). */
function lipatBaris(baris: string): string {
  const pot: string[] = [];
  let sisa = baris;
  while (sisa.length > 72) {
    pot.push(sisa.slice(0, 72));
    sisa = " " + sisa.slice(72);
  }
  pot.push(sisa);
  return pot.join("\r\n");
}

/** Menyusun dokumen kalender .ics standar RFC 5545 dari log SKP dan hari libur opsional. */
export function buatKontenIcal(opsi: {
  tahun: number;
  logs: LogUntukIcal[];
  libur?: HariLibur[];
  namaKalender?: string;
  dibuatPada?: Date;
}): string {
  const sekarang = (opsi.dibuatPada ?? new Date())
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
  const nama = escapeIcal(opsi.namaKalender ?? `Jejak Kinerja SKP ${opsi.tahun}`);

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Jejak Kinerja//Kalender SKP//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    lipatBaris(`X-WR-CALNAME:${nama}`),
  ];

  for (const log of opsi.logs) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(log.tanggal)) continue;
    const mulai = compactTanggal(log.tanggal);
    const akhir = compactTanggal(tambahSatuHari(log.tanggal));
    const awalan = log.is_holiday ? "[Cuti] " : log.rhk_code ? `[${log.rhk_code}] ` : "";
    const ringkasan = escapeIcal(`${awalan}${log.nama_aktivitas}`.trim());
    const deskripsiBagian: string[] = [];
    if (log.rhk_title) deskripsiBagian.push(`RHK: ${log.rhk_title}`);
    if (log.volume != null && log.satuan) deskripsiBagian.push(`Keluaran: ${log.volume} ${log.satuan}`);
    if (log.is_holiday) deskripsiBagian.push("Status: Cuti / izin pribadi");
    const deskripsi = escapeIcal(deskripsiBagian.join("\n"));

    lines.push("BEGIN:VEVENT");
    lines.push(lipatBaris(`UID:log-${log.id}@jejakkinerja.id`));
    lines.push(`DTSTAMP:${sekarang}`);
    lines.push(`DTSTART;VALUE=DATE:${mulai}`);
    lines.push(`DTEND;VALUE=DATE:${akhir}`);
    lines.push(lipatBaris(`SUMMARY:${ringkasan}`));
    if (deskripsi) lines.push(lipatBaris(`DESCRIPTION:${deskripsi}`));
    lines.push(`CATEGORIES:${log.is_holiday ? "CUTI" : "SKP"}`);
    lines.push("END:VEVENT");
  }

  for (const l of opsi.libur ?? []) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(l.tanggal)) continue;
    const mulai = compactTanggal(l.tanggal);
    const akhir = compactTanggal(tambahSatuHari(l.tanggal));
    const jenisLabel = l.jenis === "cuti_bersama" ? "Cuti Bersama SKB" : "Hari Libur Nasional";
    lines.push("BEGIN:VEVENT");
    lines.push(lipatBaris(`UID:libur-${l.tanggal}@jejakkinerja.id`));
    lines.push(`DTSTAMP:${sekarang}`);
    lines.push(`DTSTART;VALUE=DATE:${mulai}`);
    lines.push(`DTEND;VALUE=DATE:${akhir}`);
    lines.push(lipatBaris(`SUMMARY:[Libur] ${escapeIcal(l.nama)}`));
    lines.push(lipatBaris(`DESCRIPTION:${escapeIcal(jenisLabel)}`));
    lines.push("CATEGORIES:LIBUR");
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}
