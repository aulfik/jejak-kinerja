import "server-only";
import { systemSkill } from "./skill";
import { z } from "zod";

export const SkemaOrang = z.object({
  nama: z.string().nullable(),
  nip: z.string().nullable(),
  pangkatGol: z.string().nullable(),
  jabatan: z.string().nullable(),
  unitKerja: z.string().nullable(),
});

const Target = z.object({
  operator: z.enum(["=", ">=", "<="]),
  nilai: z.number(),
  satuan: z.string(),
  per: z.string().nullable(),
  catatan: z.string().nullable(),
});

const Indikator = z.object({
  teks: z.string().describe("Teks asli butir indikator, persis dokumen"),
  aspek: z.array(z.enum(["kuantitas", "kualitas", "waktu", "biaya"])),
  target: Target.nullable().describe("null bila kalimat tidak memuat target yang bisa dihitung"),
  jenisBukti: z.array(z.string()).describe("Diisi bila indikator berupa daftar jenis bukti"),
  catatan: z.string().describe("Keterangan saat target null; kosong bila tidak ada"),
  perspektif: z.string().nullable().optional().describe("Perspektif indikator pada e-Kinerja BKN; null bila tidak ada atau Kualitatif"),
  targetTeks: z.string().nullable().optional().describe("Teks target tahunan apa adanya; null bila tidak ada atau Kualitatif"),
  indikatorKunci: z.string().nullable().optional(),
  eksternalId: z.string().nullable().optional(),
});

const IndikatorAi = Indikator.extend({
  perspektif: z.string().nullable().describe("Perspektif indikator (mis. Proses Bisnis); null bila tidak ada atau Kualitatif"),
  targetTeks: z.string().nullable().describe("Teks target tahunan apa adanya; null bila tidak ada atau Kualitatif"),
  indikatorKunci: z.string().nullable(),
  eksternalId: z.string().nullable(),
});

export const SkemaRhk = z.object({
  code: z.string().describe("U-<n> untuk Utama, T-<n> untuk Tambahan, sesuai nomor dokumen"),
  jenis: z.enum(["Utama", "Tambahan"]),
  title: z.string().describe("Teks RHK persis dokumen, termasuk akhiran (Penugasan dari …)"),
  shortTitle: z.string().describe("Judul pendek maksimal 60 karakter untuk memilih RHK"),
  penugasanDari: z.array(z.string()),
  rhkPimpinan: z.string().nullable().optional().describe("RHK Pimpinan yang diintervensi (e-Kinerja BKN); null bila tidak ada"),
  eksternalId: z.string().nullable().optional(),
  indikator: z.array(Indikator),
  targetDeskripsi: z.string(),
  defaultSatuan: z.string(),
});

const SkemaRhkAi = SkemaRhk.extend({
  rhkPimpinan: z.string().nullable().describe("RHK Pimpinan yang diintervensi (e-Kinerja BKN); null bila tidak ada"),
  eksternalId: z.string().nullable(),
  indikator: z.array(IndikatorAi),
});

export const SkemaDrafRencana = z.object({
  dokumenDikenali: z
    .boolean()
    .describe("false bila masukan bukan Rencana SKP (mis. dokumen lain atau teks acak)"),
  portal: z.enum(["osdm", "bkn"]).nullable().optional().describe("Portal asal dokumen SKP bila terdeteksi"),
  eksternalId: z.string().nullable().optional(),
  periodeMulai: z.string().nullable().optional().describe("Tanggal mulai periode penilaian YYYY-MM-DD bila tertulis"),
  periodeAkhir: z.string().nullable().optional().describe("Tanggal akhir periode penilaian YYYY-MM-DD bila tertulis"),
  labelPeriode: z.string().nullable().optional(),
  statusPortal: z.string().nullable().optional(),
  tahun: z.number().nullable(),
  periode: z.string().nullable(),
  pendekatan: z.string().nullable(),
  instansi: z.string().nullable(),
  pegawai: SkemaOrang,
  pejabatPenilai: SkemaOrang,
  periodeEvaluasi: z.enum(["bulanan", "triwulanan"]).nullable(),
  rhk: z.array(SkemaRhk),
  perilaku: z.array(
    z.object({ aspek: z.string(), butir: z.array(z.string()), ekspektasiKhusus: z.string() }),
  ),
  lampiran: z.object({
    dukunganSumberDaya: z.array(z.string()),
    skemaPertanggungjawaban: z.array(z.string()),
    konsekuensi: z.array(z.string()),
  }),
  hitungan: z.object({
    rhkUtamaDiDokumen: z.number(),
    rhkTambahanDiDokumen: z.number(),
  }),
  peringatan: z
    .array(z.object({ rhkCode: z.string().nullable(), pesan: z.string() }))
    .describe("Hal yang perlu dicek atau ditanyakan ke pengguna"),
  dokumenLain: z
    .array(z.string())
    .describe("Dokumen lain dalam berkas (jenis, halaman, periode) yang tidak diimpor"),
});

/** Versi strict JSON Schema untuk panggilan AI terstruktur (semua field wajib bertipe nullable tanpa optional). */
export const SkemaDrafRencanaAi = SkemaDrafRencana.extend({
  portal: z.enum(["osdm", "bkn"]).nullable().describe("bkn bila format e-Kinerja BKN, osdm bila OSDM, selain itu null"),
  eksternalId: z.string().nullable(),
  periodeMulai: z.string().nullable().describe("Tanggal mulai periode penilaian YYYY-MM-DD bila tertulis; selain itu null"),
  periodeAkhir: z.string().nullable().describe("Tanggal akhir periode penilaian YYYY-MM-DD bila tertulis; selain itu null"),
  labelPeriode: z.string().nullable(),
  statusPortal: z.string().nullable(),
  rhk: z.array(SkemaRhkAi),
});

export type DrafRencana = z.infer<typeof SkemaDrafRencana>;
export type RhkDraf = z.infer<typeof SkemaRhk>;

export const SYSTEM_IMPOR = systemSkill("impor-rencana-skp");
