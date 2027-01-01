---
judul: Ekstensi pengisi portal OSDM dan e-Kinerja BKN
ringkasan: Panduan ekstensi Chrome Jejak Kinerja untuk mengisi formulir dan menyinkronkan SKP, log, rencana aksi, bukti dukung, serta realisasi di portal OSDM dan e-Kinerja BKN.
diperbarui: 2027-01-01
---
Ekstensi Chrome Jejak Kinerja (v0.8.0) bekerja di dua portal SKP: **OSDM Kemdiktisaintek** (`osdm.kemdiktisaintek.go.id`) dan **e-Kinerja BKN** (`kinerja.bkn.go.id`). Ekstensi ini bersifat tidak resmi dan tidak berafiliasi dengan instansi pemerintah mana pun.

> Ekstensi hanya mengisi kolom formulir dari klik Anda sendiri dan membaca tampilan halaman secara baca-saja. Ekstensi tidak pernah menekan tombol **Simpan**, **OK**, **Hapus**, **Ajukan**, **Kirim**, atau **Setuju** di portal mana pun.

## Perbandingan dukungan portal

| Portal | Alamat portal | Halaman yang didukung | Data yang diisi atau disinkronkan |
|---|---|---|---|
| **OSDM Kemdiktisaintek** | `osdm.kemdiktisaintek.go.id/skp` | Rencana SKP, Log Harian kalender, Evaluasi Periodik, Evaluasi Akhir | RHK & identitas SKP (impor/sinkron), Log Harian (isi & impor kalender), Realisasi TW1 sampai Tahunan |
| **e-Kinerja BKN** | `kinerja.bkn.go.id` | SKP (`/skp`, `/skp/{id}`), Rencana Aksi, Eviden, Progress Harian (`/kinerja_harian/...`) | Sinkron SKP & RHK (baca-saja), butir Rencana Aksi, Realisasi (maks 45 karakter), Sumber Data (maks 255 karakter), Bukti Dukung, Progress Harian |

## Syarat akses, pemasangan, dan pembaruan

Akses ekstensi aktif otomatis bagi akun yang sudah pernah membeli paket kredit (**Paket Dasar** maupun **Paket Hemat**) di halaman [Kredit & Paket](/langganan). Jika Anda masuk memakai akun gratis, panel menampilkan pemberitahuan beserta tombol **Beli paket kredit**. Setelah pembayaran dicatat admin, tekan **Sinkronkan** di popup ekstensi untuk langsung membuka akses.

### Pemasangan pertama kali

1. Buka [Integrasi](/integrasi#ekstensi) lalu klik **Pasang ekstensi** untuk mengunduh paket rilis terbaru (`jejak-kinerja-ekstensi-produksi.zip`), lalu ekstrak ke sebuah folder permanen di komputer Anda.
2. Buka `chrome://extensions` di browser Chrome atau Edge, aktifkan **Mode pengembang** (**Developer mode**) di sudut kanan atas, klik **Muat yang belum dibongkar** (**Load unpacked**), lalu pilih folder hasil ekstrak.
3. Klik ikon **Jejak Kinerja** di bilah alat browser, lalu masuk menggunakan **Masuk dengan Google** atau **kode OTP email** akun Jejak Kinerja Anda.

### Memperbarui ke versi terbaru

Saat tersedia rilis ekstensi baru, unduh dan ekstrak paket `.zip` ke folder ekstensi Anda, buka `chrome://extensions`, klik ikon muat ulang pada kartu **Jejak Kinerja**, lalu segarkan tab portal OSDM atau e-Kinerja BKN yang sedang terbuka.

### Popup browser

Popup terbuka ketika Anda mengklik ikon **Jejak Kinerja** di sudut kanan atas browser. Di dalamnya tersedia status akun dan saldo kredit, formulir **Catat cepat** dengan tombol **Susun draf**, tombol **Buka Jejak Kinerja**, pengalih tema (Ikuti sistem, Terang, Gelap), tombol **Keluar**, serta tombol **Sinkronkan**. Tombol **Sinkronkan** di popup memuat ulang saldo kredit, log, dan realisasi terbaru dari server Jejak Kinerja.

## Portal OSDM (`osdm.kemdiktisaintek.go.id/skp`)

Klik tombol **Jejak Kinerja** di pojok kanan bawah halaman OSDM atau tekan `Alt+S` untuk membuka panel mengambang. Di bagian atas panel tersedia tiga tab (**Rencana**, **Log harian**, dan **Realisasi**), tombol **Perbesar / Perkecil** (**Jendela Besar**), pemilih periode (`TW1` sampai `TW4` dan `Tahunan`), serta tombol **Muat Data**.

![Jendela Besar Ekstensi Jejak Kinerja membandingkan 8 kolom OSDM vs DB](/bantuan/ekstensi-jendela-besar.webp "Jendela Besar ekstensi menampilkan perbandingan 8 kolom OSDM vs Jejak Kinerja beserta tombol sinkronisasi RHK dan Output SKP.")

### Tab Rencana OSDM

Buka halaman **Rencana SKP** (`/skp/pegawai/skp/index`) di portal OSDM. Panel ringkas menampilkan jumlah RHK Utama, RHK Tambahan, aspek BerAKHLAK, serta kotak hitungan (**Sesuai**, **Beda**, **Baru OSDM**, dan **Hanya JK**).

- **Impor [N] RHK ke [tahun]**: muncul saat Rencana SKP tahun berjalan belum aktif di Jejak Kinerja.
- **Sinkronkan Perubahan** dan **Bandingkan & Pilih**: membuka **Jendela Besar** untuk membandingkan kartu **Identitas, Perilaku BerAKHLAK & Lampiran** serta daftar RHK baris demi baris (NIP otomatis diredaksi sebelum dikirim ke server). Anda dapat memilih **Impor Semua** (mengganti dan mengarsipkan rencana lama) atau **Impor Terpilih** (hanya memperbarui bagian yang dicentang).

### Tab Log harian OSDM

Buka halaman kalender kerja OSDM (`/skp/pegawai/logharian/cal`) untuk mengisi formulir dari Jejak Kinerja atau mengimpor catatan kalender.

1. Pilih triwulan (`TW1` sampai `TW4`) pada panel ringkas dan centang **Lewati yang sudah** bila ingin melompati log yang sudah masuk portal.
2. Buka formulir tambah log kerja di kalender OSDM, lalu klik **Isi formulir** atau tekan `Alt+F`. Ekstensi mengisi Tanggal, Aktivitas, Deskripsi, dropdown SKP dan Output SKP, Kuantitas, Satuan, serta Tautan Bukti.
3. Periksa isi formulir lalu klik **Simpan** milik portal OSDM, kemudian klik **Tandai sudah masuk** di panel ekstensi.

Untuk menarik data dari kalender OSDM ke Jejak Kinerja, gunakan kotak **Log portal terdeteksi** saat membuka satu modal kegiatan, atau klik **Perbesar** untuk membuka perbandingan 8 kolom serta **Impor Massal Kalender OSDM**. Klik **Ambil detail utuh** sebelum mengimpor agar deskripsi panjang (kalender hanya memuat cuplikan ~150 karakter), RHK, Output SKP, kuantitas, satuan, dan tautan bukti tersimpan lengkap.

### Tab Realisasi OSDM

Tab **Realisasi** aktif di halaman **Evaluasi Periodik** (`/skp/pegawai/evalperiodik/...`) dan **Evaluasi Akhir SKP** (`/skp/pegawai/realisasi/tahunan` atau `/skp/pegawai/realisasikualitatif/tahunan`). Panel mendeteksi periode secara otomatis termasuk `Tahunan`, menyediakan tombol **Isi realisasi**, **Impor Realisasi [Periode] dari OSDM**, **Tambah [N] RHK baru**, dan **Ambil teks utuh OSDM** di **Jendela Besar**.

### Pintasan keyboard OSDM

- `Alt+S`: membuka atau menutup panel mengambang di portal OSDM.
- `Alt+F`: mengisi formulir modal log harian yang sedang terbuka.
- `Alt+←` dan `Alt+→`: berpindah ke catatan log sebelumnya atau berikutnya di panel ringkas.
- `Esc`: menutup **Jendela Besar** atau dialog konfirmasi.

## Portal e-Kinerja BKN (`kinerja.bkn.go.id`)

Ekstensi masuk ke situs e-Kinerja BKN setelah Anda **login secara manual** di `kinerja.bkn.go.id`. Ekstensi tidak mengisi halaman login dan tidak menyimpan kredensial portal BKN. Untuk langkah terperinci dari awal sampai selesai, baca juga [Panduan e-Kinerja BKN](/bantuan/22-panduan-ekinerja-bkn).

### 1. Halaman SKP (`/skp` dan `/skp/{id}`)

Panel menampilkan bagian **Sinkronkan SKP BKN**. Klik tombol **Sinkronkan SKP BKN** untuk membaca data SKP dan daftar RHK dari tampilan halaman (baca-saja) lalu menyimpannya ke akun Jejak Kinerja Anda. Jika belum ada Rencana SKP BKN aktif pada tahun tersebut, sinkronisasi akan membuatnya otomatis. Seperti tercantum pada panel: *"Membaca data SKP dari tampilan halaman (baca-saja) lalu menyimpannya ke akun Jejak Kinerja Anda. Tidak ada data yang diubah di portal."*

### 2. Halaman Rencana Aksi (`/skp/{id}/penilaian/{periode}/rencana_aksi`)

Pilih **Periode** (`B01` sampai `B12` atau `Tahunan`) pada panel. Panel menampilkan daftar RHK beserta butir Rencana Aksi dari Jejak Kinerja dan statusnya (**Sudah di portal** atau **Belum di portal**).

Klik **Isi ke portal** pada salah satu butir. Seperti keterangan pada panel: *"Isi ke portal hanya membuka modal Edit dan mengisi kolom. Anda sendiri yang menekan **OK** di e-Kinerja BKN."* Setelah modal ditutup, panel menanyakan apakah data sudah tersimpan di portal agar statusnya dapat ditandai.

### 3. Halaman Eviden (`/skp/{id}/penilaian/{periode}/eviden`)

Halaman ini menampilkan tenggat pengisian (bila terbaca dari banner portal), perbandingan data portal (**REALISASI portal**, **BUKTI DUKUNG portal**, dan **FEEDBACK portal**), serta data Jejak Kinerja (Realisasi, Sumber data, dan jumlah tautan Bukti).

- **Ambil dari portal**: membaca baris eviden yang tampil di halaman secara baca-saja untuk menyalinnya ke akun Jejak Kinerja.
- **Isi realisasi**: membuka modal Edit realisasi dan mengisi kolom Realisasi serta Sumber Data.
- **Isi bukti dukung**: membuka modal Edit bukti dukung dan mengisi pasangan nama bukti serta tautan.

Panel memberi tahu batas kolom BKN secara langsung: *"Ekstensi tidak pernah menekan **Simpan** di e-Kinerja BKN. Realisasi dibatasi 45 karakter dan sumber data 255 karakter."* Bila teks lebih panjang, ekstensi memperingatkan Anda sebelum memendekkannya.

### 4. Halaman Progress Harian (`/kinerja_harian/{skpId}/{periodeId}/...`)

Pilih **Periode** pada panel, lalu atur **Jam Mulai Kegiatan** (bawaan `08:00`) dan **Jam Selesai Kegiatan** (bawaan `16:00`). Kotak centang **SELESAI RENCANA AKSI PERIODE INI (#is_selesai)** tidak pernah dicentang otomatis; kolom `#is_selesai` hanya ikut dicentang bila Anda sendiri mencentangnya di panel ekstensi.

Pada setiap RHK dan log harian, klik **Isi ke portal** untuk mengisi formulir Progress Harian:

- Kegiatan Harian
- Rencana Aksi
- Tanggal Kegiatan
- Jam Mulai Kegiatan dan Jam Selesai Kegiatan
- Sumber Data (maksimal 255 karakter)
- Realisasi (wajib bilangan bulat positif)
- Bukti Dukung (tautan; berkas unggahan diunggah manual bila diminta portal)

Seperti pesan pada panel: *"Ekstensi hanya mengisi formulir Progress Harian. Anda sendiri yang menekan **Simpan** di e-Kinerja BKN."* Setelah menyimpan sendiri di portal, klik **Tandai sudah di portal** pada kartu log untuk mencatat statusnya di Jejak Kinerja.

## Batas keamanan dan izin ekstensi

- **Izin manifest minimal**: ekstensi hanya meminta izin `storage` dan `identity` (tanpa akses riwayat, tab umum, atau pembacaan skrip situs lain).
- **Hanya dari klik pengguna**: seluruh aksi pengisian dan impor berjalan dari interaksi pengguna yang sah (`event.isTrusted`), tanpa kanal perintah jarak jauh.
- **Tidak pernah mengirim formulir**: ekstensi tidak pernah menekan tombol OK, Simpan, Submit, Hapus, Ajukan, Kirim, Kirim ke SIASN, atau Setuju, dan tidak pernah memanggil `form.submit()`.
- **Tanpa mutasi ke portal BKN**: adaptor e-Kinerja BKN hanya membaca DOM halaman dan tidak mengirim permintaan `POST`, `PUT`, `PATCH`, atau `DELETE` ke `kinerja.bkn.go.id`.
- **Tanpa akses rahasia portal**: ekstensi tidak membaca `document.cookie`, `localStorage`, `sessionStorage`, maupun header `Authorization` portal, serta tidak meminta kata sandi portal.
- **Identitas netral**: nama, deskripsi, dan ikon ekstensi bersifat netral dan tidak memakai nama instansi mana pun. Rincian privasi akun tersedia di [Privasi dan Data Anda](/bantuan/09-privasi-data).

Klik **Keluar** di popup ekstensi kapan saja untuk menghapus token sesi dan seluruh cache data lokal dari browser Anda.

## Pemecahan masalah umum

- **Belum ada RHK e-Kinerja BKN di Jejak Kinerja**: buka halaman `/skp/{id}` di `kinerja.bkn.go.id` lalu klik **Sinkronkan SKP BKN** terlebih dahulu sebelum membuka halaman Rencana Aksi, Eviden, atau Progress Harian.
- **Tombol mengambang tidak muncul di portal**: pastikan alamat tab berada di `osdm.kemdiktisaintek.go.id/skp` atau `kinerja.bkn.go.id`, segarkan tab setelah memasang atau memperbarui ekstensi, lalu coba tekan `Alt+S` (khusus OSDM).
- **Muncul pemberitahuan akun gratis di popup atau panel**: akses ekstensi aktif setelah membeli paket kredit di [Kredit & Paket](/langganan). Setelah pembayaran dicatat admin, tekan **Sinkronkan** di popup ekstensi.
- **Sudah menekan Sinkronkan atau Muat Data, tetapi data portal belum masuk**: tombol **Sinkronkan** di popup dan **Muat Data** di panel hanya mengambil data terbaru dari server Jejak Kinerja. Gunakan tombol impor di panel halaman portal untuk membaca data dari OSDM atau e-Kinerja BKN.
- **Deskripsi log OSDM terpotong tanda titik-titik**: klik **Ambil detail utuh** terlebih dahulu sebelum mengimpor dari kalender OSDM.
