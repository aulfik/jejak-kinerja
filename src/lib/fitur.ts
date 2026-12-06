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
      isi: "ASN Umum: tadi pagi menyelesaikan 2 telaahan staf tata kelola layanan dan siangnya rapat koordinasi SOP.\nDosen: tadi pagi ngajar Pengantar Statistika kelas B 2 SKS pertemuan 5, lalu rapat prodi.",
    },
    sesudah: {
      label: "Draf log",
      isi: "U-1 · Menyusun telaahan staf peningkatan tata kelola layanan · 2 Dokumen · Bukti: naskah telaahan, nota dinas\nT-1 · Rapat koordinasi pemutakhiran SOP layanan unit · 1 Kegiatan · Bukti: daftar hadir, notula",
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
    sebelum: {
      label: "Log TW3 untuk U-1",
      isi: "14 log layanan analisis kebijakan dan verifikasi berkas tata kelola, total 18 dokumen selesai dan terdokumentasi di nota dinas.",
    },
    sesudah: {
      label: "Narasi realisasi",
      isi: "Telah diselesaikan 18 dokumen telaahan staf dan verifikasi layanan tata kelola unit sesuai standar waktu pelayanan, dibuktikan dengan naskah telaahan dan nota dinas tercatat.",
    },
    catatan: ["RHK tanpa log tidak memakai kredit.", "Periode berjalan menghasilkan draf sementara sampai hari ini."],
    bantuan: "05-realisasi",
  },
  {
    slug: "telegram",
    nama: "Bot Telegram",
    judul: "Catat kegiatan harian langsung dari Telegram",
    ringkasan: "Kirim pesan teks, foto, atau pesan suara dari ponsel ke bot Telegram resmi. AI menyusun draf log per RHK dan menyimpannya ke akun Jejak Kinerja Anda.",
    langkah: [
      "Buka halaman Integrasi di Jejak Kinerja dan buat kode tautan satu kali.",
      "Kirim perintah /start diikuti kode tautan ke bot Telegram resmi dalam 15 menit.",
      "Kirim cerita kegiatan lewat teks, foto, atau pesan suara, lalu periksa dan setujui draf lognya.",
    ],
    sebelum: {
      label: "Pesan suara / teks di Telegram",
      isi: "Pesan suara (0:14): Baru selesai rapat koordinasi revisi SOP layanan bersama bidang teknis, notula sudah difoto.",
    },
    sesudah: {
      label: "Draf log di akun Anda",
      isi: "U-3 · Rapat koordinasi pemutakhiran SOP bersama bidang teknis · 1 Kegiatan · Bukti: Daftar Hadir, Notula Rapat",
    },
    catatan: [
      "Bot Telegram memakai aturan anti-fabrikasi dan ingatan kerja yang sama dengan halaman Catat.",
      "Anda dapat memutus tautan bot kapan saja dari menu Integrasi.",
    ],
    bantuan: "16-integrasi-telegram-drive-mcp",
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
  {
    slug: "mcp",
    nama: "Server MCP",
    judul: "Hubungkan Jejak Kinerja ke Claude, ChatGPT, dan Cursor",
    ringkasan: "Akses RHK, cari log harian, cek hari kerja kosong, dan susun draf log langsung dari asisten AI Anda melalui protokol MCP (OAuth 2.1 atau Bearer Token).",
    langkah: [
      "Tambahkan URL Remote MCP https://jejakkinerja.id/api/mcp di klien AI Anda, atau buat token jk_mcp_ di halaman Integrasi.",
      "Masuk lewat OAuth 2.1 dan pilih cakupan izin baca saja atau tulis sesuai kebutuhan.",
      "Minta asisten AI membaca log, mengecek hari kerja kosong, atau menyusun draf sebelum Anda menyetujui penyimpanannya.",
    ],
    sebelum: {
      label: "Perintah di Claude / ChatGPT",
      isi: "Cek hari kerja Oktober 2026 yang belum ada log, lalu buatkan draf rapat revisi SOP pagi tadi tanpa langsung menyimpan.",
    },
    sesudah: {
      label: "Tindakan Server MCP",
      isi: "Memanggil cek_hari_kosong dan susun_draf_log, menemukan 2 tanggal kosong, dan menampilkan draf U-3 untuk konfirmasi Anda.",
    },
    catatan: [
      "Tersedia 14 tools: membaca data dan ekspor CSV tidak memotong kredit, sementara simpan dan ubah log wajib konfirmasiPengguna: true.",
      "Data terisolasi per akun dengan Row Level Security (RLS), dan spesifikasi teknis tersedia di /llms.txt.",
    ],
    bantuan: "16-integrasi-telegram-drive-mcp",
  },
];
