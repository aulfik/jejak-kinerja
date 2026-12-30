import { z } from "zod";
import { BATAS_KARAKTER_PORTAL_BKN, periksaFormatBkn } from "@/lib/portal";

export const SkemaKandidatBuktiDukung = z.object({
  nama: z.string().describe("Nama deskriptif bukti dukung, maksimal 255 karakter"),
  url: z.string().describe("Tautan persis yang muncul di log harian, link bukti RHK, atau Drive masukan"),
  logId: z.string().nullable().describe("ID log sumber tautan bila berasal dari log; null bila dari folder RHK/Drive"),
});

export const SkemaItemRealisasiBkn = z.object({
  rhkCode: z.string(),
  indikatorKunci: z.string().describe("Kunci indikator IKI sasaran; kosong bila RHK tidak memiliki kunci indikator"),
  realisasi: z
    .string()
    .describe("Isi kolom Realisasi e-Kinerja BKN satu baris, padat, maksimal 45 karakter; tanpa kata 'berdasarkan'"),
  sumberData: z
    .string()
    .describe("Isi kolom Sumber Data e-Kinerja BKN, maksimal 255 karakter; merangkum dokumen/sistem bukti hasil"),
  kandidatBuktiDukung: z
    .array(SkemaKandidatBuktiDukung)
    .describe("Tautan bukti dukung yang url-nya muncul persis pada masukan; kosong bila tidak ada tautan sah"),
  kondisi: z.enum(["terisi", "perlu bukti", "dikosongkan"]),
  jejak: z.string().describe("Ringkasan jumlah log, rentang tanggal, dan bukti yang dipakai"),
  peringatan: z.array(z.string()).describe("Hal yang perlu dicek pengguna, tanpa simbol ⚠"),
  kekurangan: z
    .array(z.string())
    .describe("Indikator belum terjawab atau jenis bukti wajib yang belum ada; kosong bila tidak ada"),
});

export type KandidatBuktiDukung = z.infer<typeof SkemaKandidatBuktiDukung>;
export type ItemRealisasiBkn = z.infer<typeof SkemaItemRealisasiBkn>;

export interface HasilValidasiRealisasiBkn {
  item: ItemRealisasiBkn;
  kritis: string[];
  tautanDibuang: string[];
}

const bersihkanTeks = (s: string) => s.replace(/^[\s>⚠\-–•*]+/u, "").trim();

/**
 * Validator deterministik pasca-generasi AI untuk mode e-Kinerja BKN:
 * 1) Menandai kritis bila `realisasi` melebihi 45 karakter atau `sumberData` melebihi 255 karakter.
 * 2) Membuang setiap kandidat bukti dukung yang URL-nya tidak muncul persis di daftar tautan sah masukan.
 */
export function validasiItemRealisasiBkn(
  item: ItemRealisasiBkn,
  opsi: {
    tautanSah: string[];
    rhkCode?: string;
    indikatorKunci?: string;
  },
): HasilValidasiRealisasiBkn {
  const himpunanSah = new Set(opsi.tautanSah.map((u) => u.trim()).filter(Boolean));
  const kritis: string[] = [];
  const tautanDibuang: string[] = [];
  const peringatan = item.peringatan.map(bersihkanTeks).filter(Boolean);
  const kekurangan = item.kekurangan.map(bersihkanTeks).filter(Boolean);

  const kandidatSah: KandidatBuktiDukung[] = [];
  for (const k of item.kandidatBuktiDukung) {
    const urlBersih = k.url.trim();
    if (!urlBersih || !himpunanSah.has(urlBersih)) {
      tautanDibuang.push(k.url);
      continue;
    }
    kandidatSah.push({
      nama: k.nama.trim().slice(0, BATAS_KARAKTER_PORTAL_BKN.namaBuktiDukung),
      url: urlBersih,
      logId: k.logId ?? null,
    });
  }

  if (tautanDibuang.length > 0) {
    peringatan.push(
      `Dibuang ${tautanDibuang.length} tautan bukti dukung yang tidak tercatat persis pada data log atau folder bukti.`,
    );
  }

  const realisasiTrim = item.realisasi.trim();
  const sumberDataTrim = item.sumberData.trim();

  if (realisasiTrim.length > BATAS_KARAKTER_PORTAL_BKN.realisasi) {
    const pesan = `Realisasi (${realisasiTrim.length} karakter) melebihi batas e-Kinerja BKN (${BATAS_KARAKTER_PORTAL_BKN.realisasi} karakter).`;
    kritis.push(pesan);
    peringatan.push(pesan);
  }

  const cekFormat = periksaFormatBkn({
    realisasi: item.realisasi,
    sumberData: item.sumberData,
  });
  for (const p of cekFormat.peringatan) {
    if (p.tingkat === "kritis") {
      if (!kritis.includes(p.pesan)) kritis.push(p.pesan);
    }
    if (!peringatan.includes(p.pesan)) peringatan.push(p.pesan);
  }

  const kondisi: ItemRealisasiBkn["kondisi"] =
    kritis.length > 0 && item.kondisi === "terisi" ? "perlu bukti" : item.kondisi;

  return {
    item: {
      ...item,
      ...(opsi.rhkCode !== undefined ? { rhkCode: opsi.rhkCode } : {}),
      ...(opsi.indikatorKunci !== undefined ? { indikatorKunci: opsi.indikatorKunci } : {}),
      realisasi: realisasiTrim,
      sumberData: sumberDataTrim,
      kandidatBuktiDukung: kandidatSah,
      kondisi,
      peringatan,
      kekurangan,
    },
    kritis,
    tautanDibuang,
  };
}

/** Pemeriksaan kelengkapan pasca-AI untuk permintaan ulang otomatis mode e-Kinerja BKN. */
export function periksaRealisasiBknUntukUlang(
  item: ItemRealisasiBkn,
  opsi: { rhkCode: string; jumlahLog: number },
): string | null {
  const realisasi = item.realisasi.trim();
  const sumberData = item.sumberData.trim();
  const masalah: string[] = [];

  if (opsi.jumlahLog > 0 && !realisasi) {
    masalah.push(`ada ${opsi.jumlahLog} log untuk RHK ${opsi.rhkCode} tetapi kolom realisasi kosong`);
  }
  if (realisasi.length > BATAS_KARAKTER_PORTAL_BKN.realisasi) {
    masalah.push(
      `kolom realisasi ${realisasi.length} karakter melebihi batas ketat ${BATAS_KARAKTER_PORTAL_BKN.realisasi} karakter e-Kinerja BKN`,
    );
  }
  if (/[\r\n]/.test(item.realisasi)) {
    masalah.push("kolom realisasi tidak boleh memuat baris baru");
  }
  if (/\bberdasarkan\b/i.test(realisasi)) {
    masalah.push("kolom realisasi tidak boleh memuat kata 'berdasarkan' (isi di sumberData)");
  }
  if (sumberData.length > BATAS_KARAKTER_PORTAL_BKN.sumberData) {
    masalah.push(
      `kolom sumberData ${sumberData.length} karakter melebihi batas ${BATAS_KARAKTER_PORTAL_BKN.sumberData} karakter`,
    );
  }
  return masalah.length ? `${masalah.join("; ")}. Ringkas dan perbaiki sesuai batas karakter.` : null;
}
