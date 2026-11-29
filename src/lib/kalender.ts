// Logika Kalender (Fase 4 langkah 2). Murni, tanpa akses data, supaya mudah diuji.

export type StatusHari =
  | "terisi" // ada log kegiatan yang sudah terlaksana
  | "libur" // libur nasional / cuti bersama (SKB)
  | "cuti" // cuti pribadi (log libur)
  | "akhir_pekan"
  | "mendatang" // setelah hari ini
  | "di_luar_periode" // sebelum awal periode Rencana SKP
  | "belum_diisi"; // hari kerja s.d. hari ini tanpa log

export type HariLibur = { tanggal: string; nama: string; jenis: "nasional" | "cuti_bersama" };
export type LogKalender = { tanggal: string; is_holiday: boolean };

const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const dua = (x: number) => String(x).padStart(2, "0");

/** "YYYY-MM" yang sah, atau null. */
export function bacaBulan(s: string | null | undefined): { tahun: number; bulan: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(s ?? "");
  if (!m) return null;
  const tahun = Number(m[1]);
  const bulan = Number(m[2]);
  if (bulan < 1 || bulan > 12 || tahun < 2000 || tahun > 2100) return null;
  return { tahun, bulan };
}

export function geserBulan(tahun: number, bulan: number, n: number): string {
  const total = tahun * 12 + (bulan - 1) + n;
  return `${Math.floor(total / 12)}-${dua((total % 12) + 1)}`;
}

export function namaBulan(tahun: number, bulan: number): string {
  return `${BULAN[bulan - 1]} ${tahun}`;
}

/** Daftar 12 bulan untuk pemilih dropdown kalender pada tahun tertentu. */
export function daftarBulanTahun(tahun: number): { bulan: number; kode: string; nama: string }[] {
  return BULAN.map((nama, idx) => ({
    bulan: idx + 1,
    kode: `${tahun}-${dua(idx + 1)}`,
    nama,
  }));
}

/** Tanggal pertama dan terakhir bulan (ISO). */
export function rentangBulan(tahun: number, bulan: number): { mulai: string; akhir: string } {
  const akhir = new Date(Date.UTC(tahun, bulan, 0)).getUTCDate();
  return { mulai: `${tahun}-${dua(bulan)}-01`, akhir: `${tahun}-${dua(bulan)}-${dua(akhir)}` };
}

/** Sel kalender Senin–Minggu; null untuk sel kosong sebelum tanggal 1 dan sesudah akhir bulan. */
export function selBulan(tahun: number, bulan: number): (string | null)[] {
  const jumlah = new Date(Date.UTC(tahun, bulan, 0)).getUTCDate();
  const geser = (new Date(Date.UTC(tahun, bulan - 1, 1)).getUTCDay() + 6) % 7; // Senin = 0
  const sel: (string | null)[] = Array(geser).fill(null);
  for (let d = 1; d <= jumlah; d++) sel.push(`${tahun}-${dua(bulan)}-${dua(d)}`);
  while (sel.length % 7) sel.push(null);
  return sel;
}

export function akhirPekan(tanggal: string): boolean {
  const h = new Date(`${tanggal}T00:00:00Z`).getUTCDay();
  return h === 0 || h === 6;
}

/** Status satu hari. Log kegiatan yang sudah terlaksana selalu menang (termasuk di hari libur). */
export function statusHari(
  tanggal: string,
  o: { hariIni: string; mulaiPeriode: string; logs: LogKalender[]; libur?: HariLibur | null },
): StatusHari {
  const kegiatan = o.logs.filter((l) => !l.is_holiday);
  if (kegiatan.length > 0 && tanggal <= o.hariIni) return "terisi";
  if (o.libur) return "libur";
  if (o.logs.some((l) => l.is_holiday)) return "cuti";
  if (akhirPekan(tanggal)) return "akhir_pekan";
  if (tanggal > o.hariIni) return "mendatang";
  if (tanggal < o.mulaiPeriode) return "di_luar_periode";
  return "belum_diisi";
}

export type RingkasanBulan = Record<StatusHari, number>;

export function ringkasBulan(status: StatusHari[]): RingkasanBulan {
  const r: RingkasanBulan = {
    terisi: 0, libur: 0, cuti: 0, akhir_pekan: 0, mendatang: 0, di_luar_periode: 0, belum_diisi: 0,
  };
  for (const s of status) r[s] += 1;
  return r;
}

/**
 * Awal periode Rencana SKP dari teks periode dokumen (mis. "1 Januari - 31 Desember 2026"
 * atau "02 Mei 2026 s.d. 31 Desember 2026"). Bila tidak terbaca, 1 Januari tahun rencana.
 */
export function mulaiPeriodeRencana(periode: string | null | undefined, tahun: number): string {
  const awal = `${tahun}-01-01`;
  if (!periode) return awal;
  const m = /(\d{1,2})\s+([A-Za-z]+)(?:\s+(\d{4}))?/.exec(periode);
  if (!m) return awal;
  const idx = BULAN.findIndex((b) => b.toLowerCase() === m[2].toLowerCase());
  const hari = Number(m[1]);
  if (idx < 0 || hari < 1 || hari > 31) return awal;
  const th = m[3] ? Number(m[3]) : tahun;
  if (th !== tahun) return awal;
  return `${tahun}-${dua(idx + 1)}-${dua(hari)}`;
}

/** "Senin, 3 November 2026" untuk isian awal Catat. */
export function tanggalPanjang(tanggal: string): string {
  const d = new Date(`${tanggal}T00:00:00Z`);
  const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  return `${HARI[d.getUTCDay()]}, ${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
