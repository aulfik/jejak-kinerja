import "server-only";
import { systemSkill } from "./skill";
import { z } from "zod";
import { SkemaUsulanIngatan } from "@/lib/ingatan-skema";

export const SkemaEntriLog = z.object({
  tanggal: z.string().describe("Tanggal ISO YYYY-MM-DD"),
  hari: z.string().describe("Nama hari dalam bahasa Indonesia"),
  rhkCode: z
    .string()
    .nullable()
    .describe("Kode RHK (U-1, T-2); null untuk hari libur atau bila Rencana SKP tahun tanggal log belum ada"),
  pilihanRhkLain: z.array(z.string()).describe("Kode RHK lain yang sama cocok; kosong bila tidak ada"),
  alasanRhk: z.string().describe("Satu kalimat alasan memilih RHK"),
  namaAktivitas: z.string().describe("Nama kegiatan spesifik, maksimal 150 karakter"),
  deskripsi: z.string().describe("1–3 kalimat bahasa hasil, minimal 10 karakter"),
  kuantitas: z.number().nullable(),
  satuan: z.string().nullable(),
  dokumenPendukung: z.array(z.string()).describe("Hanya nama bukti yang disebut pengguna"),
  isHoliday: z.boolean(),
  peringatan: z.array(z.string()).describe("Tanda ⚠ untuk entri ini, tanpa simbol ⚠ di depannya"),
});

export const SkemaDrafLog = z.object({
  balasan: z
    .string()
    .describe("1–2 kalimat teks biasa untuk pengguna; tanpa tabel, daftar, atau isi draf/pertanyaan/jejak"),
  entri: z.array(SkemaEntriLog),
  duplikat: z
    .array(z.object({ logId: z.string(), keterangan: z.string() }))
    .describe("Kegiatan yang sudah tercatat; tidak dibuat entri baru"),
  pertanyaan: z
    .array(
      z.object({
        teks: z.string().describe("Satu pertanyaan, tanpa nomor dan tanpa daftar pilihan di dalamnya"),
        pilihan: z.array(z.string()).describe("2–4 jawaban singkat, tanpa huruf (a)/(b) di depannya"),
      }),
    )
    .describe("Semua hal yang belum jelas, dikumpulkan sekali"),
  diLuarRhk: z
    .array(z.object({ kegiatan: z.string(), pemberiTugas: z.string().nullable() }))
    .describe("Kegiatan yang tidak cocok dengan RHK mana pun (calon penugasan baru)"),
  jejak: z.array(z.object({ frasa: z.string(), hasil: z.string() })),
  usulanIngatan: SkemaUsulanIngatan,
});

export type EntriLog = z.infer<typeof SkemaEntriLog>;
export type DrafLog = z.infer<typeof SkemaDrafLog>;

export const SYSTEM_LOG = systemSkill("log-harian");
