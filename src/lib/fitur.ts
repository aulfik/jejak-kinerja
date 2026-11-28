// Isi halaman produk per fitur (/fitur/[slug]). Contoh sebelum/sesudah ditulis tangan dari keluaran nyata.

export type Fitur = {
  slug: string;
  nama: string;
  judul: string;
  ringkasan: string;
  langkah: string[];
  sebelum: { label: string; isi: string };
  sesudah: { label: string; isi: string };
  catatan: string[];
  bantuan: string;
};

export const FITUR: Fitur[] = [
  {
    slug: "catat",
    nama: "Catat kegiatan",
    judul: "Ceritakan kegiatan, log SKP tersusun per RHK",
    ringkasan: "Ketik seperti mengirim pesan. AI menyusun nama aktivitas, deskripsi hasil, jumlah, satuan, dan bukti, lalu memilih RHK yang sesuai.",
    langkah: [
      "Tulis cerita, boleh beberapa kegiatan dan tanggal sekaligus.",
      "Periksa kartu draf: ubah kolom yang kurang tepat.",
      "Tekan Setujui; log tersimpan dan siap disalin ke portal.",
    ],
    sebelum: {
      label: "Cerita Anda",
      isi: "tadi pagi ngajar Pengantar Statistika kelas B 2 sks, pertemuan 5, materinya uji hipotesis. siangnya rapat prodi soal kurikulum",
    },
    sesudah: {
      label: "Draf log",
      isi: "U-1 · Melaksanakan perkuliahan Pengantar Statistika kelas B pertemuan ke-5 (uji hipotesis) · 2 SKS · Bukti: presensi, BAP\nT-1 · Mengikuti rapat program studi pembahasan kurikulum · 1 Kegiatan · Bukti: undangan, notulen",
    },
    catatan: ["AI bertanya bila informasi kurang; tidak mengarang angka atau bukti.", "Perintah ingat: menyimpan fakta yang sering dipakai, tanpa kredit."],
    bantuan: "03-mencatat-kegiatan",
  },
  {
    slug: "realisasi",
    nama: "Realisasi",
    judul: "Narasi realisasi triwulan dan tahunan dari log Anda",
    ringkasan: "Satu klik menyusun narasi untuk setiap RHK dari log pada periode itu, lengkap dengan daftar bukti yang belum ada.",
    langkah: [
      "Pilih periode: TW1–TW4 atau Tahunan.",
      "Tekan Susun dengan AI; narasi tersusun per RHK.",
      "Perbaiki lewat chat bila perlu, simpan, lalu salin ke portal.",
    ],
    sebelum: { label: "Log TW3 untuk U-1", isi: "12 log perkuliahan Pengantar Statistika dan Metodologi Penelitian, 24 pertemuan, BAP dan presensi tercatat." },
    sesudah: {
      label: "Narasi realisasi",
      isi: "Telah dilaksanakan perkuliahan Pengantar Statistika (kelas A dan B) dan Metodologi Penelitian sebanyak 24 pertemuan sesuai RPS, dibuktikan dengan BAP dan presensi perkuliahan.",
    },
    catatan: ["RHK tanpa log tidak memakai kredit.", "Periode berjalan menghasilkan draf sementara sampai hari ini."],
    bantuan: "05-realisasi",
  },
  {
    slug: "ekstensi",
    nama: "Ekstensi portal",
    judul: "Isi formulir e-Kinerja tanpa menyalin manual",
    ringkasan: "Ekstensi Chrome mengisi formulir log harian dan realisasi di portal dari data Jejak Kinerja. Anda tetap memeriksa dan menekan Simpan sendiri.",
    langkah: [
      "Masuk di ekstensi dengan akun Jejak Kinerja.",
      "Buka halaman isian di portal e-Kinerja, lalu panel Jejak Kinerja.",
      "Pilih log, isi formulir, periksa, dan simpan di portal.",
    ],
    sebelum: { label: "Tanpa ekstensi", isi: "Menyalin aktivitas, deskripsi, jumlah, dan bukti satu per satu ke setiap kolom portal." },
    sesudah: { label: "Dengan ekstensi", isi: "Kolom terisi sekali klik; log yang sudah diisi ditandai sudah di portal." },
    catatan: ["Untuk akun yang sudah membeli paket kredit.", "Tanpa ekstensi, Salin Berurutan di halaman Log tetap bisa dipakai gratis."],
    bantuan: "07-ekstensi-portal",
  },
];
