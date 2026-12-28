---
judul: Ekstensi pengisi portal e-Kinerja
ringkasan: Panduan lengkap memakai ekstensi Chrome Jejak Kinerja untuk mengisi formulir dan menyinkronkan Rencana SKP, Log Harian, serta Realisasi di portal OSDM.
---
Ekstensi Chrome Jejak Kinerja bekerja langsung di halaman portal OSDM (`osdm.kemdiktisaintek.go.id/skp`) untuk mengisi formulir **Log Harian** dan **Evaluasi Periodik** tanpa menyalin satu per satu, sekaligus membandingkan dan mengimpor data dua arah antara portal OSDM dan akun Jejak Kinerja Anda.

> Ekstensi bersifat baca-saja di sisi pengiriman portal. Ekstensi tidak pernah menekan tombol **Simpan** atau **Hapus** di OSDM, dan setiap penulisan ke database Jejak Kinerja selalu meminta konfirmasi lewat dialog **Peringatan Impor**.

![Jendela Besar Ekstensi Jejak Kinerja membandingkan 8 kolom OSDM vs DB](/bantuan/ekstensi-jendela-besar.webp "Jendela Besar ekstensi menampilkan perbandingan 8 kolom OSDM vs Jejak Kinerja beserta tombol sinkronisasi RHK dan Output SKP.")

## Syarat akses dan cara memasang

Akses ekstensi aktif otomatis bagi akun yang sudah pernah membeli paket kredit (**Paket Dasar** maupun **Paket Hemat**) di halaman [Kredit & Paket](/langganan). Jika Anda masuk ke ekstensi memakai akun gratis, layar akan menampilkan pemberitahuan beserta tombol **Beli paket kredit**. Setelah pembayaran dicatat admin, tekan **Sinkronkan** di popup ekstensi untuk langsung membuka akses.

1. Buka [Integrasi](/integrasi#ekstensi) lalu klik **Pasang ekstensi**, atau unduh paket `.zip` rilis ekstensi dan ekstrak ke sebuah folder permanen di komputer Anda.
2. Jika memasang secara manual, buka `chrome://extensions` di browser Chrome atau Edge, aktifkan **Mode pengembang** (**Developer mode**) di sudut kanan atas, klik **Load unpacked** (**Muat yang belum dibongkar**), lalu pilih folder hasil ekstrak.
3. Klik ikon **Jejak Kinerja** di bilah alat browser, lalu masuk menggunakan **Masuk dengan Google** atau **kode OTP email** akun Jejak Kinerja Anda. Ekstensi tidak pernah meminta kata sandi portal OSDM.

### Memperbarui ekstensi ke versi terbaru

Saat tersedia rilis ekstensi baru, ekstrak paket `.zip` ke folder ekstensi Anda, buka `chrome://extensions`, klik ikon muat ulang pada kartu **Jejak Kinerja**, lalu segarkan tab portal OSDM yang sedang terbuka.

## Membedakan popup browser dan panel di portal OSDM

Ekstensi memiliki dua tampilan terpisah dengan fungsi berbeda. Memahami batas kedua tampilan ini membantu Anda menemukan tombol yang tepat saat bekerja.

### Popup di bilah alat Chrome

Popup terbuka ketika Anda mengklik ikon **Jejak Kinerja** di sudut kanan atas browser. Tampilan ini dipakai untuk keperluan akun dan catatan kilat, bukan untuk menarik data dari OSDM. Di dalam popup tersedia status akun dan saldo kredit, formulir **Catat cepat** dengan tombol **Susun draf**, tombol **Buka Jejak Kinerja**, pengalih tema (Ikuti sistem, Terang, Gelap), tombol **Keluar**, serta tombol **Sinkronkan**. Tombol **Sinkronkan** di popup hanya memuat ulang saldo kredit, log, dan realisasi terbaru dari server Jejak Kinerja.

### Panel mengambang di portal OSDM

Seluruh fitur pengisian formulir, perbandingan, dan impor dari portal OSDM berada di panel mengambang pada halaman `osdm.kemdiktisaintek.go.id/skp`. Klik tombol **Jejak Kinerja** di pojok kanan bawah halaman OSDM atau tekan `Alt+S` untuk membuka panel. Di bagian atas panel tersedia beberapa kontrol utama:

- **Tiga tab halaman**: **Rencana** (aktif otomatis di `/skp/pegawai/skp`), **Log harian** (aktif di `/skp/pegawai/logharian/cal`), dan **Realisasi** (aktif di `/skp/pegawai/evalperiodik` serta `/skp/pegawai/realisasi/tahunan` atau `/skp/pegawai/realisasikualitatif/tahunan`).
- **Perbesar / Perkecil**: membuka **Jendela Besar** agar perbandingan data tampil lega berdampingan. Tekan `Esc` atau klik `×` untuk kembali ke panel ringkas.
- **Pemilih periode**: mengganti periode aktif antara `TW1` sampai `TW4` dan `Tahunan` (untuk evaluasi akhir tahun).
- **Muat Data**: ikon panah melingkar di kanan atas panel ringkas (berlabel **Muat Data** di Jendela Besar) untuk memuat ulang data terbaru dari server Jejak Kinerja tanpa mengubah isi portal OSDM.
- **Petunjuk tombol otomatis**: arahkan kursor ke tombol utama di panel untuk melihat penjelasan singkat fungsi tombol sebelum menekannya.

## Urutan kerja yang disarankan

Tentukan arah kerja sesuai kondisi data Anda saat ini agar RHK, log harian, dan narasi realisasi langsung saling terhubung.

Jika data Anda sudah tersedia di portal OSDM dan ingin ditarik ke Jejak Kinerja, mulai dari tab **Rencana** untuk mengimpor RHK beserta identitas SKP, lanjut ke tab **Log harian** untuk mengimpor catatan kalender, lalu buka tab **Realisasi** bila ingin menyalin narasi evaluasi triwulan yang sudah tersimpan di portal.

Sebaliknya, jika catatan Anda sudah rapi di Jejak Kinerja dan siap dimasukkan ke portal OSDM, buka halaman **Log Harian** atau **Evaluasi Periodik** di portal OSDM, pilih triwulan yang sesuai di panel ekstensi, lalu gunakan **Isi formulir** atau **Isi realisasi** sebelum menekan **Simpan** di portal.

Untuk mengenal aturan impor Rencana SKP di aplikasi web, baca [Impor Rencana SKP](/bantuan/02-impor-rencana-skp).

## Tab Rencana: menyinkronkan RHK dan identitas SKP

Tab **Rencana** bekerja paling lengkap saat Anda membuka halaman **Rencana SKP** (`/skp/pegawai/skp/index`) di portal OSDM. Halaman tersebut memuat daftar RHK Utama dan Tambahan beserta indikatornya, identitas pegawai dan pejabat penilai, 7 aspek perilaku kerja BerAKHLAK, serta lampiran SKP.

### Panel ringkas Rencana

Panel ringkas menampilkan jumlah RHK Utama, RHK Tambahan, aspek BerAKHLAK, dan empat kotak hitungan (**Sesuai**, **Beda**, **Baru OSDM**, dan **Hanya JK**). Jika Rencana SKP tahun berjalan belum aktif di Jejak Kinerja, muncul tombol biru **Impor [N] RHK ke [tahun]** untuk menyimpan seluruh Rencana SKP sekaligus. Jika Rencana SKP sudah aktif, tersedia tombol **Sinkronkan Perubahan** dan **Bandingkan & Pilih**.

### Jendela Besar Rencana

Klik **Bandingkan & Pilih** atau **Perbesar** untuk meninjau kecocokan data OSDM dan Jejak Kinerja baris demi baris. Bagian atas menampilkan kartu **Identitas, Perilaku BerAKHLAK & Lampiran** (Pegawai yang Dinilai, Pejabat Penilai Kinerja, Perilaku Kerja BerAKHLAK, dan Lampiran SKP), sedangkan bagian bawah menampilkan kartu untuk setiap RHK dan indikatornya. Nomor Induk Pegawai (NIP) pada data identitas otomatis diredaksi sebelum dikirim ke server Jejak Kinerja.

Gunakan dropdown **Filter** untuk menyaring kartu identitas dan daftar RHK berdasarkan status `Semua`, `Beda / Perlu aksi`, `Hanya di OSDM`, atau `Hanya di Jejak Kinerja`. Tombol **Pilih beda/baru** otomatis mencentang semua bagian yang berbeda atau baru dari OSDM, sedangkan **Kosongkan** menghapus semua centangan sebelum Anda memilih manual.

Tersedia dua cara menyimpan perubahan ke Jejak Kinerja. Tombol **Impor Semua** mengganti seluruh Rencana SKP tahun berjalan memakai data dari OSDM dan otomatis mengarsipkan versi lama. Sementara itu, tombol **Impor Terpilih** hanya memperbarui RHK, indikator, dan bagian identitas yang Anda centang tanpa mengarsipkan versi lama, serta tidak menghapus RHK yang hanya ada di Jejak Kinerja.

## Tab Log harian: mengisi formulir dan mengimpor kalender

Tab **Log harian** terbuka otomatis di halaman kalender kerja OSDM (`/skp/pegawai/logharian/cal`). Anda bisa mengisi formulir OSDM dari catatan Jejak Kinerja, mengimpor satu log yang sedang terbuka, atau memindai banyak log kalender sekaligus.

### Mengisi formulir OSDM dari Jejak Kinerja

Gunakan alur ini ketika log harian sudah tersusun di Jejak Kinerja dan siap Anda laporkan ke portal OSDM. Jika pada satu tanggal yang sama terdapat lebih dari satu log harian, panel otomatis menampilkan semua log pada hari tersebut sekaligus sehingga Anda dapat memilih atau menekan tombol **Isi** pada tiap kartu.

1. Pilih triwulan (`TW1` sampai `TW4`) yang sesuai pada panel ringkas.
2. Centang **Lewati yang sudah** agar ekstensi otomatis melompati log yang sudah ditandai masuk portal.
3. Buka formulir tambah log kerja pada kalender OSDM, lalu klik **Isi formulir** atau tekan `Alt+F`. Ekstensi otomatis mengisi Tanggal, Aktivitas, Deskripsi, pilihan SKP / Output SKP pada daftar dropdown portal, Kuantitas, Satuan, dan Tautan Bukti.
4. Periksa kembali seluruh kolom pada modal OSDM lalu klik tombol **Simpan** milik portal OSDM.
5. Kembali ke panel ekstensi dan klik **Tandai sudah masuk** agar progres harian Anda tercatat. Gunakan `Alt+←` dan `Alt+→` untuk berpindah ke log lain.

### Mengimpor satu log dari modal OSDM

Saat Anda mengklik salah satu kegiatan di kalender OSDM hingga jendela modalnya terbuka, panel ringkas otomatis menampilkan kotak **Log portal terdeteksi**. Pilih RHK tujuan pada dropdown **Simpan ke RHK** (bisa RHK aktif, Menunggu RHK, atau Hari Libur/Cuti), lalu klik **Impor log ini ke Jejak Kinerja**. Jika log tersebut sudah pernah tersimpan tetapi ada perbedaan isi, klik **Perbarui Jejak Kinerja** atau **Bandingkan detail**.

### Jendela Besar Log harian dan perbandingan 8 kolom

Klik **Perbesar** di kanan atas panel, atau buka lipatan **Status Sinkron Jejak Kinerja ↔ OSDM** lalu klik **Bandingkan detail** untuk masuk ke perbandingan lengkap. Daftar kiri memiliki saringan **Semua** dan **Belum sinkron**. Catatan OSDM yang belum masuk ke database dikelompokkan paling atas di bagian **Belum di Jejak Kinerja** dengan lencana **Belum di JK** supaya langsung terlihat.

- **Impor Massal Kalender OSDM**: membuka layar pratinjau centang untuk mengimpor banyak catatan kalender OSDM sekaligus. Menekan tombol ini belum menyimpan apa pun ke database sebelum Anda meninjau dan menyetujui konfirmasi.
- **Ambil detail utuh [N] log OSDM**: membaca isi lengkap tiap formulir log kerja di OSDM secara baca-saja ke memori sementara tampilan. Daftar kalender OSDM hanya memuat cuplikan deskripsi sekitar 150 karakter, sehingga tombol ini diperlukan agar deskripsi lengkap (tidak terpotong elipsis), SKP / RHK, Output SKP, kuantitas, satuan, dan tautan bukti terbaca utuh sebelum dibandingkan atau diimpor.
- **Sinkronkan RHK & Output OSDM**: muncul ketika dropdown formulir OSDM memuat RHK (misalnya RHK tambahan baru) atau Output SKP yang belum ada di Jejak Kinerja. Klik tombol ini untuk menambahkannya tanpa mengarsipkan RHK yang sudah berjalan.

Pada sisi kanan **Jendela Besar**, tabel membandingkan 8 kolom antara Portal OSDM dan Jejak Kinerja: **Tanggal**, **Nama Aktivitas**, **Deskripsi**, **SKP / RHK**, **Output / Indikator SKP**, **Kuantitas Output**, **Satuan**, dan **Link / Tautan**. Pakai tombol **Pilih semua** atau **Hanya beda** untuk mencentang kolom yang diinginkan, lalu klik **Impor pilihan ke Jejak Kinerja** (atau **Perbarui di Jejak Kinerja**) untuk menyalin ke database, atau **Isi pilihan ke Formulir OSDM** untuk mengisi formulir portal.

### Langkah Impor Massal Kalender OSDM

Ikuti langkah berikut saat ingin menarik banyak catatan dari kalender OSDM sekaligus ke Jejak Kinerja.

1. Klik **Impor Massal Kalender OSDM** di Jendela Besar, atau buka lipatan **Status Sinkron Jejak Kinerja ↔ OSDM** di panel ringkas lalu klik **Pindai kalender OSDM → Impor**.
2. Pilih periode pada **Filter bulan** dan tentukan **RHK bawaan**. Jika log di kalender belum memiliki RHK yang pasti, pilih **Biarkan Menunggu RHK (/log/petakan)** agar nanti bisa dipetakan sekaligus di halaman [Petakan RHK](/log/petakan) seperti dijelaskan pada panduan [Impor Log dan Pemetaan RHK](/bantuan/15-impor-log-dan-petakan-rhk).
3. Tandai log memakai tombol **Pilih baru** (hanya log berstatus **Baru**), **Pilih semua**, **Batal pilih semua**, atau centang manual satu per satu. Klik salah satu baris untuk meninjau pratinjau lengkapnya di sisi kanan dan ubah RHK baris tersebut jika perlu.
4. Klik **Ambil detail utuh ([N] terpilih)** sebelum mengimpor apabila masih ada catatan berstatus cuplikan kalender yang terpotong, agar teks lengkap, RHK/Output SKP, kuantitas, satuan, dan tautan bukti ikut terbawa.
5. Klik **Impor [N] log terpilih**, lalu tinjau ringkasan jumlah log baru, log yang diperbarui, dan peringatan kolom belum utuh pada dialog **Peringatan Impor** sebelum menekan tombol persetujuan.

> Log berstatus **Baru** disimpan sebagai catatan baru, sedangkan log berstatus **Sudah ada** yang sengaja Anda centang akan diperbarui di Jejak Kinerja: seluruh 8 kolom diperbarui jika detail utuh sudah diambil, atau hanya tanggal, aktivitas, deskripsi, dan RHK jika detail utuh belum diambil.

## Tab Realisasi: menyinkronkan Evaluasi Periodik dan Evaluasi Akhir

Tab **Realisasi** bekerja di halaman **Evaluasi Periodik** (`/skp/pegawai/evalperiodik/...`) dan halaman **Evaluasi Akhir SKP** (`/skp/pegawai/realisasi/tahunan`, yang diarahkan ke `/skp/pegawai/realisasikualitatif/tahunan` untuk SKP kualitatif) untuk menyelaraskan narasi realisasi serta tautan bukti dukung per triwulan maupun tahunan antara Jejak Kinerja dan OSDM.

Saat Anda membuka halaman evaluasi akhir tahun di OSDM, ekstensi mengenali periode `Tahunan` secara otomatis dari URL maupun judul halaman (dengan tetap mengabaikan teks menu bilah samping). Anda juga dapat mengganti periode ke `Tahunan` secara manual lewat pemilih periode di bagian atas panel.

### Panel ringkas Realisasi

Panel ringkas terdiri dari tiga bagian: kotak deteksi formulir modal realisasi yang sedang terbuka di OSDM (menampilkan tombol **Isi realisasi**, **Impor realisasi ini ke Jejak Kinerja**, atau **Perbarui dari portal**), kartu **Status Sinkron Jejak Kinerja ↔ OSDM** (dilengkapi tombol **Impor Realisasi [Periode] dari OSDM** dan **Tambah [N] RHK baru** bila ada RHK di tabel OSDM yang belum tercatat), serta daftar realisasi tersimpan dengan tombol **Salin teks**.

### Jendela Besar Realisasi

Klik **Perbesar** di kanan atas panel untuk membandingkan realisasi seluruh RHK pada periode aktif secara berdampingan. Saringan di kiri atas membantu Anda memfokuskan daftar ke `Semua`, `Beda / Perlu aksi`, `Hanya di OSDM`, atau `Hanya di Jejak Kinerja`.

Gunakan tombol **Ambil teks utuh OSDM** untuk membaca narasi realisasi lengkap dan tautan bukti langsung dari tiap modal RHK di OSDM karena tabel evaluasi terkadang hanya menampilkan ringkasan. Jika tabel evaluasi OSDM memuat RHK yang belum tercatat di Jejak Kinerja, tekan **Tambah [N] RHK baru** untuk melengkapinya tanpa menghapus RHK yang sudah ada. Untuk menyalin seluruh narasi dan tautan bukti satu periode sekaligus dari tabel OSDM ke Jejak Kinerja, gunakan **Impor Realisasi [Periode] dari OSDM**.

Pada setiap kartu RHK, Anda dapat mencentang bidang **Narasi** dan **Link Bukti**, lalu memilih arah sinkronisasi lewat **Simpan ke Jejak Kinerja**, **Isi ke OSDM**, atau **Tambah RHK ke Jejak Kinerja**.

## Pintasan keyboard

Gunakan pintasan berikut saat fokus berada di tab portal OSDM untuk mempercepat navigasi tanpa banyak klik.

- `Alt+S`: membuka atau menutup panel mengambang Jejak Kinerja di portal OSDM.
- `Alt+F`: mengisi formulir modal log harian yang sedang terbuka di portal OSDM dari log aktif di panel.
- `Alt+←` dan `Alt+→`: berpindah ke catatan log sebelumnya atau berikutnya di panel ringkas.
- `Esc`: menutup **Jendela Besar** atau dialog konfirmasi.

## Keamanan, privasi, dan keluar akun

Ekstensi tidak menyimpan kata sandi portal OSDM dan hanya membaca isi formulir di halaman yang sedang Anda buka di browser. Seluruh pengiriman ke portal OSDM berhenti pada tahap pengisian kolom formulir sehingga keputusan menekan **Simpan** sepenuhnya di tangan Anda. Saat menyinkronkan Rencana SKP, ekstensi juga otomatis menyamarkan NIP sebelum mengirim data identitas ke server.

Klik **Keluar** di popup ekstensi kapan saja untuk menghapus token sesi dan seluruh cache data lokal dari browser Anda. Rincian pengelolaan data dan keamanan tersedia di [Privasi dan Keamanan Data](/bantuan/09-privasi-data).

## Pemecahan masalah umum

Jika Anda menemui kendala saat memasang atau menyinkronkan data, periksa penyebab dan langkah penanganannya berikut ini.

### Tombol mengambang tidak muncul di portal OSDM

Pastikan URL tab berada di bawah `osdm.kemdiktisaintek.go.id/skp`. Muat ulang tab portal OSDM setelah Anda memasang atau memperbarui ekstensi, lalu tekan `Alt+S` apabila panel belum muncul.

### Muncul pemberitahuan akun gratis di popup atau panel

Akses ekstensi aktif bagi akun yang pernah membeli paket kredit di [Kredit & Paket](/langganan). Setelah pembayaran dicatat admin, buka popup ekstensi dan tekan **Sinkronkan** untuk membuka akses tanpa perlu memasang ulang ekstensi.

### Sudah menekan Sinkronkan atau Muat Data, tetapi data OSDM belum masuk

Tombol **Sinkronkan** di popup dan **Muat Data** di panel hanya memuat ulang data terbaru dari server Jejak Kinerja. Untuk menarik data dari portal OSDM, buka panel di halaman portal lalu gunakan tombol impor pada tab **Rencana**, **Log harian**, atau **Realisasi**.

### Deskripsi log yang diimpor terpotong tanda titik-titik

Tampilan kalender OSDM hanya memuat cuplikan deskripsi sekitar 150 karakter. Klik **Ambil detail utuh** terlebih dahulu sebelum mengimpor agar deskripsi lengkap, RHK, Output SKP, kuantitas, satuan, dan tautan bukti ikut tersimpan.

### Gagal mengimpor log atau realisasi karena Rencana SKP belum aktif

Buka halaman **Rencana SKP** di portal OSDM lalu impor Rencana SKP terlebih dahulu di tab **Rencana** sebelum menarik log harian atau realisasi. Untuk penyalinan manual kolom demi kolom tanpa ekstensi, lihat [Log Harian dan Salin Berurutan](/bantuan/04-log-dan-salin-berurutan).
