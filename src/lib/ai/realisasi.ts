import "server-only";
import { systemSkill } from "./skill";
import { z } from "zod";

export const SkemaItemRealisasi = z.object({
  rhkCode: z.string(),
  narasi: z
    .string()
    .describe("Satu paragraf siap salin ke e-SKP; kosong bila RHK dikosongkan (tidak ada log)"),
  kondisi: z.enum(["terisi", "perlu bukti", "dikosongkan"]),
  jejak: z.string().describe("Jumlah log, rentang tanggal, dan bukti yang dipakai"),
  peringatan: z.array(z.string()).describe("Hal yang perlu dicek pengguna, tanpa simbol ⚠"),
  kekurangan: z
    .array(z.string())
    .describe("Indikator belum terjawab atau jenis bukti wajib yang belum ada; kosong bila tidak ada"),
});

export type ItemRealisasi = z.infer<typeof SkemaItemRealisasi>;

export const SYSTEM_REALISASI_RHK = systemSkill("realisasi-periode");

export {
  SkemaKandidatBuktiDukung,
  SkemaItemRealisasiBkn,
  validasiItemRealisasiBkn,
  periksaRealisasiBknUntukUlang,
  type KandidatBuktiDukung,
  type ItemRealisasiBkn,
  type HasilValidasiRealisasiBkn,
} from "./realisasi-bkn-validasi";
