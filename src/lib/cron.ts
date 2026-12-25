import crypto from "node:crypto";
import { z } from "zod";

export const TUGAS_CRON = ["semua", "bersihkan", "rekonsiliasi_river", "pengingat_harian"] as const;
export type TugasCron = (typeof TUGAS_CRON)[number];

export const SkemaTugasCron = z.enum(TUGAS_CRON);

export interface BarisCronRiwayat {
  id: string;
  tugas: string;
  status: "sukses" | "sebagian" | "gagal";
  durasiMs: number | null;
  ringkasan: Record<string, unknown>;
  galat: string | null;
  createdAt: string;
}

/**
 * Verifikasi token cron dari header `Authorization: Bearer <token>` atau `x-cron-secret`
 * secara constant-time terhadap `CRON_SECRET`.
 */
export function verifikasiRahasiaCron(
  headerAuth: string | null,
  headerCronSecret: string | null,
  rahasiaDiharapkan: string,
): boolean {
  const target = rahasiaDiharapkan.trim();
  if (!target) return false;

  let kandidat = "";
  if (headerAuth?.trim()) {
    const cocok = /^Bearer\s+(.+)$/i.exec(headerAuth.trim());
    if (cocok?.[1]) kandidat = cocok[1].trim();
  }
  if (!kandidat && headerCronSecret?.trim()) {
    kandidat = headerCronSecret.trim();
  }
  if (!kandidat) return false;

  const ha = crypto.createHash("sha256").update(kandidat, "utf8").digest();
  const hb = crypto.createHash("sha256").update(target, "utf8").digest();
  return crypto.timingSafeEqual(ha, hb);
}

/**
 * Hitung selisih saldo resmi River Console terhadap estimasi saldo lokal di `ledger_penyedia`.
 * Penyesuaian hanya dicatat jika selisih absolut minimal sebesar `ambangUsd` (default $0.005).
 */
export function hitungSelisihRekonsiliasiRiver(
  saldoResmiUsd: number,
  estimasiLokalUsd: number,
  ambangUsd = 0.005,
): { selisihUsd: number; perluPenyesuaian: boolean } {
  const selisihUsd = Number((saldoResmiUsd - estimasiLokalUsd).toFixed(6));
  return {
    selisihUsd,
    perluPenyesuaian: Math.abs(selisihUsd) >= ambangUsd,
  };
}

export function referensiCronRiverHarian(tanggalWib: string): string {
  return `cron-river-${tanggalWib}`;
}
