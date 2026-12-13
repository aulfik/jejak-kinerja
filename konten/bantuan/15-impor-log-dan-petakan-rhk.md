---
judul: Impor Log Massal dan Pemetaan RHK
ringkasan: Impor log lama dari CSV, Excel, atau PDF e-Kinerja dan petakan log Menunggu RHK dengan AI.
---
Jika Anda baru memakai Jejak Kinerja di tengah tahun atau memiliki log awal tahun sebelum Rencana SKP terbit, Anda tidak perlu mengetik ulang catatan satu per satu. Gunakan fitur **Impor Log** dan **Petakan RHK**.

## Impor log dari CSV, Excel, atau PDF e-Kinerja

Buka **Log Harian → Impor** (`/log/impor`) dan pilih sumber berkas yang ingin diimpor (maksimal 500 baris per satu kali simpan):

- **CSV atau Excel (gratis, tanpa kredit)**: klik **Unduh template CSV** di `/log/impor` untuk mendapatkan format standar 7 kolom (`Tanggal`, `RHK`, `Aktivitas`, `Deskripsi`, `Kuantitas`, `Satuan`, `Bukti`) lengkap dengan contoh pengisian, ekspor dari Excel ke `.csv` (*Simpan Sebagai → CSV UTF-8*), atau unggah ulang berkas hasil **Ekspor CSV** dari Jejak Kinerja. Minimal harus memiliki kolom **Tanggal** dan **Aktivitas**; pemetaan kolom ditebak otomatis dan tetap bisa disesuaikan sebelum disimpan.
- **PDF cetakan e-Kinerja (memakai kredit AI, sekitar 30 kredit per berkas)**: unggah dokumen ekspor log harian berbentuk PDF teks (bukan PDF hasil pemindai/foto). AI akan mengekstrak daftar tanggal dan uraian kegiatan ke tabel pratinjau.

### Memeriksa pratinjau sebelum menyimpan

- Baris bertanda **kemungkinan duplikat** (tanggal sama dengan aktivitas yang mirip dengan database atau baris sebelumnya) otomatis tidak dicentang agar data tidak ganda.
- Baris dengan tahun yang belum memiliki Rencana SKP aktif tetap dapat disimpan dengan status **Menunggu RHK**.
- Periksa seluruh baris pratinjau, centang baris yang diinginkan, lalu klik **Simpan**.

## Memetakan log Menunggu RHK (`Pilih RHK`)

Log berstatus **Menunggu RHK** muncul sebagai pengingat di Beranda, Log Harian, Kalender, dan Realisasi. Untuk menautkannya ke RHK aktif sekaligus:

1. Klik **Pilih RHK** dari banner **Menunggu RHK** (atau buka `/log/petakan`).
2. Sistem menampilkan daftar log beserta tebakan kata otomatis jika tersedia.
3. Klik **Usulkan dengan AI** di kanan atas agar AI memeriksa deskripsi tiap log dan mengusulkan RHK paling sesuai lengkap dengan alasannya (pilihan yang sudah Anda ubah manual tidak ditimpa).
4. Tinjau setiap baris, ubah pilihan dropdown RHK bila perlu, lalu tekan **Terapkan**.

Anda juga dapat memetakan per bulan atau per baris langsung dari **Log Harian** melalui tombol **Hubungkan RHK (AI)** di atas daftar maupun **Hubungkan dengan RHK** di tiap kartu log.
