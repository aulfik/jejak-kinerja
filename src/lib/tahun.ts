// Tahun SKP yang sedang dibuka. Saat pergantian tahun, pengguna perlu membuka dua tahun bergantian
// (mis. menyusun realisasi TW4 2026 sambil mencatat kegiatan Januari 2027), jadi tahun tidak lagi
// sekadar "Rencana SKP aktif terbaru".

export type KonteksTahun = {
  /** Tahun yang sedang dibuka. */
  tahun: number;
  /** Tahun yang punya Rencana SKP aktif, terbaru dulu. */
  denganRencana: number[];
  /** Tahun yang punya minimal satu catatan log, terbaru dulu. */
  denganLog: number[];
  /** Pilihan utama di pemilih tahun: tahun ber-Rencana SKP, ber-log, dan tahun berjalan, terbaru dulu. */
  pilihan: number[];
  /** Tahun terdekat (tahun berjalan +1 dan -1) yang belum ada di `pilihan`, untuk akses cepat. */
  pilihanTambahan: number[];
};

export function tahunDari(tanggal: string): number {
  return Number(tanggal.slice(0, 4));
}

/**
 * Urutan pilihan: cookie (bila sah) → tahun berjalan bila Rencana SKP-nya ada → tahun ber-Rencana SKP terbaru
 * → tahun berjalan. Contoh: 5 Januari 2027 tanpa Rencana 2027 → 2026 (realisasi TW4 masih disusun).
 */
export function pilihTahun(p: {
  cookie?: string | null;
  denganRencana: number[];
  denganLog?: number[];
  hariIni: string;
}): KonteksTahun {
  const tahunIni = tahunDari(p.hariIni);
  const denganRencana = [...new Set(p.denganRencana)].filter((t) => Number.isInteger(t)).sort((a, b) => b - a);
  const denganLog = [...new Set(p.denganLog ?? [])].filter((t) => Number.isInteger(t)).sort((a, b) => b - a);
  const pilihan = [...new Set([...denganRencana, ...denganLog, tahunIni])].sort((a, b) => b - a);
  const pilihanTambahan = [tahunIni + 1, tahunIni - 1].filter((t) => !pilihan.includes(t));
  const diizinkan = new Set([...pilihan, ...pilihanTambahan]);
  const dariCookie = Number(p.cookie);
  const tahun =
    Number.isInteger(dariCookie) && diizinkan.has(dariCookie)
      ? dariCookie
      : denganRencana.includes(tahunIni)
        ? tahunIni
        : (denganRencana[0] ?? tahunIni);
  return { tahun, denganRencana, denganLog, pilihan, pilihanTambahan };
}

/** Hitung URL tujuan saat pengguna berpindah tahun dari halaman aktif (Opsi 2A: pertahankan TW/periode, reset bulan kalender). */
export function tujuanSetelahPindahTahun(
  pathname: string,
  search: string,
  tahunBaru: number,
): { tujuan: string; perluReplace: boolean } {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  let perluReplace = false;

  if (pathname === "/log" && (params.has("bulan") || params.has("tanggal"))) {
    params.delete("bulan");
    params.delete("tanggal");
    perluReplace = true;
  } else if (pathname === "/log/petakan" && params.has("tahun")) {
    params.set("tahun", String(tahunBaru));
    perluReplace = true;
  }

  const query = params.toString();
  return {
    tujuan: query ? `${pathname}?${query}` : pathname,
    perluReplace,
  };
}

/** Validasi jalur redirect internal agar kebal terhadap bypass karakter kontrol WHATWG URL (SEDANG-01). */
export function tujuanAman(ke: string | null | undefined, origin: string): URL {
  const dasar = new URL("/", origin);
  if (!ke || !ke.startsWith("/") || ke.startsWith("//") || /[\x00-\x1f\\]/.test(ke)) {
    return dasar;
  }
  try {
    const url = new URL(ke, origin);
    if (url.pathname.startsWith("//")) return dasar;
    return url.origin === dasar.origin ? url : dasar;
  } catch {
    return dasar;
  }
}
