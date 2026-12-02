// Glosarium istilah kinerja SKP & aplikasi Jejak Kinerja (data murni + fungsi saring).
import type { TagColor } from "@/components/notion/ui";

export type KategoriIstilah = "perencanaan" | "periode" | "log" | "aplikasi";

export type IstilahKinerja = {
  id: string;
  istilah: string;
  singkatan?: string;
  kategori: KategoriIstilah;
  ringkas: string;
  penjelasan: string;
  contoh: string;
  rujukan?: string;
};

export const KATEGORI_ISTILAH: { id: "semua" | KategoriIstilah; label: string }[] = [
  { id: "semua", label: "Semua" },
  { id: "perencanaan", label: "Perencanaan" },
  { id: "periode", label: "Periode & Evaluasi" },
  { id: "log", label: "Log & Bukti" },
  { id: "aplikasi", label: "Aplikasi" },
];

export const LABEL_KATEGORI_ISTILAH: Record<KategoriIstilah, string> = {
  perencanaan: "Perencanaan",
  periode: "Periode & Evaluasi",
  log: "Log & Bukti",
  aplikasi: "Aplikasi",
};

export const WARNA_KATEGORI_ISTILAH: Record<KategoriIstilah, TagColor> = {
  perencanaan: "blue",
  periode: "purple",
  log: "green",
  aplikasi: "gray",
};

export const DAFTAR_ISTILAH: IstilahKinerja[] = [
  {
    id: "skp",
    istilah: "SKP (Sasaran Kinerja Pegawai)",
    singkatan: "SKP",
    kategori: "perencanaan",
    ringkas: "Ekspektasi kinerja tahunan yang disepakati pegawai ASN dan Pejabat Penilai.",
    penjelasan:
      "Sasaran Kinerja Pegawai adalah rencana hasil kerja beserta indikator dan target yang menjadi acuan pelaksanaan serta evaluasi kinerja ASN selama satu tahun anggaran.",
    contoh: "ASN Fungsional/Pelaksana atau Dosen menyusun SKP tahun 2026 berisi tugas pokok jabatan dan penugasan tambahan dari pimpinan unit.",
    rujukan: "PermenPANRB 6/2022",
  },
  {
    id: "rencana-skp",
    istilah: "Rencana SKP",
    kategori: "perencanaan",
    ringkas: "Dokumen kontrak kerja awal tahun sebelum pencatatan log dan realisasi.",
    penjelasan:
      "Dokumen resmi yang diunduh dari portal e-Kinerja setelah disetujui atasan. Di Jejak Kinerja, Rencana SKP diimpor agar AI tahu daftar RHK, target, dan penugasan Anda.",
    contoh: "Unggah PDF Rencana SKP tahun berjalan di menu Rencana SKP → Impor untuk membentuk daftar RHK aktif.",
    rujukan: "PermenPANRB 6/2022",
  },
  {
    id: "rhk",
    istilah: "RHK (Rencana Hasil Kerja)",
    singkatan: "RHK",
    kategori: "perencanaan",
    ringkas: "Hasil kerja yang Anda janjikan di Rencana SKP (kode U untuk utama, T untuk tambahan).",
    penjelasan:
      "Butir hasil kerja spesifik yang harus dicapai pada periode penilaian. Setiap log harian yang dicatat di Jejak Kinerja ditautkan ke satu RHK agar realisasi triwulan tersusun otomatis.",
    contoh: "U-1 Layanan Analis & Tata Kelola; U-1 Pembelajaran Mata Kuliah; T-1 Tim Task Force Unit.",
    rujukan: "PermenPANRB 6/2022",
  },
  {
    id: "rhk-utama-tambahan",
    istilah: "RHK Utama & Tambahan",
    kategori: "perencanaan",
    ringkas: "Pembagian tugas inti jabatan (U-1, U-2, …) dan penugasan di luar tugas pokok (T-1, T-2, …).",
    penjelasan:
      "RHK Utama mencerminkan tugas pokok jabatan (mis. pelayanan publik, telaahan staf, pengelolaan sistem, pengajaran, atau penelitian). RHK Tambahan berasal dari penugasan insidental atau kepanitiaan berdasarkan surat tugas.",
    contoh: "Menjadi anggota tim kerja SOP, panitia pengadaan, atau tim akreditasi dicatat pada kelompok RHK Tambahan.",
  },
  {
    id: "indikator",
    istilah: "Indikator Kinerja Individu",
    singkatan: "IKI",
    kategori: "perencanaan",
    ringkas: "Ukuran keberhasilan pencapaian RHK, misalnya jumlah dokumen, layanan, pertemuan, atau SKS.",
    penjelasan:
      "Tolok ukur kuantitas, kualitas, atau waktu yang menyertai setiap RHK. Realisasi periodik harus menjawab indikator yang tercantum agar selaras saat dinilai.",
    contoh: "Indikator kuantitas: 24 dokumen telaahan per tahun atau 12 SKS per semester; indikator kualitas: sesuai SOP/standar mutu.",
  },
  {
    id: "target",
    istilah: "Target Kinerja",
    kategori: "perencanaan",
    ringkas: "Besaran atau nilai capaian yang diharapkan dari setiap indikator RHK.",
    penjelasan:
      "Angka atau kondisi akhir yang ditetapkan di awal tahun atau periode sebagai pembanding dengan realisasi yang dilaporkan pegawai.",
    contoh: "Target tahunan 24 laporan layanan atau minimal 1 laporan pengabdian kepada masyarakat per tahun.",
  },
  {
    id: "pejabat-penilai",
    istilah: "Pejabat Penilai Kinerja",
    kategori: "perencanaan",
    ringkas: "Atasan langsung yang memberikan ekspektasi dan menetapkan predikat kinerja.",
    penjelasan:
      "Atasan yang berwenang melakukan pembinaan, pemantauan bukti dukung, serta menetapkan umpan balik dan predikat kinerja pegawai. AI tidak pernah menetapkan nilai atau predikat kinerja.",
    contoh: "Kepala Bidang, Kepala Dinas/Unit Kerja, Ketua Jurusan, atau Dekan yang tercantum pada persetujuan Rencana SKP.",
    rujukan: "PermenPANRB 6/2022",
  },
  {
    id: "triwulan",
    istilah: "TW (Triwulan: TW1–TW4 & Tahunan)",
    singkatan: "TW",
    kategori: "periode",
    ringkas: "Periode pelaporan realisasi tiga bulanan: TW1 Jan–Mar, TW2 Apr–Jun, TW3 Jul–Sep, TW4 Okt–Des.",
    penjelasan:
      "Evaluasi kinerja dilakukan secara periodik per triwulan dan ditutup dengan evaluasi akhir tahunan. Di Jejak Kinerja, log harian dikelompokkan otomatis menurut tanggal kegiatannya.",
    contoh: "Log bertanggal 14 Agustus otomatis masuk ke laporan Realisasi TW3 dan ikut dihitung pada rekap Tahunan.",
    rujukan: "Panduan e-SKP",
  },
  {
    id: "realisasi",
    istilah: "Realisasi Periodik & Tahunan",
    kategori: "periode",
    ringkas: "Narasi pencapaian setiap RHK pada periode tertentu beserta sumber bukti dukungnya.",
    penjelasan:
      "Ringkasan hasil kerja aktual yang disusun dari kumpulan log harian dalam satu triwulan atau sepanjang tahun. Formatnya memuat hasil, angka capaian, rincian, dan sumber data.",
    contoh: "Telah diselesaikan 18 dokumen telaahan staf sesuai standar waktu; Sumber data: Nota Dinas & Arsip Unit (atau Berita Acara Perkuliahan untuk dosen).",
  },
  {
    id: "predikat-kinerja",
    istilah: "Predikat Kinerja & Kurva Periodik",
    kategori: "periode",
    ringkas: "Penilaian resmi akhir dari atasan berdasarkan capaian organisasi dan individu.",
    penjelasan:
      "Status evaluasi resmi seperti Sangat Baik, Baik, atau Butuh Perbaikan. Karena predikat merupakan kewenangan Pejabat Penilai, narasi draf tidak boleh mengklaim predikat tersebut secara sepihak.",
    contoh: "Hindari menulis 'kinerja sangat baik'; tulis fakta terukur seperti 'terlaksana 2 dari target 2 kegiatan'.",
    rujukan: "PermenPANRB 6/2022",
  },
  {
    id: "log-harian",
    istilah: "Log Harian",
    kategori: "log",
    ringkas: "Catatan aktivitas kerja harian bertanggal yang menjadi bahan penyusunan realisasi.",
    penjelasan:
      "Rekaman kegiatan sehari-hari lengkap dengan tanggal, RHK terkait, uraian hasil, volume, satuan, dan tautan bukti. Semakin rapi log harian dicatat, semakin mudah menyusun realisasi triwulanan.",
    contoh: "2026-09-16 · U-1 · Menyusun telaahan staf peningkatan SOP layanan · 1 Dokumen.",
  },
  {
    id: "satuan",
    istilah: "Satuan Kuantitas",
    kategori: "log",
    ringkas: "Unit pengukuran jumlah pada entri log, mis. Dokumen, Layanan, Berkas, Pertemuan, atau Kegiatan.",
    penjelasan:
      "Unit penghitungan keluaran agar log dalam satu RHK dapat dijumlahkan secara konsisten di halaman Pohon Kinerja dan Realisasi. Satuan bawaan diambil otomatis dari RHK.",
    contoh: "Penyusunan kajian memakai Dokumen; layanan administrasi memakai Layanan/Berkas; perkuliahan memakai Pertemuan.",
  },
  {
    id: "bukti-dukung",
    istilah: "Bukti Dukung (Sumber Data)",
    kategori: "log",
    ringkas: "Dokumen atau tautan nyata yang membuktikan keluaran hasil kerja benar terjadi.",
    penjelasan:
      "Arsip resmi yang mencerminkan hasil kerja seperti nota dinas, berita acara, surat tugas, tanda terima layanan, daftar hadir, notula rapat, atau sertifikat.",
    contoh: "Tanda terima layanan/nota dinas pada sistem instansi, berita acara di repositori unit, atau tautan berkas PDF di penyimpanan awan.",
  },
  {
    id: "menunggu-rhk",
    istilah: "Status Menunggu RHK",
    kategori: "log",
    ringkas: "Label log sementara ketika kegiatan dicatat sebelum Rencana SKP tahun itu diimpor.",
    penjelasan:
      "Memungkinkan Anda tetap mencatat kegiatan awal tahun walau dokumen SKP baru belum terbit. Setelah Rencana SKP tahun bersangkutan diimpor, tautkan log ke RHK melalui dialog edit atau Chat Revisi.",
    contoh: "Mencatat rapat bulan Januari sebelum SKP tahun berjalan disahkan atasan.",
  },
  {
    id: "bahasa-hasil",
    istilah: "Bahasa Hasil (Bukan Aktivitas)",
    kategori: "aplikasi",
    ringkas: "Gaya kalimat SKP yang menonjolkan produk atau pencapaian kerja, bukan proses semata.",
    penjelasan:
      "Sesuai panduan e-SKP, deskripsi kinerja menggunakan kata kerja pencapaian seperti Terlaksana, Tersusun, Termutakhirkan, atau Diselesaikan alih-alih sekadar 'mengikuti' atau 'membuat'.",
    contoh: "Alih-alih 'Mengikuti rapat SOP', tulis 'Tersusun draf pemutakhiran SOP layanan unit hasil rapat koordinasi tim'.",
    rujukan: "Panduan e-SKP",
  },
  {
    id: "ingatan-asisten",
    istilah: "Ingatan Asisten & Perintah ingat:",
    kategori: "aplikasi",
    ringkas: "Fakta tetap yang Anda simpan (nama layanan, unit kerja, mata kuliah, nomor SK) agar asisten tidak bertanya berulang.",
    penjelasan:
      "Anda dapat mengetik perintah `ingat: ...` di halaman Catat tanpa memotong kredit, atau menyetujui usulan ingatan yang muncul setelah AI merespons. Data dapat disunting kapan saja di Pengaturan → Asisten.",
    contoh: "`ingat: setiap Senin pagi saya verifikasi berkas mutasi di aplikasi kepegawaian (BKPSDM)`.",
  },
  {
    id: "kredit-ai",
    istilah: "Kredit AI",
    kategori: "aplikasi",
    ringkas: "Satuan kuota pemrosesan AI berbasis token aktual; akun baru mendapat 100 kredit gratis.",
    penjelasan:
      "Kredit hanya terpotong saat AI memproses impor Rencana SKP, menyusun draf log, merevisi log dengan AI, atau menyusun narasi realisasi. Kredit tidak hangus; membaca, mengedit manual, dan ekspor CSV tetap gratis.",
    contoh: "Satu cerita chat biasa rata-rata memakai 1–3 kredit; menyusun satu RHK tanpa log memakai 0 kredit.",
  },
  {
    id: "osdm-ekinerja",
    istilah: "OSDM / Portal e-Kinerja",
    kategori: "aplikasi",
    ringkas: "Portal resmi pelaporan kinerja ASN tempat hasil log dan realisasi disalin.",
    penjelasan:
      "Jejak Kinerja membantu menyiapkan draf log dan narasi agar rapi dan konsisten, lalu Anda menyalinnya per kolom ke portal resmi melalui fitur Salin Berurutan di halaman Log atau menu Realisasi.",
    contoh: "Gunakan tombol Salin Berurutan agar tanggal, volume, uraian, dan tautan bukti disalin cepat berurutan.",
  },
];

export function saringIstilah(
  daftar: IstilahKinerja[],
  {
    kataKunci = "",
    kategori = "semua",
  }: {
    kataKunci?: string;
    kategori?: "semua" | KategoriIstilah;
  } = {},
): IstilahKinerja[] {
  const q = kataKunci.trim().toLowerCase();
  return daftar.filter((item) => {
    if (kategori !== "semua" && item.kategori !== kategori) return false;
    if (!q) return true;
    const gabungan = [
      item.istilah,
      item.singkatan ?? "",
      item.ringkas,
      item.penjelasan,
      item.contoh,
      item.rujukan ?? "",
      LABEL_KATEGORI_ISTILAH[item.kategori],
    ]
      .join(" ")
      .toLowerCase();
    return gabungan.includes(q);
  });
}
