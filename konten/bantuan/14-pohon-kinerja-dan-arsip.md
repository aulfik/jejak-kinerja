---
judul: Pohon Kinerja dan Arsip Tahunan
ringkasan: Telusuri hubungan pemberi penugasan, RHK, triwulan, kelompok aktivitas, dan unduh arsip SKP.
---
Halaman **Pohon Kinerja** menyusun seluruh pekerjaan sepanjang satu tahun SKP dalam bagan bertingkat agar keterkaitan antara RHK, kelompok aktivitas per triwulan, dan narasi realisasi langsung terlihat.

![Tampilan Pohon Kinerja 2026 mengelompokkan RHK dan log per triwulan](/bantuan/pohon-kinerja.webp "Pohon Kinerja menampilkan pemberi penugasan, kartu RHK beserta jumlah log dan folder bukti, serta pecahan aktivitas per triwulan.")

## Struktur pohon dan penyaringan

1. Buka menu **Pohon Kinerja** (`/pohon`) di sidebar kiri.
2. Pilih filter di bagian atas: **Semua TW**, **TW1** sampai **TW4**, atau **Hanya yang belum ada log** untuk langsung memeriksa RHK yang belum terisi pada triwulan berjalan.
3. Klik **Buka semua** atau **Tutup semua** di kanan atas untuk memperluas maupun meringkas seluruh cabang RHK.
4. Pada setiap RHK (`U-1`, `T-1`, dan seterusnya), klik nama aktivitas di dalam blok triwulan untuk membuka rincian lognya beserta **Output SKP**, deskripsi, dan tombol **Salin** bukti dukung.
5. Gunakan tombol **Buka realisasi** atau **Salin** di dalam simpul triwulan untuk langsung menuju editor narasi atau menyalin teks realisasi tersimpan.

> Log yang tanggalnya masih setelah hari ini (terjadwal) dan hari libur atau cuti otomatis tidak dihitung ke capaian realisasi pada Pohon Kinerja.

## Menandai RHK tidak aktif pada triwulan tertentu

Tidak semua RHK wajib berjalan di setiap triwulan (misalnya mata kuliah semester ganjil tidak berlangsung di TW2, atau penugasan tim baru terbit di TW3). Jika sebuah RHK belum memiliki log pada triwulan tertentu, tandai RHK tersebut sebagai **Tidak aktif** disertai alasannya langsung dari kartu triwulan pada [Pohon Kinerja](/pohon) agar saat penyusunan AI nanti kolom realisasinya tidak dianggap kekurangan data.

## Mengunduh arsip SKP lengkap (PDF, ZIP, dan JSON)

Di halaman [Rencana SKP](/rencana) maupun [Realisasi](/realisasi), tersedia tiga format arsip tahunan yang bisa diunduh tanpa memakai kredit:

- **Arsip PDF**: dokumen ringkasan identitas pegawai, daftar RHK, rekap log per RHK dan triwulan, narasi realisasi periodik, serta rekap kronologis seluruh log (termasuk **Output SKP** dan bukti).
- **Arsip ZIP**: paket lengkap berisi `arsip-skp-<tahun>.pdf`, `log-harian-<tahun>.csv`, `realisasi-<tahun>.md`, `rencana-skp-<tahun>.json`, dan berkas panduan `README.txt`.
- **Arsip JSON**: dapat diunduh melalui `/api/arsip?tahun=<tahun>&format=json` sebagai cadangan terstruktur lengkap untuk pengolahan atau migrasi data mandiri.
