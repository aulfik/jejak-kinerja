---
judul: Log Harian dan Salin Berurutan
ringkasan: Kelola daftar dan kalender log, sunting Output SKP dan tautan Drive, serta salin ke portal.
---
Halaman **Log Harian** menjadi pusat pemeriksaan seluruh catatan kerja dan cuti sebelum dipindahkan ke portal e-Kinerja BKN atau OSDM Kemdiktisaintek. Mengakses, menyaring, mengubah, maupun mengekspor data di halaman ini **tidak memakai kredit**.

![Daftar Log Harian dengan tab triwulan, pencarian, dan pemeriksaan kualitas](/bantuan/log-harian.webp "Tampilan Daftar Log Harian lengkap dengan filter RHK/bulan/status, penanda duplikat, dan tombol Salin Berurutan.")

## Tampilan Daftar dan pemeriksaan kualitas

Di tab **Daftar**, Anda dapat meninjau log per periode **TW1** sampai **TW4** serta memastikan kebersihan data sebelum pelaporan periodik:

- **Cari dan saring**: cari berdasarkan judul, deskripsi, tanggal, atau teks **Output SKP**, lalu saring berdasarkan RHK, bulan, urutan (`Terbaru dulu`, `Terlama dulu`, `Per RHK`), atau kategori (`Utama`, `Tambahan`, `Terjadwal`, `Libur`, `Menunggu RHK`, `Duplikat`, `Tanpa Bukti`).
- **Pemeriksaan kualitas log**: banner di bagian atas otomatis menghitung log yang terindikasi **kemungkinan duplikat** dan log terlaksana yang **belum memiliki bukti dukung**, disertai tautan saringan cepat.
- **Tombol Salin per bidang**: setiap baris `Tanggal`, `Aktivitas`, `Deskripsi`, `Kuantitas`, `Satuan`, dan `Bukti Dukung` memiliki tombol **Salin** terpisah.
- **Ekspor CSV**: klik **Ekspor CSV** untuk mengunduh log periode aktif dalam format CSV (UTF-8 BOM, siap dibuka di Excel), termasuk kolom `RHK` dan `Output SKP`.

## Mengubah log, Output SKP, dan tautan Google Drive

Klik **Ubah** pada salah satu kartu log untuk membuka dialog **Ubah Log Kegiatan**.

![Dialog Ubah Log Kegiatan menampilkan bidang Output SKP dan Tautan Bukti Drive](/bantuan/log-edit-modal.webp "Dialog Ubah Log Kegiatan memuat pilihan RHK, Output / Indikator SKP dengan saran otomatis, kuantitas, satuan, serta tautan Google Drive.")

1. Sesuaikan **Tanggal** atau centang **Hari Libur / Cuti Bersama** bila log merupakan cuti pribadi.
2. Pilih **Rencana Hasil Kerja (RHK)** yang tepat.
3. Isi atau pilih **Output / Indikator SKP (opsional)**; daftar saran otomatis mengikuti butir indikator milik RHK yang dipilih.
4. Perbarui **Nama Aktivitas**, **Deskripsi Rincian Kegiatan**, **Kuantitas / Volume**, dan **Satuan**.
5. Tempel tautan folder atau berkas bukti `https://...` di **Tautan Bukti Dukung / Dokumen**, atau klik **Ambil dari Drive** untuk memilih berkas langsung dari Google Drive.
6. Tekan **Simpan Perubahan**.

## Tampilan Kalender

Buka tab **Kalender** untuk melihat kelengkapan pengisian hari kerja dalam satu bulan sekaligus.

![Tampilan Kalender Log Harian bulanan dengan status hari kerja dan hari libur](/bantuan/log-kalender.webp "Tampilan Kalender menandai hari terisi hijau, hari kerja belum diisi merah, serta libur nasional dan cuti bersama sesuai SKB 3 Menteri.")

- Tanggal dengan titik hijau sudah memiliki log, titik merah menandakan hari kerja yang belum diisi, dan titik oranye menandakan libur nasional, cuti bersama, atau cuti pribadi.
- Klik tanggal mana saja untuk melihat daftar log di panel kanan (termasuk **Output SKP**, volume, dan bukti dukung), membuat log baru lewat **Catat untuk tanggal ini**, atau menandai cuti dengan **Tandai cuti**.

## Salin Berurutan ke portal e-Kinerja

Jika tidak memakai ekstensi browser, klik **Salin Berurutan** di bilah atas atau pada kartu log tertentu untuk menyalin isian secara berurutan kolom demi kolom (`Tanggal`, `RHK`, `Output / Indikator SKP`, `Nama Aktivitas`, `Deskripsi Rincian`, `Kuantitas / Volume`, dan `Tautan Bukti Dukung`) menggunakan panah kiri dan kanan keyboard.

Untuk pengisian otomatis satu klik sekaligus sinkronisasi dua arah dengan OSDM, gunakan [Ekstensi pengisi portal e-Kinerja](/bantuan/07-ekstensi-portal). Untuk impor massal dan pemetaan log berstatus Menunggu RHK, lihat [Impor Log dan Pemetaan RHK](/bantuan/15-impor-log-dan-petakan-rhk).
