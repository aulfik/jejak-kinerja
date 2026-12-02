import { z } from "zod";

// Sistem kredit (keputusan 10 November 2026): kredit dipotong sesuai token AI yang terpakai, paket kredit tidak
// hangus, 100 kredit gratis untuk akun baru. Pemotongan sebenarnya terjadi di database (trigger ai_usage_tagih,
// migrasi 0020 & perluasan harga layanan 0035); fungsi di sini cermin rumusnya untuk tampilan dan uji.

export interface HargaLayananKredit {
  mode: "tarif_plus_layanan" | "pengali_tetap";
  kursIdr: number;
  nilaiPerKreditIdr: number;
  markupPersen: number;
  biayaTetapIdr: number;
  minimalKredit: number;
}

export const HARGA_LAYANAN_BAWAAN: HargaLayananKredit = {
  mode: "tarif_plus_layanan",
  kursIdr: 16500,
  nilaiPerKreditIdr: 20,
  markupPersen: 100,
  biayaTetapIdr: 0,
  minimalKredit: 1,
};

export const SkemaHargaLayananKredit = z.object({
  mode: z.enum(["tarif_plus_layanan", "pengali_tetap"]),
  kursIdr: z.coerce.number().min(1000).max(1_000_000),
  nilaiPerKreditIdr: z.coerce.number().min(1).max(100_000),
  markupPersen: z.coerce.number().min(0).max(10_000),
  biayaTetapIdr: z.coerce.number().min(0).max(100_000),
  minimalKredit: z.coerce.number().int().min(1).max(1000),
});

export function uraiHargaLayanan(raw: unknown): HargaLayananKredit {
  const parsed = SkemaHargaLayananKredit.safeParse(raw);
  return parsed.success ? parsed.data : HARGA_LAYANAN_BAWAAN;
}

/** Cermin public.hitung_kredit_layanan untuk pratinjau admin & rincian di /langganan. */
export function hitungKreditDariBiaya(
  biayaUsd: number | null,
  harga: HargaLayananKredit,
  fallbackArgs?: { model: string; input: number; output: number; cache: number },
): { kredit: number; dasarIdr: number | null; layananIdr: number | null } {
  if (harga.mode === "tarif_plus_layanan" && biayaUsd != null && biayaUsd >= 0) {
    const dasarIdr = Number((biayaUsd * harga.kursIdr).toFixed(4));
    const layananIdr = Number(((dasarIdr * harga.markupPersen) / 100 + harga.biayaTetapIdr).toFixed(4));
    const kredit = Math.max(harga.minimalKredit, Math.ceil((dasarIdr + layananIdr) / harga.nilaiPerKreditIdr));
    return { kredit, dasarIdr, layananIdr };
  }
  const kredit = fallbackArgs
    ? kreditDariToken(fallbackArgs.model, fallbackArgs.input, fallbackArgs.output, fallbackArgs.cache)
    : 0;
  return { kredit, dasarIdr: null, layananIdr: null };
}

export type FiturKredit =
  | "log"
  | "impor"
  | "realisasi"
  | "revisi_rencana"
  | "revisi_log"
  | "revisi_realisasi"
  | "petakan_log"
  | "impor_log";

export const KREDIT_AWAL = 100;

/** Paket kredit. Kredit tidak hangus. Ubah di sini; halaman Pengaturan dan paywall membacanya. */
export const PAKET_KREDIT = [
  { nama: "Paket Dasar", kredit: 2000, harga: 49_000 },
  { nama: "Paket Hemat", kredit: 5000, harga: 99_000 },
] as const;

/** Cermin public.perkiraan_kredit: yang ditahan sebelum panggilan AI. */
export const PERKIRAAN_KREDIT: Record<FiturKredit, number> = {
  log: 3,
  impor: 25,
  realisasi: 10,
  revisi_rencana: 10,
  revisi_log: 5,
  revisi_realisasi: 8,
  petakan_log: 10,
  impor_log: 30,
};

/** Cermin public.kredit_dari_token. River melaporkan input termasuk cache; Anthropic tanpa cache. */
export function kreditDariToken(model: string, input: number, output: number, cache: number): number {
  if (input + output + cache <= 0) return 0;
  const m = model.toLowerCase();
  const tanpaCache = Math.max(input - (m.startsWith("claude") ? 0 : cache), 0);
  const pengali = m.includes("sonnet") || m.includes("opus") ? 25 : m.includes("haiku") ? 8 : 1;
  return Math.ceil(((tanpaCache * 0.25 + cache * 0.0625 + output) * pengali) / 1000);
}

export type RingkasKredit = { saldo: number; ditahan: number; pernahBeli: boolean };

export function rupiah(n: number): string {
  return `Rp ${n.toLocaleString("id-ID")}`;
}

export function pesanKreditKurang(tersedia: number, perkiraan: number): string {
  return tersedia <= 0
    ? "Kredit Anda sudah habis. Tambah kredit untuk melanjutkan; data Anda tetap bisa dibuka dan diubah."
    : `Saldo tersisa ${tersedia} kredit, sedangkan langkah ini memerlukan sekitar ${perkiraan} kredit. Tambah kredit untuk melanjutkan.`;
}

/** Label jenis mutasi untuk riwayat. */
export const LABEL_MUTASI: Record<string, string> = {
  bonus_awal: "Kredit gratis",
  beli: "Pembelian",
  pakai: "Pemakaian AI",
  koreksi: "Koreksi admin",
};

export const LABEL_FITUR: Record<string, string> = {
  log: "Catat log",
  impor: "Impor Rencana SKP",
  realisasi: "Susun realisasi",
  revisi_rencana: "Chat Rencana SKP",
  revisi_log: "Chat Log Harian",
  revisi_realisasi: "Chat Realisasi",
  petakan_log: "Petakan log",
  impor_log: "Impor log dari PDF",
};
