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
  const kandidat = `${tahun}-${dua(idx + 1)}-${dua(hari)}`;
  return bacaTanggal(kandidat) ?? awal;
}

/** "Senin, 3 November 2026" untuk isian awal Catat. */
export function tanggalPanjang(tanggal: string): string {
  const d = new Date(`${tanggal}T00:00:00Z`);
  const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  return `${HARI[d.getUTCDay()]}, ${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

const HARI_SINGKAT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const BULAN_SINGKAT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "Sen 14 Des" untuk label chip ringkas. */
export function tanggalSingkat(tanggal: string): string {
  const d = new Date(`${tanggal}T00:00:00Z`);
  return `${HARI_SINGKAT[d.getUTCDay()]} ${d.getUTCDate()} ${BULAN_SINGKAT[d.getUTCMonth()]}`;
}

/** Validasi tanggal ISO "YYYY-MM-DD" terhadap kalender nyata, atau null. */
export function bacaTanggal(s: string | null | undefined): string | null {
  const bersih = s?.trim() ?? "";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(bersih);
  if (!m) return null;
  const tahun = Number(m[1]);
  const bulan = Number(m[2]);
  const hari = Number(m[3]);
  if (tahun < 2000 || tahun > 2100 || bulan < 1 || bulan > 12 || hari < 1 || hari > 31) {
    return null;
  }
  const d = new Date(Date.UTC(tahun, bulan - 1, hari));
  if (d.getUTCFullYear() !== tahun || d.getUTCMonth() !== bulan - 1 || d.getUTCDate() !== hari) {
    return null;
  }
  return bersih;
}

function geserTanggalIso(tanggal: string, deltaHari: number): string {
  const d = new Date(`${tanggal}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaHari);
  return d.toISOString().slice(0, 10);
}

/** Senin–Minggu (ISO week) yang memuat `hariIni`. */
export function rentangMingguIni(hariIni: string): { mulai: string; akhir: string; tanggal: string[] } {
  const d = new Date(`${hariIni}T00:00:00Z`);
  const geser = (d.getUTCDay() + 6) % 7; // Senin = 0
  const tanggal: string[] = [];
  for (let i = 0; i < 7; i++) {
    tanggal.push(geserTanggalIso(hariIni, i - geser));
  }
  return { mulai: tanggal[0], akhir: tanggal[6], tanggal };
}

function kelompokkanKalender(logs: LogKalender[], libur: HariLibur[]) {
  const logPer = new Map<string, LogKalender[]>();
  for (const l of logs) {
    const arr = logPer.get(l.tanggal);
    if (arr) arr.push(l);
    else logPer.set(l.tanggal, [l]);
  }
  const liburPer = new Map(libur.map((l) => [l.tanggal, l]));
  return { logPer, liburPer };
}

/** Daftar tanggal hari kerja berstatus "belum_diisi" pada rentang [mulai, akhir] inklusif (maks 370 hari). */
export function daftarHariKerjaKosongRentang(o: {
  mulai: string;
  akhir: string;
  hariIni: string;
  mulaiPeriode: string;
  logs: LogKalender[];
  libur: HariLibur[];
}): string[] {
  if (!o.mulai || !o.akhir || o.mulai > o.akhir) return [];
  const { logPer, liburPer } = kelompokkanKalender(o.logs, o.libur);
  const kosong: string[] = [];
  let cursor = o.mulai;
  for (let i = 0; i < 370 && cursor <= o.akhir; i++) {
    const st = statusHari(cursor, {
      hariIni: o.hariIni,
      mulaiPeriode: o.mulaiPeriode,
      logs: logPer.get(cursor) ?? [],
      libur: liburPer.get(cursor) ?? null,
    });
    if (st === "belum_diisi") kosong.push(cursor);
    cursor = geserTanggalIso(cursor, 1);
  }
  return kosong;
}

export interface HariMinggu {
  tanggal: string;
  status: StatusHari;
  jumlahLog: number;
  namaLibur: string | null;
}

export interface RingkasanMingguIni {
  mulai: string;
  akhir: string;
  hari: HariMinggu[];
  kosong: string[];
  terisi: number;
  libur: number;
  cuti: number;
  totalHariKerjaSampaiHariIni: number;
}

/** Ringkasan kelengkapan hari kerja Senin–Minggu yang memuat `hariIni`. */
export function ringkasHariKerjaMingguIni(o: {
  hariIni: string;
  mulaiPeriode: string;
  logs: LogKalender[];
  libur: HariLibur[];
  sertakanHariIni?: boolean;
}): RingkasanMingguIni {
  const minggu = rentangMingguIni(o.hariIni);
  const sertakanHariIni = o.sertakanHariIni !== false;
  const { logPer, liburPer } = kelompokkanKalender(o.logs, o.libur);

  const hari: HariMinggu[] = [];
  const kosong: string[] = [];
  let terisi = 0;
  let libur = 0;
  let cuti = 0;

  for (const t of minggu.tanggal) {
    const logsT = logPer.get(t) ?? [];
    const liburT = liburPer.get(t) ?? null;
    const st = statusHari(t, {
      hariIni: o.hariIni,
      mulaiPeriode: o.mulaiPeriode,
      logs: logsT,
      libur: liburT,
    });
    const jumlahLog = logsT.filter((l) => !l.is_holiday).length;
    hari.push({
      tanggal: t,
      status: st,
      jumlahLog,
      namaLibur: liburT?.nama ?? null,
    });
    if (st === "belum_diisi") {
      if (sertakanHariIni || t !== o.hariIni) kosong.push(t);
    } else if (st === "terisi") terisi += 1;
    else if (st === "libur") libur += 1;
    else if (st === "cuti") cuti += 1;
  }

  return {
    mulai: minggu.mulai,
    akhir: minggu.akhir,
    hari,
    kosong,
    terisi,
    libur,
    cuti,
    totalHariKerjaSampaiHariIni: terisi + kosong.length,
  };
}

export function pesanBannerMingguKosong(kosong: string[]): string | null {
  if (kosong.length === 0) return null;
  return `Minggu ini ${kosong.length} hari kerja belum ada log`;
}
