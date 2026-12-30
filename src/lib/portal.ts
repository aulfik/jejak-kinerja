/** True bila dokumen rencana BKN menandai instansi memakai modul Progress Harian (is_kinerja_harian == "1"). */
export function kinerjaHarianAktif(dokumen: unknown): boolean {
  if (!dokumen || typeof dokumen !== "object") return false;
  const nilai = (dokumen as Record<string, unknown>).isKinerjaHarian;
  return nilai === "1" || nilai === 1 || nilai === true;
}

/** Portal SKP yang didukung Jejak Kinerja. */
export type JenisPortal = "osdm" | "bkn";

/** Portal SKP tempat log disalin (OSDM Kemdiktisaintek). Sama dengan sasaran ekstensi (scripts/bangun-ekstensi.cjs). */
export const URL_PORTAL = process.env.NEXT_PUBLIC_URL_PORTAL || "https://osdm.kemdiktisaintek.go.id/skp/";
export const URL_PORTAL_BKN = "https://kinerja.bkn.go.id/";
export const NAMA_PORTAL = "OSDM";
export const URL_EKSTENSI = process.env.NEXT_PUBLIC_URL_EKSTENSI?.trim() || "";

export type JenisBidangPortal =
  | "tanggal"
  | "aktivitas"
  | "deskripsi"
  | "kuantitas"
  | "satuan"
  | "bukti"
  | "realisasi"
  | "indikator"
  | "umum";

export const BATAS_KARAKTER_PORTAL: Record<JenisBidangPortal, number> = {
  tanggal: 20,
  aktivitas: 255,
  deskripsi: 2000,
  kuantitas: 20,
  satuan: 100,
  bukti: 500,
  realisasi: 2000,
  indikator: 500,
  umum: 2000,
};

/** Batas karakter modal e-Kinerja BKN sesuai inspeksi UI & bundle publik app.js (30 Desember 2026). */
export const BATAS_KARAKTER_PORTAL_BKN = {
  realisasi: 45,
  sumberData: 255,
  rencanaAksi: 255,
  targetRencanaAksi: 255,
  namaBuktiDukung: 255,
  urlBuktiDukung: 600,
} as const;

export const BATAS_KARAKTER_PER_PORTAL = {
  osdm: BATAS_KARAKTER_PORTAL,
  bkn: BATAS_KARAKTER_PORTAL_BKN,
} as const;

export type HasilNormalisasiUrlBkn =
  | { ok: true; url: string; dilengkapi: boolean }
  | { ok: false; pesan: string };

const POLA_SKEMA_URL = /^[a-z][a-z0-9+.-]*:\/\//i;
const POLA_DOMAIN_BKN = /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}([\/?#:][^\s]*)?$/i;

/**
 * Menormalisasi tautan Bukti Dukung untuk e-Kinerja BKN (selaras dengan modul 8564 di app.js BKN):
 * menambahkan awalan `https://` pada domain valid tanpa skema, menolak skema selain `http(s):`,
 * dan membatasi panjang maksimal 600 karakter.
 */
export function normalisasiUrlBkn(raw: string | null | undefined): HasilNormalisasiUrlBkn {
  const trim = (raw ?? "").trim();
  if (!trim) {
    return { ok: false, pesan: "Isi dengan alamat link yang diawali https://, contoh: https://drive.google.com/..." };
  }
  const dilengkapi = !POLA_SKEMA_URL.test(trim) && POLA_DOMAIN_BKN.test(trim);
  const kandidat = dilengkapi ? `https://${trim}` : trim;
  if (kandidat.length > BATAS_KARAKTER_PORTAL_BKN.urlBuktiDukung) {
    return {
      ok: false,
      pesan: `Panjang tautan (${kandidat.length} karakter) melebihi batas e-Kinerja BKN (${BATAS_KARAKTER_PORTAL_BKN.urlBuktiDukung} karakter).`,
    };
  }
  if (!/^https?:\/\/[^\s]+$/i.test(kandidat)) {
    return { ok: false, pesan: "Tautan Bukti Dukung harus diawali http:// atau https:// dan tanpa spasi." };
  }
  try {
    const parsed = new URL(kandidat);
    if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || !parsed.hostname) {
      return { ok: false, pesan: "Tautan Bukti Dukung tidak valid." };
    }
    return { ok: true, url: kandidat, dilengkapi };
  } catch {
    return { ok: false, pesan: "Tautan Bukti Dukung tidak valid." };
  }
}

export type KodePeringatanPortal =
  | "wajib_kosong"
  | "huruf_besar_semua"
  | "melebihi_panjang"
  | "karakter_khusus"
  | "format_tidak_sesuai";

export interface PeringatanFormatPortal {
  kode: KodePeringatanPortal;
  tingkat: "kritis" | "peringatan";
  bidang?: string;
  pesan: string;
}

export interface HasilPeriksaFormatPortal {
  sesuai: boolean;
  peringatan: PeringatanFormatPortal[];
  jumlahKritis: number;
  jumlahPeringatan: number;
}

const POLA_KONTROL_ZEROWIDTH = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200D\uFEFF]/;
const POLA_EMOJI_PIKTOGRAF = /\p{Extended_Pictographic}/u;
const POLA_TAG_HTML = /<\/?[a-z][^>]*>/i;

/** Mengembalikan true jika teks didominasi huruf kapital semua (mengabaikan singkatan pendek dan URL). */
export function adalahHurufBesarSemua(teks: string): boolean {
  const tanpaUrl = String(teks || "").replace(/https?:\/\/\S+/gi, "");
  const huruf = tanpaUrl.match(/\p{L}/gu);
  if (!huruf || huruf.length < 6) return false;

  const kata = tanpaUrl.match(/\p{L}+/gu) ?? [];
  const adaKataPanjang = kata.some((k) => k.length >= 5);
  if (huruf.length < 10 && !adaKataPanjang) return false;

  let besar = 0;
  let kecil = 0;
  for (const ch of huruf) {
    if (/\p{Lu}/u.test(ch)) besar += 1;
    else if (/\p{Ll}/u.test(ch)) kecil += 1;
  }

  return kecil === 0 || (huruf.length >= 10 && besar / huruf.length >= 0.9);
}

/** Memeriksa kesesuaian format satu nilai bidang sebelum disalin atau diisi ke formulir portal OSDM. */
export function periksaFormatBidangPortal(
  nilai: string | null | undefined,
  opsi?: {
    jenis?: JenisBidangPortal;
    wajib?: boolean;
    batasMaks?: number;
    labelBidang?: string;
  },
): HasilPeriksaFormatPortal {
  const jenis: JenisBidangPortal = opsi?.jenis ?? "umum";
  const label = opsi?.labelBidang;
  const trim = (nilai ?? "").trim();
  const batasMaks = opsi?.batasMaks ?? BATAS_KARAKTER_PORTAL[jenis];
  const peringatan: PeringatanFormatPortal[] = [];

  if (opsi?.wajib && (!trim || trim === "-")) {
    peringatan.push({
      kode: "wajib_kosong",
      tingkat: "kritis",
      ...(label ? { bidang: label } : {}),
      pesan: label ? `${label} wajib diisi di formulir portal.` : "Bidang ini wajib diisi di formulir portal.",
    });
  }

  if (trim.length > batasMaks) {
    peringatan.push({
      kode: "melebihi_panjang",
      tingkat: "kritis",
      ...(label ? { bidang: label } : {}),
      pesan: `Panjang teks (${trim.length} karakter) melebihi batas portal (${batasMaks} karakter).`,
    });
  }

  if (trim && jenis !== "tanggal" && jenis !== "kuantitas" && adalahHurufBesarSemua(trim)) {
    peringatan.push({
      kode: "huruf_besar_semua",
      tingkat: "peringatan",
      ...(label ? { bidang: label } : {}),
      pesan: "Teks memakai huruf kapital semua; sebagian form portal dapat menolak atau gagal menyalin format ini.",
    });
  }

  if (trim) {
    const teksUjiKhusus = jenis === "bukti" ? trim.replace(/https?:\/\/\S+/gi, "") : trim;
    const masalahKhusus: string[] = [];
    if (POLA_KONTROL_ZEROWIDTH.test(trim)) masalahKhusus.push("karakter tersembunyi/kontrol");
    if (POLA_EMOJI_PIKTOGRAF.test(teksUjiKhusus)) masalahKhusus.push("emoji/simbol gambar");
    if (trim.includes("⚠")) masalahKhusus.push("tanda ⚠");
    if (POLA_TAG_HTML.test(teksUjiKhusus)) masalahKhusus.push("tag HTML mentah");

    if (masalahKhusus.length > 0) {
      peringatan.push({
        kode: "karakter_khusus",
        tingkat: "peringatan",
        ...(label ? { bidang: label } : {}),
        pesan: `Memuat karakter khusus (${masalahKhusus.join(", ")}) yang berisiko terpotong atau ditolak form portal.`,
      });
    }
  }

  if (trim && jenis === "tanggal" && !/^\d{4}-\d{2}-\d{2}$/.test(trim)) {
    peringatan.push({
      kode: "format_tidak_sesuai",
      tingkat: "peringatan",
      ...(label ? { bidang: label } : {}),
      pesan: "Format tanggal sebaiknya YYYY-MM-DD agar cocok dengan input tanggal portal.",
    });
  }

  if (trim && jenis === "kuantitas") {
    const angka = Number(trim.replace(",", "."));
    if (!Number.isFinite(angka) || angka <= 0) {
      peringatan.push({
        kode: "format_tidak_sesuai",
        tingkat: "peringatan",
        ...(label ? { bidang: label } : {}),
        pesan: "Kuantitas di formulir portal harus berupa angka lebih dari 0.",
      });
    }
  }

  const jumlahKritis = peringatan.filter((p) => p.tingkat === "kritis").length;
  const jumlahPeringatan = peringatan.filter((p) => p.tingkat === "peringatan").length;

  return {
    sesuai: peringatan.length === 0,
    peringatan,
    jumlahKritis,
    jumlahPeringatan,
  };
}

/** Memeriksa kelengkapan dan kesesuaian format seluruh bidang log harian sebelum disalin ke portal OSDM. */
export function periksaFormatLogPortal(log: {
  tanggal?: string | null;
  nama_aktivitas?: string | null;
  deskripsi?: string | null;
  indikator_teks?: string | null;
  rhk_id?: string | null;
  menunggu_rhk?: boolean;
  kuantitas?: number | null;
  satuan?: string | null;
  bukti?: string | null;
  is_holiday?: boolean;
}): HasilPeriksaFormatPortal {
  const gabungan: PeringatanFormatPortal[] = [];

  const kumpulkan = (hasil: HasilPeriksaFormatPortal) => {
    gabungan.push(...hasil.peringatan);
  };

  kumpulkan(periksaFormatBidangPortal(log.tanggal, { jenis: "tanggal", wajib: true, labelBidang: "Tanggal" }));

  if (log.is_holiday) {
    kumpulkan(periksaFormatBidangPortal(log.nama_aktivitas, { jenis: "aktivitas", wajib: true, labelBidang: "Keterangan" }));
  } else {
    kumpulkan(periksaFormatBidangPortal(log.nama_aktivitas, { jenis: "aktivitas", wajib: true, labelBidang: "Aktivitas" }));
    kumpulkan(periksaFormatBidangPortal(log.deskripsi, { jenis: "deskripsi", wajib: true, labelBidang: "Deskripsi" }));
    kumpulkan(
      periksaFormatBidangPortal(log.kuantitas == null ? "" : String(log.kuantitas), {
        jenis: "kuantitas",
        wajib: true,
        labelBidang: "Kuantitas",
      }),
    );
    kumpulkan(periksaFormatBidangPortal(log.satuan, { jenis: "satuan", wajib: true, labelBidang: "Satuan" }));

    if (!log.rhk_id || log.menunggu_rhk) {
      gabungan.push({
        kode: "wajib_kosong",
        tingkat: "kritis",
        bidang: "RHK",
        pesan: "RHK wajib dipilih di formulir portal; log ini masih menunggu pemetaan RHK.",
      });
    }

    if (log.indikator_teks?.trim()) {
      kumpulkan(periksaFormatBidangPortal(log.indikator_teks, { jenis: "indikator", labelBidang: "Output SKP" }));
    }

    if (log.bukti?.trim()) {
      kumpulkan(periksaFormatBidangPortal(log.bukti, { jenis: "bukti", labelBidang: "Bukti Dukung" }));
    }
  }

  const jumlahKritis = gabungan.filter((p) => p.tingkat === "kritis").length;
  const jumlahPeringatan = gabungan.filter((p) => p.tingkat === "peringatan").length;

  return {
    sesuai: gabungan.length === 0,
    peringatan: gabungan,
    jumlahKritis,
    jumlahPeringatan,
  };
}

/**
 * Memeriksa kesesuaian format isian modal e-Kinerja BKN.
 * Untuk SKP Kualitatif, `targetTeks` dan `perspektif` sengaja tidak diwajibkan (Buku Panduan BKN Bab 3.2).
 */
export function periksaFormatBkn(masukan: {
  pendekatan?: "Kuantitatif" | "Kualitatif" | string | null;
  realisasi?: string | null;
  sumberData?: string | null;
  rencanaAksi?: string | null;
  targetRencanaAksi?: string | null;
  namaBuktiDukung?: string | null;
  urlBuktiDukung?: string | null;
  targetTeks?: string | null;
  perspektif?: string | null;
  wajibRealisasi?: boolean;
  wajibBuktiDukung?: boolean;
}): HasilPeriksaFormatPortal {
  const peringatan: PeringatanFormatPortal[] = [];
  const kumpulkan = (hasil: HasilPeriksaFormatPortal) => {
    peringatan.push(...hasil.peringatan);
  };

  if (masukan.realisasi !== undefined) {
    const teks = (masukan.realisasi ?? "").trim();
    kumpulkan(
      periksaFormatBidangPortal(masukan.realisasi, {
        jenis: "realisasi",
        wajib: Boolean(masukan.wajibRealisasi),
        batasMaks: BATAS_KARAKTER_PORTAL_BKN.realisasi,
        labelBidang: "Realisasi",
      }),
    );
    if (teks && /[\r\n]/.test(masukan.realisasi ?? "")) {
      peringatan.push({
        kode: "format_tidak_sesuai",
        tingkat: "peringatan",
        bidang: "Realisasi",
        pesan: "Realisasi e-Kinerja BKN berupa input satu baris tanpa baris baru.",
      });
    }
    if (teks && /\bberdasarkan\b/i.test(teks)) {
      peringatan.push({
        kode: "format_tidak_sesuai",
        tingkat: "peringatan",
        bidang: "Realisasi",
        pesan: "Hindari kata 'berdasarkan' di kolom Realisasi karena portal menggabungkannya dengan Sumber Data.",
      });
    }
  }

  if (masukan.sumberData !== undefined) {
    kumpulkan(
      periksaFormatBidangPortal(masukan.sumberData, {
        jenis: "umum",
        batasMaks: BATAS_KARAKTER_PORTAL_BKN.sumberData,
        labelBidang: "Sumber Data",
      }),
    );
  }

  if (masukan.rencanaAksi !== undefined) {
    kumpulkan(
      periksaFormatBidangPortal(masukan.rencanaAksi, {
        jenis: "umum",
        wajib: true,
        batasMaks: BATAS_KARAKTER_PORTAL_BKN.rencanaAksi,
        labelBidang: "Rencana Aksi",
      }),
    );
  }

  if (masukan.targetRencanaAksi !== undefined) {
    kumpulkan(
      periksaFormatBidangPortal(masukan.targetRencanaAksi, {
        jenis: "umum",
        batasMaks: BATAS_KARAKTER_PORTAL_BKN.targetRencanaAksi,
        labelBidang: "Target Rencana Aksi",
      }),
    );
  }

  if (masukan.namaBuktiDukung !== undefined) {
    kumpulkan(
      periksaFormatBidangPortal(masukan.namaBuktiDukung, {
        jenis: "umum",
        wajib: Boolean(masukan.wajibBuktiDukung),
        batasMaks: BATAS_KARAKTER_PORTAL_BKN.namaBuktiDukung,
        labelBidang: "Nama Bukti Dukung",
      }),
    );
  }

  if (masukan.urlBuktiDukung !== undefined) {
    const rawUrl = (masukan.urlBuktiDukung ?? "").trim();
    if (rawUrl || masukan.wajibBuktiDukung) {
      const hasilUrl = normalisasiUrlBkn(rawUrl);
      if (!hasilUrl.ok) {
        peringatan.push({
          kode: rawUrl ? "format_tidak_sesuai" : "wajib_kosong",
          tingkat: "kritis",
          bidang: "URL Bukti Dukung",
          pesan: hasilUrl.pesan,
        });
      }
    }
  }

  const jumlahKritis = peringatan.filter((p) => p.tingkat === "kritis").length;
  const jumlahPeringatan = peringatan.filter((p) => p.tingkat === "peringatan").length;

  return {
    sesuai: peringatan.length === 0,
    peringatan,
    jumlahKritis,
    jumlahPeringatan,
  };
}
