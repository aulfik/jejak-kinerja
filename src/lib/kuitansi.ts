import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { rupiah } from "@/lib/kredit";
import { EMAIL_KONTAK_BAWAAN, bacaEmailKontak } from "@/lib/kontak";
import { terbilangRupiah } from "@/lib/terbilang";

export type DataKuitansi = {
  nomor: string;
  tanggal: string; // ISO
  namaPembayar: string;
  email: string;
  nip: string | null;
  paket: string;
  kredit: number;
  nominal: number;
  metode: string;
  referensi: string | null;
};

const LABEL_METODE: Record<string, string> = {
  transfer: "Transfer bank",
  mayar: "Mayar",
  qris: "QRIS",
  ewallet: "Dompet digital",
  tunai: "Tunai",
  lainnya: "Lainnya",
};

/** Sanitasi nama berkas unduhan kuitansi agar bebas kutip, backslash, CRLF, dan karakter tak aman. */
export function sanitasiNamaBerkasKuitansi(nomor: string): string {
  const bersih = nomor
    .replace(/\//g, "-")
    .replace(/["\\\r\n]/g, "")
    .replace(/[^A-Za-z0-9._-]/g, "");
  return `kuitansi-${bersih || "dokumen"}.pdf`;
}

/** Teks aman untuk font standar PDF (WinAnsi): karakter di luar Latin-1 diganti tanda tanya. */
function aman(teks: string): string {
  return teks.replace(/[^\x20-\x7e\xa0-\xff]/g, "?");
}

function bungkus(teks: string, font: PDFFont, ukuran: number, lebar: number): string[] {
  const baris: string[] = [];
  let kini = "";
  for (const k of aman(teks).split(/\s+/)) {
    const coba = kini ? `${kini} ${k}` : k;
    if (font.widthOfTextAtSize(coba, ukuran) > lebar && kini) {
      baris.push(kini);
      kini = k;
    } else kini = coba;
  }
  if (kini) baris.push(kini);
  return baris;
}

/** Kuitansi elektronik satu halaman A5 lanskap. */
export async function buatKuitansiPdf(d: DataKuitansi): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Kuitansi ${d.nomor}`);
  pdf.setAuthor("jejakkinerja");
  pdf.setCreator("jejakkinerja");
  pdf.setProducer("jejakkinerja");
  pdf.setSubject(`Pembayaran ${d.paket}`);
  const hal = pdf.addPage([595.28, 419.53]);
  const biasa = await pdf.embedFont(StandardFonts.Helvetica);
  const tebal = await pdf.embedFont(StandardFonts.HelveticaBold);
  const abu = rgb(0.4, 0.4, 0.38);
  const hitam = rgb(0.17, 0.17, 0.17);
  const kiri = 40;
  let y = 375;

  hal.drawText("KUITANSI", { x: kiri, y, size: 20, font: tebal, color: hitam });
  hal.drawText(aman(d.nomor), { x: 595.28 - 40 - tebal.widthOfTextAtSize(aman(d.nomor), 11), y: y + 4, size: 11, font: tebal, color: hitam });
  y -= 18;
  hal.drawText("Jejak Kinerja - asisten log SKP dan realisasi ASN", { x: kiri, y, size: 9, font: biasa, color: abu });
  y -= 14;
  hal.drawLine({ start: { x: kiri, y }, end: { x: 555, y }, thickness: 0.8, color: rgb(0.85, 0.85, 0.83) });
  y -= 20;

  const emailPenerbit = bacaEmailKontak() ?? EMAIL_KONTAK_BAWAAN;
  const tanggal = new Date(d.tanggal).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
  const baris: [string, string][] = [
    ["Tanggal", tanggal],
    ["Diterbitkan oleh", `Pengelola Perorangan Jejak Kinerja (Independen, Non-PKP), ${emailPenerbit}`],
    ["Telah terima dari", d.namaPembayar],
    ["Email", d.email],
    ...(d.nip ? ([["NIP", d.nip]] as [string, string][]) : []),
    ["Untuk pembayaran", `${d.paket}: ${d.kredit.toLocaleString("id-ID")} kredit Jejak Kinerja (tidak hangus)`],
    ["Metode", `${LABEL_METODE[d.metode] ?? d.metode}${d.referensi ? `, ref. ${d.referensi}` : ""}`],
    ["Terbilang", terbilangRupiah(d.nominal)],
  ];
  for (const [label, nilai] of baris) {
    hal.drawText(aman(label), { x: kiri, y, size: 10, font: biasa, color: abu });
    const isi = bungkus(nilai, biasa, 10.5, 360);
    isi.forEach((b, i) => hal.drawText(b, { x: kiri + 125, y: y - i * 13.5, size: 10.5, font: biasa, color: hitam }));
    y -= 13.5 * isi.length + 6;
  }

  y -= 4;
  hal.drawRectangle({ x: kiri, y: y - 10, width: 220, height: 34, color: rgb(0.95, 0.95, 0.94) });
  hal.drawText(aman(rupiah(d.nominal)), { x: kiri + 12, y, size: 16, font: tebal, color: hitam });

  hal.drawText("Bukti pembayaran perorangan (non-faktur pajak). Kuitansi elektronik ini sah tanpa tanda tangan.", { x: kiri, y: 48, size: 8.5, font: biasa, color: abu });
  hal.drawText(
    aman("Jejak Kinerja adalah perangkat lunak independen, tidak berafiliasi dengan BKN, KemenPANRB, atau Kemdiktisaintek."),
    { x: kiri, y: 36, size: 8.5, font: biasa, color: abu },
  );
  return pdf.save();
}
