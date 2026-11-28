// Sistem kredit (keputusan 10 November 2026): kredit dipotong sesuai token AI yang terpakai, paket kredit tidak
// hangus, 100 kredit gratis untuk akun baru. Pemotongan sebenarnya terjadi di database (trigger ai_usage_tagih,
// migrasi 0020); fungsi di sini cermin rumusnya untuk tampilan dan uji.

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
