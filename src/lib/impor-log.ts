// Impor massal log harian dari CSV (tanpa AI) atau dari entri hasil AI atas PDF e-Kinerja. Fungsi murni.
import { amankanSelCsv } from "@/lib/csv-log";
import { tebakRhk, type RhkPilihan } from "@/lib/petakan-log";

export const KOLOM_IMPOR = ["tanggal", "rhk", "aktivitas", "deskripsi", "kuantitas", "satuan", "bukti"] as const;
export type KolomImpor = (typeof KOLOM_IMPOR)[number];
export type Pemetaan = Record<KolomImpor, number>;

export const HEADER_TEMPLATE_CSV = [
  "Tanggal",
  "RHK",
  "Aktivitas",
  "Deskripsi",
  "Kuantitas",
  "Satuan",
  "Bukti",
] as const;

export const LABEL_KOLOM: Record<KolomImpor, string> = {
  tanggal: "Tanggal",
  rhk: "RHK",
  aktivitas: "Aktivitas",
  deskripsi: "Deskripsi",
  kuantitas: "Jumlah",
  satuan: "Satuan",
  bukti: "Bukti",
};

/** Batas baris per impor supaya pratinjau tetap ringan dan satu permintaan simpan tidak terlalu besar. */
export const BATAS_BARIS_IMPOR = 500;

// ---------- CSV ----------

function tebakPemisah(baris: string): string {
  const hitung = (c: string) => {
    let n = 0;
    let kutip = false;
    for (const ch of baris) {
      if (ch === '"') kutip = !kutip;
      else if (ch === c && !kutip) n++;
    }
    return n;
  };
  return [",", ";", "\t"].sort((a, b) => hitung(b) - hitung(a))[0];
}

/** Urai CSV (RFC 4180): BOM, CRLF, kutip ganda, pemisah koma/titik koma/tab. Baris kosong dibuang. */
export function uraiCsv(teks: string): string[][] {
  const t = teks.replace(/^\uFEFF/, "");
  const barisPertamaIsi =
    t.split(/\r?\n/).find((b) => b.trim().length > 0) ?? "";
  const pemisah = tebakPemisah(barisPertamaIsi);
  const baris: string[][] = [];
  let sel = "";
  let kini: string[] = [];
  let kutip = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (kutip) {
      if (ch === '"' && t[i + 1] === '"') {
        sel += '"';
        i++;
      } else if (ch === '"') kutip = false;
      else sel += ch;
    } else if (ch === '"' && sel.trim() === "") {
      sel = "";
      kutip = true;
    } else if (ch === pemisah) {
      kini.push(sel);
      sel = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && t[i + 1] === "\n") i++;
      kini.push(sel);
      baris.push(kini);
      kini = [];
      sel = "";
    } else sel += ch;
  }
  if (sel !== "" || kini.length) {
    kini.push(sel);
    baris.push(kini);
  }
  // Ekspor aplikasi menetralkan formula dengan awalan ' (mis. '-mengajar); kembalikan teks aslinya.
  return baris
    .map((b) => b.map((s) => s.trim().replace(/^'(?=[=+\-@])/, "")))
    .filter((b) => b.some((s) => s !== ""));
}

const SINONIM: Record<KolomImpor, RegExp> = {
  tanggal: /^(tanggal|tgl|date|hari\/?tanggal|waktu)$/,
  rhk: /^(rhk|kode rhk|rencana hasil kerja|rhk atasan)$/,
  aktivitas: /^(aktivitas|nama aktivitas|kegiatan|nama kegiatan|uraian kegiatan|judul)$/,
  deskripsi: /^(deskripsi|uraian|keterangan|hasil|output|deskripsi kegiatan)$/,
  kuantitas: /^(kuantitas|jumlah|volume|kuantitas output|qty)$/,
  satuan: /^(satuan|satuan output|unit)$/,
  bukti: /^(bukti|dokumen|dokumen pendukung|bukti dukung|link bukti|lampiran)$/,
};

/** Cocokkan judul kolom dengan nama yang dikenal (termasuk format ekspor CSV aplikasi). -1 bila tidak ada. */
export function tebakPemetaan(judul: string[]): Pemetaan {
  const norm = judul.map((j) => j.toLowerCase().replace(/[_*:]/g, " ").replace(/\s+/g, " ").trim());
  const hasil = {} as Pemetaan;
  for (const k of KOLOM_IMPOR) hasil[k] = norm.findIndex((j) => SINONIM[k].test(j));
  return hasil;
}

// ---------- Nilai ----------

const BULAN: Record<string, number> = {
  jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, mar: 3, maret: 3, march: 3,
  apr: 4, april: 4, mei: 5, may: 5, jun: 6, juni: 6, june: 6,
  jul: 7, juli: 7, july: 7, agu: 8, agt: 8, agustus: 8, ags: 8, aug: 8, august: 8,
  sep: 9, september: 9, okt: 10, oktober: 10, oct: 10, october: 10,
  nov: 11, nopember: 11, november: 11, des: 12, desember: 12, dec: 12, december: 12,
};

function isoSah(y: number, m: number, d: number): string | null {
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCMonth() !== m - 1) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** 2026-11-03, 2026-12-01T20:30:00Z (konversi ke WIB), 03/11/2026, 3-11-2026, 3 November 2026, Senin, 3 Nov 2026 → ISO. */
export function uraiTanggal(s: string): string | null {
  const t = s.trim().toLowerCase().replace(/^[a-z']+[,\s]+(?=\d)/, "");
  const mIsoTs = /^(\d{4})-(\d{1,2})-(\d{1,2})[t\s](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(z|[+-]\d{2}:?\d{2})$/.exec(t);
  if (mIsoTs) {
    const y = +mIsoTs[1];
    const mo = +mIsoTs[2];
    const d = +mIsoTs[3];
    const tanggal = isoSah(y, mo, d);
    if (!tanggal) return null;
    const hh = +mIsoTs[4];
    const mm = +mIsoTs[5];
    const ss = mIsoTs[6] ? +mIsoTs[6] : 0;
    if (hh > 23 || mm > 59 || ss > 59) return tanggal;
    const tz = mIsoTs[7];
    let offsetMenit = 0;
    if (tz !== "z") {
      const tanda = tz[0] === "-" ? -1 : 1;
      const bersihTz = tz.slice(1).replace(":", "");
      const tzJam = +bersihTz.slice(0, 2);
      const tzMenit = +bersihTz.slice(2, 4);
      if (tzJam > 23 || tzMenit > 59) return tanggal;
      offsetMenit = tanda * (tzJam * 60 + tzMenit);
    }
    const utcMs = Date.UTC(y, mo - 1, d, hh, mm, ss) - offsetMenit * 60_000;
    return new Date(utcMs + 7 * 3600_000).toISOString().slice(0, 10);
  }
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[t\s])/.exec(t);
  if (m) return isoSah(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t);
  if (m) return isoSah(+m[3], +m[2], +m[1]);
  m = /^(\d{1,2})\s+([a-z]+)\.?\s+(\d{4})$/.exec(t);
  if (m && BULAN[m[2]]) return isoSah(+m[3], BULAN[m[2]], +m[1]);
  return null;
}

/** "1,5" atau "1.5" → 1.5; kosong → null. */
export function uraiAngka(s: string): number | null {
  const t = s.trim().replace(/\s/g, "");
  if (!t) return null;
  const n = Number(t.replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Bukti "BAP; Presensi; https://drive…/folders/x" → nama dokumen dan tautan (folder Drive dibuang: turunan). */
export function uraiBukti(s: string): { dokumen: string[]; tautan: string | null } {
  const bagian = s.split(/[;\n]/).map((x) => x.trim()).filter(Boolean);
  const dokumen: string[] = [];
  let tautan: string | null = null;
  for (const b of bagian) {
    if (/^https?:\/\//i.test(b)) {
      if (!/\/folders\//.test(b) && !tautan && b.startsWith("https://")) tautan = b;
    } else dokumen.push(b.slice(0, 200));
  }
  return { dokumen, tautan };
}

// ---------- Entri ----------

export type EntriImpor = {
  baris: number;
  tanggal: string | null;
  tahun: number | null;
  /** RHK terpilih (dari kode atau tebakan). null: belum dipilih atau menunggu RHK. */
  rhkId: string | null;
  asalRhk: "kode" | "tebakan" | null;
  namaAktivitas: string;
  deskripsi: string;
  kuantitas: number | null;
  satuan: string | null;
  dokumenPendukung: string[];
  linkBukti: string | null;
  masalah: string[];
  libur: boolean;
};

export type MentahImpor = {
  tanggal: string;
  rhk: string;
  aktivitas: string;
  deskripsi: string;
  kuantitas: string;
  satuan: string;
  bukti: string;
};

export function barisKeMentah(b: string[], p: Pemetaan): MentahImpor {
  const ambil = (k: KolomImpor) => (p[k] >= 0 ? (b[p[k]] ?? "") : "");
  return {
    tanggal: ambil("tanggal"),
    rhk: ambil("rhk"),
    aktivitas: ambil("aktivitas"),
    deskripsi: ambil("deskripsi"),
    kuantitas: ambil("kuantitas"),
    satuan: ambil("satuan"),
    bukti: ambil("bukti"),
  };
}

/**
 * Satu baris mentah → entri siap pratinjau. RHK: kode di awal kolom RHK (U-1, T-2) dicocokkan ke Rencana SKP tahun
 * tanggalnya; tanpa kode → tebakan kata. Tahun tanpa Rencana SKP → menunggu RHK (rhkId null tanpa masalah).
 */
export function keEntri(m: MentahImpor, baris: number, rhkPerTahun: Record<number, RhkPilihan[]>): EntriImpor {
  const masalah: string[] = [];
  const tanggal = uraiTanggal(m.tanggal);
  if (!tanggal) masalah.push(m.tanggal.trim() ? `Tanggal "${m.tanggal.trim()}" tidak dikenali` : "Tanggal kosong");
  const tahun = tanggal ? Number(tanggal.slice(0, 4)) : null;
  const libur = /^hari libur$/i.test(m.rhk.trim());
  const namaAktivitas = m.aktivitas.trim().slice(0, 300);
  if (!namaAktivitas) masalah.push("Aktivitas kosong");
  const deskripsi = (m.deskripsi.trim() || namaAktivitas).slice(0, 2000);
  const { dokumen, tautan } = uraiBukti(m.bukti);
  const kuantitas = uraiAngka(m.kuantitas);
  if (m.kuantitas.trim() && kuantitas === null) masalah.push(`Jumlah "${m.kuantitas.trim()}" bukan angka`);

  const daftar = tahun ? rhkPerTahun[tahun] : undefined;
  let rhkId: string | null = null;
  let asalRhk: EntriImpor["asalRhk"] = null;
  const kode = /^\s*([UT]\s*-\s*\d+)/i.exec(m.rhk)?.[1].replace(/\s/g, "").toUpperCase();
  if (daftar?.length && !libur) {
    const cocok = kode ? daftar.find((r) => r.code.toUpperCase() === kode) : undefined;
    if (cocok) {
      rhkId = cocok.id;
      asalRhk = "kode";
    } else {
      rhkId = tebakRhk(
        { id: "", tanggal: tanggal ?? "", nama_aktivitas: namaAktivitas, deskripsi, kuantitas, satuan: m.satuan.trim() || null },
        daftar,
      );
      asalRhk = rhkId ? "tebakan" : null;
      if (kode) masalah.push(`Kode ${kode} tidak ada di Rencana SKP ${tahun}`);
    }
  }
  return {
    baris,
    tanggal,
    tahun,
    rhkId,
    asalRhk,
    namaAktivitas,
    deskripsi,
    kuantitas,
    satuan: m.satuan.trim().slice(0, 50) || null,
    dokumenPendukung: dokumen,
    linkBukti: tautan,
    masalah,
    libur,
  };
}

const STOPWORDS_AKTIVITAS = new Set([
  "dan", "yang", "untuk", "pada", "dengan", "atau", "serta", "dalam", "dari",
  "oleh", "bagi", "atas", "tentang", "melalui", "secara", "para", "ini", "itu",
]);

const STOPWORDS_PEMBEDA = new Set([
  ...STOPWORDS_AKTIVITAS,
  "di", "ke", "se", "nya",
]);

function kata(s: string): Set<string> {
  return new Set(s.toLowerCase().split(/[^a-z0-9]+/).filter((k) => k.length >= 3));
}

function tokenPembeda(s: string): Set<string> {
  const semua = s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const saring = new Set<string>();
  for (const k of semua) {
    if (!STOPWORDS_PEMBEDA.has(k)) saring.add(k);
  }
  return saring.size ? saring : new Set(semua);
}

/** Duplikat: tanggal sama dan aktivitas sama, atau ≥ 70% kata sama tanpa kata pembeda unik di kedua pihak. */
export function adaDuplikat(e: { tanggal: string | null; namaAktivitas: string }, ada: { tanggal: string; nama_aktivitas: string }[]): boolean {
  if (!e.tanggal) return false;
  const a = kata(e.namaAktivitas);
  const aPembeda = tokenPembeda(e.namaAktivitas);
  return ada.some((l) => {
    if (l.tanggal !== e.tanggal) return false;
    if (l.nama_aktivitas.trim().toLowerCase() === e.namaAktivitas.trim().toLowerCase()) return true;
    const b = kata(l.nama_aktivitas);
    if (!a.size || !b.size) return false;
    let sama = 0;
    for (const k of a) if (b.has(k)) sama++;
    if (sama / Math.max(a.size, b.size) < 0.7) return false;
    const bPembeda = tokenPembeda(l.nama_aktivitas);
    let hanyaA = 0;
    let hanyaB = 0;
    for (const k of aPembeda) if (!bPembeda.has(k)) hanyaA++;
    for (const k of bPembeda) if (!aPembeda.has(k)) hanyaB++;
    return !(hanyaA > 0 && hanyaB > 0);
  });
}

export type TemplateCsvOpsi = {
  tahun?: number;
  rhk?: readonly Pick<RhkPilihan, "code" | "short_title" | "title" | "default_satuan">[];
};

function labelRhkTemplate(
  r: Pick<RhkPilihan, "code" | "short_title" | "title"> | undefined,
  fallbackKode: string,
): string {
  if (!r) return fallbackKode;
  const ringkas = (r.short_title || r.title).trim();
  return ringkas ? `${r.code} - ${ringkas}`.slice(0, 80) : r.code;
}

/** Susun template CSV standar Impor Log (UTF-8 BOM) berisi contoh baris sesuai RHK aktif pengguna. */
export function buatTemplateCsvImpor(opsi?: TemplateCsvOpsi): string {
  const tahun = opsi?.tahun ?? new Date().getFullYear();
  const rhkPertama = opsi?.rhk?.[0];
  const rhkKedua = opsi?.rhk?.[1] ?? rhkPertama;

  const contoh: readonly (readonly [string, string, string, string, string, string, string])[] = [
    [
      `${tahun}-01-05`,
      labelRhkTemplate(rhkPertama, "U-1"),
      "Menyusun bahan paparan evaluasi triwulan",
      "Menyiapkan ringkasan capaian indikator dan kelengkapan bukti dukung sebelum rapat koordinasi.",
      "1",
      rhkPertama?.default_satuan?.trim() || "Dokumen",
      "Notula Rapat; https://drive.google.com/file/d/contoh-berkas-bukti",
    ],
    [
      `${tahun}-01-06`,
      labelRhkTemplate(rhkKedua, "T-1"),
      "Rapat koordinasi penyusunan jadwal kegiatan",
      "Menyepakati pembagian tugas tim, tenggat pengiriman laporan, dan daftar tindak lanjut.",
      "1",
      rhkKedua?.default_satuan?.trim() || "Kegiatan",
      "Daftar Hadir",
    ],
  ];

  const baris = [
    HEADER_TEMPLATE_CSV.join(","),
    ...contoh.map((kolom) => kolom.map((sel) => amankanSelCsv(sel)).join(",")),
  ];

  return `\uFEFF${baris.join("\r\n")}`;
}

/** Entri bisa disimpan: tanggal sah, aktivitas ada, bukan libur, dan RHK terpilih bila Rencana SKP tahunnya ada. */
export function siapSimpan(e: EntriImpor, rhkPerTahun: Record<number, RhkPilihan[]>): boolean {
  if (!e.tanggal || !e.namaAktivitas || e.libur) return false;
  const adaRencana = !!(e.tahun && rhkPerTahun[e.tahun]?.length);
  return adaRencana ? !!e.rhkId : true;
}
