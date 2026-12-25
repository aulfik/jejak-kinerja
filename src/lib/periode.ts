// Periode realisasi SKP. TW1–TW4 = realisasi progres per triwulan; Tahunan = realisasi akhir
// kumulatif Januari–Desember (dipakai untuk evaluasi TRIWULAN IV-AKHIR).

export const PERIODE = ["TW1", "TW2", "TW3", "TW4", "Tahunan"] as const;
export type Periode = (typeof PERIODE)[number];

export const LABEL_PERIODE: Record<Periode, string> = {
  TW1: "Triwulan I (Jan–Mar)",
  TW2: "Triwulan II (Apr–Jun)",
  TW3: "Triwulan III (Jul–Sep)",
  TW4: "Triwulan IV (Okt–Des)",
  Tahunan: "Realisasi akhir (Jan–Des)",
};

/** Triwulan dari tanggal ISO "YYYY-MM-DD". */
export function triwulanDari(tanggal: string): Exclude<Periode, "Tahunan"> {
  const bulan = Number(tanggal.slice(5, 7));
  if (!Number.isInteger(bulan) || bulan < 1 || bulan > 12) {
    throw new Error(`Tanggal tidak valid: ${tanggal}`);
  }
  return `TW${Math.ceil(bulan / 3)}` as Exclude<Periode, "Tahunan">;
}

/** Rentang tanggal (inklusif) suatu periode pada tahun tertentu. */
export function rentangPeriode(periode: Periode, tahun: number): { mulai: string; akhir: string } {
  if (periode === "Tahunan") return { mulai: `${tahun}-01-01`, akhir: `${tahun}-12-31` };
  const n = Number(periode.slice(2));
  const bulanMulai = (n - 1) * 3 + 1;
  const bulanAkhir = bulanMulai + 2;
  const hariAkhir = new Date(Date.UTC(tahun, bulanAkhir, 0)).getUTCDate();
  const dua = (x: number) => String(x).padStart(2, "0");
  return {
    mulai: `${tahun}-${dua(bulanMulai)}-01`,
    akhir: `${tahun}-${dua(bulanAkhir)}-${dua(hariAkhir)}`,
  };
}

/** Periode yang belum berakhir pada `hariIni` disusun s.d. hari ini dan berlabel sementara. */
export function periodeBerjalan(periode: Periode, tahun: number, hariIni: string): boolean {
  return hariIni <= rentangPeriode(periode, tahun).akhir;
}

/**
 * Tanggal hari ini (zona Asia/Jakarta) sebagai "YYYY-MM-DD".
 * Tanpa argumen, server lokal/uji boleh menimpanya lewat env JEJAK_HARI_INI (mis. "2027-01-05") untuk menguji
 * pergantian tahun. Env ini tidak dikirim ke browser dan diabaikan di Vercel.
 */
export function hariIniJakarta(sekarang?: Date): string {
  if (!sekarang) {
    const uji = tanggalUji();
    if (uji) return uji;
  }
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(sekarang ?? new Date());
}

function tanggalUji(): string | null {
  const nilai = typeof process === "undefined" ? undefined : process.env.JEJAK_HARI_INI;
  if (!nilai) return null;
  if (process.env.VERCEL || process.env.NODE_ENV === "production") {
    console.error("JEJAK_HARI_INI diabaikan di lingkungan produksi.");
    return null;
  }
  return /^\d{4}-\d{2}-\d{2}$/.test(nilai) ? nilai : null;
}

/**
 * Log bertanggal setelah hari ini (zona Asia/Jakarta) adalah rencana (jadwal mendatang), bukan realisasi.
 * Ditandai lewat field boolean `terjadwal` bila ada; jika tidak, diperiksa tanggal > hariIni.
 */
export function isTerjadwal(
  log: { tanggal?: string | null; terjadwal?: boolean | null } | null | undefined,
  hariIni: string = hariIniJakarta(),
): boolean {
  if (typeof log?.terjadwal === "boolean") return log.terjadwal;
  return Boolean(log?.tanggal) && (log?.tanggal ?? "") > hariIni;
}

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

/** Nama hari Indonesia dari tanggal ISO. */
export function namaHari(tanggal: string): string {
  return HARI[new Date(`${tanggal}T00:00:00Z`).getUTCDay()];
}

/** Tanggal ISO n hari sebelum `tanggal`. */
export function mundurHari(tanggal: string, n: number): string {
  const d = new Date(`${tanggal}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

