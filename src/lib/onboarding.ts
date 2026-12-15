// Onboarding: tur aplikasi, kiat per halaman, dan daftar periksa "Mulai memakai". Fungsi murni.

export const KUNCI_ONBOARDING = [
  "tur",
  "kiat:catat",
  "kiat:log",
  "kiat:realisasi",
  "salin",
  "daftar_tutup",
  "pengingat_telegram_nonaktif",
] as const;
export type KunciOnboarding = (typeof KUNCI_ONBOARDING)[number];
export type StatusOnboarding = Partial<Record<KunciOnboarding, boolean>>;

export function rapikanOnboarding(nilai: unknown): StatusOnboarding {
  const hasil: StatusOnboarding = {};
  if (nilai && typeof nilai === "object") {
    for (const k of KUNCI_ONBOARDING) if ((nilai as Record<string, unknown>)[k] === true) hasil[k] = true;
  }
  return hasil;
}

export function pengingatTelegramAktif(onboarding: unknown): boolean {
  return !rapikanOnboarding(onboarding).pengingat_telegram_nonaktif;
}

export type LangkahMulai = { kunci: string; judul: string; keterangan: string; selesai: boolean; tautan: string; label: string };

/** Daftar periksa dihitung dari data; null bila semua selesai atau pengguna menutupnya. */
export function susunDaftarMulai(d: {
  adaRencana: boolean;
  jumlahLog: number;
  pernahSalin: boolean;
  adaRealisasi: boolean;
  status: StatusOnboarding;
}): LangkahMulai[] | null {
  if (d.status.daftar_tutup) return null;
  const langkah: LangkahMulai[] = [
    {
      kunci: "rencana",
      judul: "Masukkan Rencana SKP",
      keterangan: "Unggah PDF dari e-Kinerja atau tempel teksnya.",
      selesai: d.adaRencana,
      tautan: "/rencana/impor",
      label: "Masukkan",
    },
    {
      kunci: "catat",
      judul: "Catat dan setujui kegiatan pertama",
      keterangan: "Ceritakan kegiatan dengan bahasa sehari-hari, lalu setujui drafnya.",
      selesai: d.jumlahLog > 0,
      tautan: "/catat",
      label: "Catat",
    },
    {
      kunci: "salin",
      judul: "Salin log ke portal e-Kinerja",
      keterangan: "Buka Salin Berurutan di Log Harian untuk menyalin kolom demi kolom.",
      selesai: d.pernahSalin,
      tautan: "/log",
      label: "Buka Log Harian",
    },
    {
      kunci: "realisasi",
      judul: "Susun realisasi",
      keterangan: "Narasi per RHK disusun dari log triwulan ini.",
      selesai: d.adaRealisasi,
      tautan: "/realisasi",
      label: "Buka Realisasi",
    },
  ];
  return langkah.every((l) => l.selesai) ? null : langkah;
}

/** Penjelasan istilah untuk komponen Istilah (di sini, bukan di modul "use client", supaya terbaca di server). */
export const ARTI_ISTILAH = {
  RHK: "Rencana Hasil Kerja: hasil kerja yang Anda janjikan di Rencana SKP. U = utama, T = tambahan.",
  TW: "Triwulan: TW1 Jan–Mar, TW2 Apr–Jun, TW3 Jul–Sep, TW4 Okt–Des. Realisasi disusun per triwulan dan tahunan.",
  indikator: "Ukuran keberhasilan RHK beserta targetnya, mis. 12 dokumen kajian atau 12 SKS per semester.",
  satuan: "Satuan jumlah di log, mis. Dokumen, Layanan, Pertemuan, Kegiatan. Satuan bawaan diambil dari RHK.",
} as const;
