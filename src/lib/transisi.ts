import { tahunDari } from "@/lib/tahun";

// Masa pergantian tahun SKP (Desember sampai Februari): memulai SKP tahun baru sambil menutup tahun lama.
// Fungsi murni; datanya dikumpulkan Beranda.

export type MasaTransisi = { lama: number; baru: number };

/** 1 Desember tahun Y sampai akhir Februari Y+1. Di luar itu null. */
export function masaTransisi(hariIni: string): MasaTransisi | null {
  const tahun = tahunDari(hariIni);
  const bulan = Number(hariIni.slice(5, 7));
  if (bulan === 12) return { lama: tahun, baru: tahun + 1 };
  if (bulan <= 2) return { lama: tahun - 1, baru: tahun };
  return null;
}

export type LangkahTransisi = {
  kunci: string;
  judul: string;
  keterangan: string;
  /** null: langkah tanpa status (mis. unduh arsip, tidak bisa diperiksa). */
  selesai: boolean | null;
  tautan: string | null;
  label: string;
};

export type DataTransisi = {
  masa: MasaTransisi;
  adaRencanaLama: boolean;
  adaRencanaBaru: boolean;
  /** Log tahun baru yang menunggu RHK. */
  menungguBaru: number;
  /** Jumlah ingatan lama yang perlu ditinjau untuk tahun baru. */
  ingatanPerluDitinjau?: number;
  jumlahRhkLama: number;
  /** Jumlah RHK tahun lama yang sudah punya narasi realisasi, per periode. */
  realisasiTw4: number;
  realisasiTahunan: number;
};

export type KartuTransisi = { mulai: LangkahTransisi[]; tutup: LangkahTransisi[] };

/** Tautan yang memindah tahun SKP terpilih lalu membuka halaman tujuan. */
export function tautanTahun(tahun: number, ke: string): string {
  return `/tahun?tahun=${tahun}&ke=${encodeURIComponent(ke)}`;
}

/**
 * Langkah kartu "Mulai SKP baru / Tutup SKP lama". null bila kartu tidak perlu tampil: pengguna belum punya
 * Rencana SKP tahun lama (pengguna baru memakai alur impor biasa), atau semua langkah sudah selesai.
 */
export function susunKartuTransisi(d: DataTransisi): KartuTransisi | null {
  if (!d.adaRencanaLama) return null;
  const { lama, baru } = d.masa;

  const mulai: LangkahTransisi[] = [
    {
      kunci: "impor",
      judul: `Masukkan Rencana SKP ${baru}`,
      keterangan: d.adaRencanaBaru
        ? `Rencana SKP ${baru} sudah dimasukkan. RHK ${baru} baru; RHK ${lama} tidak dibawa.`
        : `Setelah disetujui atasan. Sampai saat itu kegiatan ${baru} tetap bisa dicatat dan disimpan sebagai menunggu RHK.`,
      selesai: d.adaRencanaBaru,
      tautan: d.adaRencanaBaru ? null : "/rencana/impor",
      label: "Masukkan Rencana SKP",
    },
    {
      kunci: "petakan",
      judul: "Pilih RHK untuk log yang menunggu",
      keterangan: !d.adaRencanaBaru
        ? d.menungguBaru
          ? `${d.menungguBaru} log ${baru} menunggu RHK. Bisa dipilihkan setelah Rencana SKP ${baru} dimasukkan.`
          : `Bisa dilakukan setelah Rencana SKP ${baru} dimasukkan.`
        : d.menungguBaru
          ? `${d.menungguBaru} log ${baru} masih menunggu RHK. AI bisa mengusulkan RHK-nya; Anda yang menerapkan.`
          : `Tidak ada log ${baru} yang menunggu RHK.`,
      selesai: d.adaRencanaBaru && d.menungguBaru === 0,
      tautan: d.adaRencanaBaru && d.menungguBaru > 0 ? `/log/petakan?tahun=${baru}` : null,
      label: "Petakan log",
    },
    ...(d.adaRencanaBaru && (d.ingatanPerluDitinjau ?? 0) > 0
      ? [
          {
            kunci: "tinjau-ingatan",
            judul: `Tinjau ingatan untuk ${baru}`,
            keterangan: `${d.ingatanPerluDitinjau} butir ingatan menyebut kode RHK, semester, atau tahun sebelumnya.`,
            selesai: false,
            tautan: "/pengaturan/asisten#tinjau-ingatan",
            label: "Tinjau ingatan",
          } satisfies LangkahTransisi,
        ]
      : []),
  ];

  const langkahRealisasi = (periode: "TW4" | "Tahunan", ada: number): LangkahTransisi => {
    const selesai = d.jumlahRhkLama > 0 && ada >= d.jumlahRhkLama;
    return {
      kunci: `realisasi-${periode}`,
      judul: `Realisasi ${periode === "TW4" ? "Triwulan IV" : "Tahunan"} ${lama}`,
      keterangan: selesai
        ? `Semua ${d.jumlahRhkLama} RHK sudah ada narasinya.`
        : `${ada} dari ${d.jumlahRhkLama} RHK sudah ada narasinya.`,
      selesai,
      tautan: selesai ? null : tautanTahun(lama, `/realisasi?periode=${periode}`),
      label: "Susun realisasi",
    };
  };

  const tutup: LangkahTransisi[] = [
    langkahRealisasi("TW4", d.realisasiTw4),
    langkahRealisasi("Tahunan", d.realisasiTahunan),
    {
      kunci: "arsip",
      judul: `Simpan arsip log ${lama}`,
      keterangan: `Unduh CSV seluruh log ${lama}. Data ${lama} tetap bisa dibuka lewat pemilih tahun.`,
      selesai: null,
      tautan: `/api/log/ekspor?tahun=${lama}`,
      label: "Unduh CSV",
    },
    {
      kunci: "arsip-pdf",
      judul: `Unduh laporan tahunan ${lama}`,
      keterangan: `Dokumen PDF berisi ringkasan RHK, realisasi periodik, dan seluruh log ${lama}.`,
      selesai: null,
      tautan: `/api/arsip?tahun=${lama}&format=pdf`,
      label: "Unduh Arsip PDF",
    },
  ];

  const semuaSelesai = [...mulai, ...tutup].every((l) => l.selesai !== false);
  return semuaSelesai ? null : { mulai, tutup };
}
