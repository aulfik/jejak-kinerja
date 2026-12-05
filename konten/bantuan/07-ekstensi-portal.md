---
judul: Ekstensi pengisi portal e-Kinerja
ringkasan: Isi formulir OSDM otomatis dan sinkronkan log, RHK, Output SKP, serta realisasi dua arah.
---
Ekstensi Chrome Jejak Kinerja bekerja langsung di halaman portal OSDM (`osdm.kemdiktisaintek.go.id/skp`) untuk mengisi formulir **Log Harian** maupun **Evaluasi Periodik (Realisasi)** tanpa menyalin manual, sekaligus membandingkan dan menyinkronkan data dua arah antara OSDM dan database Jejak Kinerja.

> Ekstensi bersifat **baca-saja** di sisi pengiriman portal: ekstensi **tidak pernah menekan tombol Simpan atau Hapus** di portal OSDM. Anda selalu meninjau isian formulir lalu menekan Simpan sendiri.

![Jendela Besar Ekstensi Jejak Kinerja membandingkan 8 kolom OSDM vs DB](/bantuan/ekstensi-jendela-besar.webp "Jendela Besar ekstensi menampilkan perbandingan 8 kolom OSDM vs Jejak Kinerja beserta tombol sinkronisasi RHK dan Output SKP.")

## Syarat dan cara memasang

Akses ekstensi aktif otomatis bagi akun yang sudah pernah membeli paket kredit (**Paket Dasar** maupun **Paket Hemat**). Jika akun gratis masuk di ekstensi, akan tampil pemberitahuan beserta tombol **Beli paket kredit** yang mengarahkan langsung ke [Kredit & Paket](/langganan). Setelah pembelian dicatat admin, cukup tekan **Sinkronkan** di popup ekstensi untuk langsung membuka akses.

1. Klik tombol **Pasang ekstensi** di [Integrasi](/integrasi#ekstensi) (atau unduh paket `.zip` rilis ekstensi dan ekstrak ke sebuah folder).
2. Jika memasang manual, buka `chrome://extensions`, aktifkan **Mode pengembang** (**Developer mode**) di sudut kanan atas, klik **Load unpacked** (**Muat yang belum dibongkar**), lalu pilih folder ekstensi tersebut.
3. Klik ikon **Jejak Kinerja** di toolbar Chrome dan masuk menggunakan **Google** atau **kode OTP email** akun Jejak Kinerja Anda (ekstensi tidak pernah meminta kata sandi portal OSDM).

## Panel ringkas pengisi formulir (Jejak Kinerja → OSDM)

1. Buka halaman **Log Harian** (`/skp/pegawai/logharian/cal`) atau **Evaluasi Periodik** (`evalperiodik`) pada portal OSDM, lalu klik tombol **Jejak Kinerja** di pojok kanan bawah.
2. Pilih **Triwulan** (`TW1` sampai `TW4`) yang sesuai.
3. Klik **Isi formulir** (atau tekan **`Alt+F`**) untuk mengisi formulir portal secara otomatis, termasuk **Tanggal**, **Aktivitas**, **Deskripsi**, **SKP / Output SKP** pada `<optgroup>` dropdown portal, **Kuantitas**, **Satuan**, dan **Tautan Bukti**. Pintasan `Alt+←` / `Alt+→` berpindah log, sedangkan `Alt+S` membuka atau menutup panel.
4. Periksa seluruh kolom di modal portal, klik **Simpan** di OSDM, lalu klik **Tandai sudah masuk** pada panel ekstensi agar log ditandai **Sudah di portal**.

## Jendela Besar dan sinkronisasi dua arah (OSDM ↔ DB)

Klik **⤢ Perbesar** di panel ekstensi untuk membuka **Jendela Besar** (`Esc` atau tombol `×` untuk menutup). Fitur ini membandingkan data OSDM dan Jejak Kinerja secara berdampingan:

- **Perbandingan 8 kolom Log Harian**: melihat perbedaan **Tanggal**, **Nama Aktivitas**, **Deskripsi**, **SKP / RHK**, **Output / Indikator SKP**, **Kuantitas Output**, **Satuan**, dan **Link / Tautan**.
- **Ambil detail utuh OSDM**: menarik teks deskripsi lengkap (melebihi batas cuplikan 150 karakter kalender), RHK, Output SKP, kuantitas, satuan, dan link langsung secara baca-saja dari halaman OSDM.
- **Sinkronkan RHK & Output OSDM**: bila ada RHK (seperti RHK tambahan baru) atau Output SKP di dropdown OSDM yang belum tercatat di Jejak Kinerja, klik **Tambah RHK & Output ini ke DB** pada baris terkait atau **Sinkronkan RHK & Output OSDM** di bilah atas tanpa mengarsipkan RHK yang sudah ada.
- **Perbarui pilihan (OSDM → DB)** atau **Impor pilihan**: centang kolom yang ingin diperbarui dari OSDM ke Jejak Kinerja (baik untuk log yang sudah ada maupun yang masih berstatus Menunggu RHK), atau pilih **Impor Massal Kalender OSDM** untuk memindai banyak entri kalender sekaligus.
- **Sinkronisasi Realisasi Periodik**: pada tab **Realisasi** saat membuka Evaluasi Periodik triwulan, bandingkan narasi realisasi dan tautan bukti antara OSDM dan DB, ambil teks mentah OSDM, lalu pilih arah sinkronisasi **OSDM → DB** atau **Isi ke OSDM**.

Keluar dari popup ekstensi menghapus seluruh token sesi serta cache lokal dari browser Anda.
