const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

/** "2026-12-30" -> "30 Desember 2026". */
export function formatTanggal(iso: string): string {
  const [tahun, bulan, hari] = iso.split("-").map(Number);
  if (!tahun || !bulan || !hari) return iso;
  return `${hari} ${BULAN[bulan - 1]} ${tahun}`;
}

export function waktuBaca(teks: string): number {
  const kata = teks.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(kata / 200));
}
