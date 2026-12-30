// Periode realisasi SKP. TW1–TW4 = realisasi progres per triwulan; Tahunan = realisasi akhir
// kumulatif Januari–Desember (dipakai untuk evaluasi TRIWULAN IV-AKHIR).
// Untuk e-Kinerja BKN tersedia pula periode bulanan B01–B12 dan Final.

export const PERIODE = ["TW1", "TW2", "TW3", "TW4", "Tahunan"] as const;
export type Periode = (typeof PERIODE)[number];

export const PERIODE_BULANAN = [
  "B01",
  "B02",
  "B03",
  "B04",
  "B05",
  "B06",
  "B07",
  "B08",
  "B09",
  "B10",
  "B11",
  "B12",
] as const;
export type PeriodeBulanan = (typeof PERIODE_BULANAN)[number];

export const PERIODE_SEMUA = [...PERIODE, "Final", ...PERIODE_BULANAN] as const;
export type PeriodeSemua = (typeof PERIODE_SEMUA)[number];

export const LABEL_PERIODE: Record<Periode, string> = {
  TW1: "Triwulan I (Jan–Mar)",
  TW2: "Triwulan II (Apr–Jun)",
  TW3: "Triwulan III (Jul–Sep)",
  TW4: "Triwulan IV (Okt–Des)",
  Tahunan: "Realisasi akhir (Jan–Des)",
};

const NAMA_BULAN: Record<PeriodeBulanan, string> = {
  B01: "Januari",
  B02: "Februari",
  B03: "Maret",
  B04: "April",
  B05: "Mei",
  B06: "Juni",
  B07: "Juli",
  B08: "Agustus",
  B09: "September",
  B10: "Oktober",
  B11: "November",
  B12: "Desember",
};

/** Label tampilan ramah untuk seluruh kode periode OSDM maupun e-Kinerja BKN. */
export function labelPeriode(kode: PeriodeSemua): string {
  if (kode === "Final") return "Final (Jan–Des)";
  if (kode in LABEL_PERIODE) return LABEL_PERIODE[kode as Periode];
  return NAMA_BULAN[kode as PeriodeBulanan];
}

/** Daftar kode periode evaluasi yang relevan untuk kombinasi mode evaluasi dan portal. */
export function daftarPeriodeUntukEvaluasi(
  mode: "bulanan" | "triwulanan" | null,
  portal: "osdm" | "bkn",
): readonly PeriodeSemua[] {
  if (portal === "osdm") return PERIODE;
  if (mode === "bulanan") return [...PERIODE_BULANAN, "Final"];
  return ["TW1", "TW2", "TW3", "TW4", "Final"];
}

/** Triwulan dari tanggal ISO "YYYY-MM-DD". */
export function triwulanDari(tanggal: string): Exclude<Periode, "Tahunan"> {
  const bulan = Number(tanggal.slice(5, 7));
  if (!Number.isInteger(bulan) || bulan < 1 || bulan > 12) {
    throw new Error(`Tanggal tidak valid: ${tanggal}`);
  }
  return `TW${Math.ceil(bulan / 3)}` as Exclude<Periode, "Tahunan">;
}

/** Rentang tanggal (inklusif) suatu periode pada tahun tertentu. */
export function rentangPeriode(periode: PeriodeSemua, tahun: number): { mulai: string; akhir: string } {
  if (periode === "Tahunan" || periode === "Final") {
    return { mulai: `${tahun}-01-01`, akhir: `${tahun}-12-31` };
  }
  const dua = (x: number) => String(x).padStart(2, "0");
  if (periode.startsWith("B")) {
    const bulan = Number(periode.slice(1));
    if (!Number.isInteger(bulan) || bulan < 1 || bulan > 12) {
      throw new Error(`Periode bulanan tidak valid: ${periode}`);
    }
    const hariAkhir = new Date(Date.UTC(tahun, bulan, 0)).getUTCDate();
    return {
      mulai: `${tahun}-${dua(bulan)}-01`,
      akhir: `${tahun}-${dua(bulan)}-${dua(hariAkhir)}`,
    };
  }
  const n = Number(periode.slice(2));
  const bulanMulai = (n - 1) * 3 + 1;
  const bulanAkhir = bulanMulai + 2;
  const hariAkhir = new Date(Date.UTC(tahun, bulanAkhir, 0)).getUTCDate();
  return {
    mulai: `${tahun}-${dua(bulanMulai)}-01`,
    akhir: `${tahun}-${dua(bulanAkhir)}-${dua(hariAkhir)}`,
  };
}

/** Periode yang belum berakhir pada `hariIni` disusun s.d. hari ini dan berlabel sementara. */
export function periodeBerjalan(periode: PeriodeSemua, tahun: number, hariIni: string): boolean {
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

