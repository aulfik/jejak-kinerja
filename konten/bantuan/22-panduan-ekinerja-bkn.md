---
judul: Panduan e-Kinerja BKN: SKP, Rencana Aksi, Eviden, dan Progress Harian
ringkasan: Langkah memakai Jejak Kinerja untuk portal e-Kinerja BKN: sinkron SKP dan RHK, isi rencana aksi, realisasi dan bukti dukung, serta progress harian lewat ekstensi.
diperbarui: 2027-01-01
---
Panduan ini menjelaskan alur lengkap memakai Jejak Kinerja bersama portal **e-Kinerja BKN** (`https://kinerja.bkn.go.id`) mulai dari sinkronisasi SKP sampai pengisian Progress Harian. Untuk rincian teknis seluruh tombol di kedua portal, lihat juga [Ekstensi Pengisi Portal OSDM dan e-Kinerja BKN](/bantuan/07-ekstensi-portal) serta halaman fitur [Ekstensi Pengisi Portal](/fitur/ekstensi).

## Prasyarat

1. Akun Jejak Kinerja aktif yang sudah memiliki paket kredit (lihat [Kredit dan paket](/bantuan/06-kredit-dan-paket)).
2. Ekstensi Chrome Jejak Kinerja **v0.8.0** sudah terpasang dan login ke akun Jejak Kinerja Anda.
3. Di halaman [Pengaturan](/pengaturan), Anda dapat menyetel **Portal Bawaan** ke `bkn` (e-Kinerja BKN) agar Rencana SKP ber-portal `bkn` menjadi tampilan utama saat membuka aplikasi.
4. Buka `https://kinerja.bkn.go.id` di browser Chrome atau Edge lalu **login secara manual** ke akun BKN Anda. Ekstensi tidak mengisi halaman login dan tidak meminta kata sandi portal BKN.

## Langkah 1: Sinkronkan SKP dan RHK dari `/skp/{id}`

Buka halaman daftar SKP (`/skp`) lalu masuk ke detail SKP yang ingin dikerjakan (`/skp/{id}`). Buka panel **Jejak Kinerja** di portal dan klik **Sinkronkan SKP BKN**.

Ekstensi membaca data SKP dan RHK dari tampilan halaman secara baca-saja, lalu membuat atau memperbarui Rencana SKP BKN (`portal = "bkn"`) beserta daftar RHK di akun Jejak Kinerja Anda. Tidak ada data yang diubah di situs `kinerja.bkn.go.id`.

## Langkah 2: Susun dan isi Rencana Aksi

Setelah SKP tersinkronisasi, Anda dapat menyusun butir Rencana Aksi di halaman [Realisasi](/realisasi) Jejak Kinerja (baik manual maupun lewat **Susun Draf dengan AI**), atau melalui agen AI lewat [Panduan Server MCP untuk Agen AI](/bantuan/18-panduan-mcp-asisten-ai) (`susun_draf_rencana_aksi` dan `simpan_rencana_aksi_terverifikasi`).

Saat siap dipindahkan ke portal:

1. Buka halaman `/skp/{id}/penilaian/{periode}/rencana_aksi` di `kinerja.bkn.go.id`.
2. Pilih **Periode** yang sesuai pada panel ekstensi (`B01` sampai `B12` atau `Tahunan`).
3. Klik **Isi ke portal** pada butir Rencana Aksi yang ingin dimasukkan.
4. Ekstensi hanya membuka modal Edit dan mengisi kolomnya. Periksa isinya, lalu tekan sendiri tombol **OK** di e-Kinerja BKN.

## Langkah 3: Isi Realisasi dan Bukti Dukung di Eviden

Di halaman [Realisasi](/realisasi) Jejak Kinerja untuk rencana ber-portal `bkn`, tersedia tampilan **Realisasi BKN** dengan dua subtab: **Rencana Aksi** serta **Bukti Dukung & Realisasi**. Pastikan narasi realisasi sudah ringkas (maksimal **45 karakter**) dan sumber data maksimal **255 karakter**, sesuai batas kolom e-Kinerja BKN.

Saat membuka halaman `/skp/{id}/penilaian/{periode}/eviden` di portal BKN:

1. Klik **Ambil dari portal** bila Anda ingin membaca **REALISASI portal**, **BUKTI DUKUNG portal**, dan **FEEDBACK portal** yang sudah ada ke Jejak Kinerja secara baca-saja.
2. Klik **Isi realisasi** pada baris RHK terkait untuk membuka modal Edit realisasi dan mengisi Realisasi (maksimal 45 karakter) serta Sumber Data (maksimal 255 karakter).
3. Klik **Isi bukti dukung** untuk mengisi pasangan nama eviden dan tautan bukti dukung ke modal portal.
4. Periksa setiap kolom, lalu tekan sendiri tombol **Simpan** di e-Kinerja BKN.

## Langkah 4: Isi Progress Harian di `/kinerja_harian/...`

Jika instansi Anda mengaktifkan fitur **Progress Harian** di e-Kinerja BKN:

1. Di halaman [Realisasi](/realisasi) Jejak Kinerja pada subtab **Rencana Aksi**, aktifkan kotak centang **Instansi memakai Progress Harian (is_kinerja_harian)** (`id="toggle-kinerja-harian"`, tersimpan melalui `PATCH /api/rencana/kinerja-harian`) agar kolom target trajectory (`isTrajectory`, angka, dan satuan) tampil pada form Rencana Aksi.
2. Catat log kegiatan harian seperti biasa dengan kuantitas berupa **bilangan bulat positif** (`> 0`).
3. Buka halaman `/kinerja_harian/{skpId}/{periodeId}/...` di `kinerja.bkn.go.id`, lalu pilih **Periode** pada panel ekstensi.
4. Atur **Jam Mulai Kegiatan** (bawaan `08:00`) dan **Jam Selesai Kegiatan** (bawaan `16:00`).
5. Klik **Isi ke portal** pada log yang dipilih. Ekstensi mengisi Kegiatan Harian, Rencana Aksi, Tanggal Kegiatan, Jam Mulai Kegiatan, Jam Selesai Kegiatan, Sumber Data, Realisasi, dan Bukti Dukung.
6. Kotak centang **SELESAI RENCANA AKSI PERIODE INI (#is_selesai)** tidak pernah dicentang otomatis. Centang manual hanya jika Anda yakin seluruh target rencana aksi pada periode tersebut memang selesai.
7. Periksa formulir, klik sendiri **Simpan** di e-Kinerja BKN, lalu klik **Tandai sudah di portal** di panel ekstensi agar log tersebut tercatat sudah masuk portal.

## Batas keamanan

Ekstensi hanya mengisi kolom formulir dari klik Anda sendiri (`event.isTrusted`) dan membaca tampilan halaman secara baca-saja. Ekstensi tidak pernah menekan tombol **OK**, **Simpan**, **Submit**, **Hapus**, **Ajukan**, **Kirim**, atau **Setuju**, tidak pernah memanggil `form.submit()`, tidak mengirim permintaan mutasi ke `kinerja.bkn.go.id`, serta tidak membaca `cookie`, `localStorage`, atau header `Authorization` portal. Izin manifest hanya mencakup `storage` dan `identity`.
