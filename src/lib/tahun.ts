// Tahun SKP yang sedang dibuka. Saat pergantian tahun, pengguna perlu membuka dua tahun bergantian
// (mis. menyusun realisasi TW4 2026 sambil mencatat kegiatan Januari 2027), jadi tahun tidak lagi
// sekadar "Rencana SKP aktif terbaru".

export type KonteksTahun = {
  /** Tahun yang sedang dibuka. */
  tahun: number;
  /** Tahun yang punya Rencana SKP aktif, terbaru dulu. */
  denganRencana: number[];
  /** Pilihan di pemilih tahun: tahun ber-Rencana SKP ditambah tahun berjalan, terbaru dulu. */
  pilihan: number[];
};

export function tahunDari(tanggal: string): number {
  return Number(tanggal.slice(0, 4));
}

/**
 * Urutan pilihan: cookie (bila sah) → tahun berjalan bila Rencana SKP-nya ada → tahun ber-Rencana SKP terbaru
 * → tahun berjalan. Contoh: 5 Januari 2027 tanpa Rencana 2027 → 2026 (realisasi TW4 masih disusun).
 */
export function pilihTahun(p: { cookie?: string | null; denganRencana: number[]; hariIni: string }): KonteksTahun {
  const tahunIni = tahunDari(p.hariIni);
  const denganRencana = [...new Set(p.denganRencana)].sort((a, b) => b - a);
  const pilihan = [...new Set([...denganRencana, tahunIni])].sort((a, b) => b - a);
  const dariCookie = Number(p.cookie);
  const tahun =
    Number.isInteger(dariCookie) && pilihan.includes(dariCookie)
      ? dariCookie
      : denganRencana.includes(tahunIni)
        ? tahunIni
        : (denganRencana[0] ?? tahunIni);
  return { tahun, denganRencana, pilihan };
}

/** Validasi jalur redirect internal agar kebal terhadap bypass karakter kontrol WHATWG URL (SEDANG-01). */
export function tujuanAman(ke: string | null | undefined, origin: string): URL {
  const dasar = new URL("/", origin);
  if (!ke || !ke.startsWith("/") || ke.startsWith("//") || /[\x00-\x1f\\]/.test(ke)) {
    return dasar;
  }
  try {
    const url = new URL(ke, origin);
    return url.origin === dasar.origin ? url : dasar;
  } catch {
    return dasar;
  }
}
