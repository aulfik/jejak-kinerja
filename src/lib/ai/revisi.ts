import "server-only";
import { systemSkill } from "./skill";
import { z } from "zod";
import { SkemaUsulanIngatan } from "@/lib/ingatan-skema";
import { SkemaRhk } from "./impor";
import { SkemaItemRealisasi } from "./realisasi";

// Perbaikan draf lewat chat di setiap tahap. Model hanya mengusulkan perubahan; pengguna yang menyimpan.
// System prompt revisi dibangun di atas prompt fitur asalnya supaya aturan isinya sama dan awalannya ter-cache.

// ---------- Rencana SKP ----------

const OrangUbah = z.object({
  nama: z.string().nullable(),
  nip: z.string().nullable(),
  pangkatGol: z.string().nullable(),
  jabatan: z.string().nullable(),
  unitKerja: z.string().nullable(),
});

export const SkemaRevisiRencana = z.object({
  balasan: z
    .string()
    .describe("1–3 kalimat untuk pengguna: apa yang diubah, atau pertanyaan bila permintaan belum jelas"),
  rhkBaru: z
    .array(SkemaRhk)
    .describe("RHK yang ditambah atau diganti utuh. Kode sama dengan draf = mengganti RHK itu. Kosong bila tidak ada"),
  hapusRhk: z.array(z.string()).describe("Kode RHK yang dihapus atas permintaan pengguna; kosong bila tidak ada"),
  identitas: z
    .object({
      tahun: z.number().nullable(),
      periode: z.string().nullable(),
      instansi: z.string().nullable(),
      periodeEvaluasi: z.enum(["bulanan", "triwulanan"]).nullable(),
      pegawai: OrangUbah,
      pejabatPenilai: OrangUbah,
    })
    .describe("Hanya field yang berubah; null berarti tetap"),
  hitungan: z
    .object({ rhkUtamaDiDokumen: z.number().nullable(), rhkTambahanDiDokumen: z.number().nullable() })
    .describe("Isi bila jumlah RHK di dokumen ternyata berbeda; null berarti tetap"),
  peringatan: z
    .array(z.object({ rhkCode: z.string().nullable(), pesan: z.string() }))
    .describe("Peringatan untuk RHK yang Anda tulis di rhkBaru, atau hal baru yang perlu dicek"),
});

export type RevisiRencana = z.infer<typeof SkemaRevisiRencana>;

export const SYSTEM_REVISI_RENCANA = systemSkill("revisi-rencana");

// ---------- Log Harian ----------

export const SkemaRevisiLog = z.object({
  balasan: z.string().describe("1–3 kalimat ringkas: apa yang diusulkan, atau mengapa tidak ada usulan"),
  usulan: z.array(
    z.object({
      logId: z.string().describe("id log persis dari daftar"),
      aksi: z.enum(["ubah", "hapus"]),
      alasan: z.string().describe("Satu kalimat mengapa log ini diubah"),
      tanggal: z.string().nullable().describe("YYYY-MM-DD baru; null bila tetap"),
      rhkCode: z.string().nullable().describe("Kode RHK baru dari daftar; null bila tetap"),
      namaAktivitas: z.string().nullable(),
      deskripsi: z.string().nullable(),
      kuantitas: z.number().nullable(),
      satuan: z.string().nullable(),
      dokumenPendukung: z
        .array(z.string())
        .nullable()
        .describe("Daftar bukti lengkap setelah perubahan; null bila tetap"),
    }),
  ),
  pertanyaan: z.array(z.string()).describe("Hal yang perlu dijelaskan pengguna sebelum bisa diusulkan"),
  usulanIngatan: SkemaUsulanIngatan,
});

export type RevisiLog = z.infer<typeof SkemaRevisiLog>;

export const SYSTEM_REVISI_LOG = systemSkill("revisi-log");

// ---------- Pemetaan log menunggu RHK ----------

export const SkemaPetakanLog = z.object({
  pemetaan: z.array(
    z.object({
      logId: z.string().describe("id log persis dari daftar"),
      rhkCode: z.string().nullable().describe("Kode RHK dari daftar; null bila tidak ada yang cocok dengan yakin"),
      alasan: z.string().describe("Satu kalimat mengapa RHK ini dipilih atau dibiarkan kosong"),
    }),
  ),
});

export type PetakanLog = z.infer<typeof SkemaPetakanLog>;

export const SYSTEM_PETAKAN_LOG = systemSkill("petakan-log");

// ---------- Impor massal log dari PDF ----------

export const SkemaImporLog = z.object({
  entri: z.array(
    z.object({
      tanggal: z.string().describe("YYYY-MM-DD dari dokumen"),
      namaAktivitas: z.string().describe("Nama kegiatan persis dari dokumen"),
      deskripsi: z.string().describe("Uraian/keterangan dari dokumen; ulangi nama aktivitas bila tidak ada"),
      kuantitas: z.number().nullable(),
      satuan: z.string().nullable(),
      dokumenPendukung: z.array(z.string()),
      rhkCode: z.string().nullable().describe("Kode RHK hanya bila tertulis di baris itu"),
    }),
  ),
  catatan: z.string().describe("1–2 kalimat: jumlah kegiatan dan bagian yang dilewati"),
});

export type ImporLog = z.infer<typeof SkemaImporLog>;

export const SYSTEM_IMPOR_LOG = systemSkill("impor-log");

// ---------- Realisasi ----------

export const SkemaRevisiRealisasi = SkemaItemRealisasi.extend({
  balasan: z.string().describe("1–2 kalimat untuk pengguna: apa yang diubah, atau mengapa permintaan tidak diikuti"),
});

export type RevisiRealisasi = z.infer<typeof SkemaRevisiRealisasi>;

export const SYSTEM_REVISI_REALISASI = systemSkill("revisi-realisasi");
