import { z } from "zod";
import { BATAS_BUTIR } from "@/lib/ingatan";
import { SkemaTanggalIso } from "@/lib/validasi";

export const SkemaIngatanBaru = z.object({
  jenis: z.enum(["pengguna", "pelajaran"]),
  isi: z.string().trim().min(3).max(BATAS_BUTIR),
  sumber: z.enum(["manual", "usulan_ai", "koreksi"]).default("manual"),
  skill: z.string().max(40).nullable().default(null),
  aktif: z.boolean().default(true),
  berlaku_sampai: SkemaTanggalIso.nullable().optional(),
});

/** Skema usulan ingatan di keluaran model (log-harian, revisi-log). */
export const SkemaUsulanIngatan = z
  .array(
    z.object({
      jenis: z.enum(["pengguna", "pelajaran"]),
      isi: z.string().describe("Satu kalimat pendek (≤ 200 karakter) yang berguna di percakapan berikutnya"),
    }),
  )
  .describe(
    "Isi bila pengguna menyatakan fakta tetap (pengampu mata kuliah/kelas, jadwal tetap, nomor SK, mahasiswa bimbingan) atau kebiasaan yang berlaku umum; kosong bila tidak ada atau sudah ada di <ingatan>",
  );
