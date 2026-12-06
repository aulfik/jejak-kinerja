# Rencana Media Sosial, Materi Kampanye Tutup Tahun (TW4 2026 & SKP 2027), dan Audit SEO

Dokumen ini menjadi panduan eksekusi pemasaran Jejak Kinerja (`https://jejakkinerja.id`) untuk periode **7 Desember 2026 sampai 6 Januari 2027**. Momen ini bertepatan dengan dua agenda kerja tahunan ASN dan dosen: penyusunan **Realisasi Triwulan IV dan Tahunan SKP 2026**, lalu penyusunan **Rencana SKP 2027** pada awal Januari.

Seluruh klaim produk dalam dokumen ini merujuk langsung ke fitur yang aktif di produksi:
- Akun baru mendapat 100 kredit gratis tanpa kartu kredit dan kredit tidak hangus.
- Paket kredit sekali bayar terdiri dari Paket Dasar Rp 49.000 (2.000 kredit) dan Paket Hemat Rp 99.000 (5.000 kredit). Pembelian paket otomatis mengaktifkan Ekstensi Chrome pengisi portal e-Kinerja.
- Melihat, mengubah, mengekspor log ke CSV, Salin Berurutan, dan mode demo interaktif di `/demo` tanpa login selalu gratis tanpa memotong kredit.
- Empat kanal kerja tersedia dalam satu akun: aplikasi web (`/catat`, `/log`, `/realisasi`), Bot Telegram (teks, foto, pesan suara), Ekstensi Chrome e-SKP, dan Server MCP (`/api/mcp`, OAuth 2.1 + PKCE, 14 *tools*).
- Kode sumber berlisensi AGPL-3.0, mendukung kunci API pribadi (BYOK), memakai isolasi data Row Level Security (RLS), dan menyamarkan otomatis NIP 18 digit sebelum teks dikirim ke model AI.

## 1. Rencana Pendaftaran Akun Media Sosial Resmi

Gunakan **`halo@jejakkinerja.id`** sebagai email utama pendaftaran seluruh akun media sosial agar kredensial, notifikasi pemulihan, dan korespondensi bisnis terpisah dari email pribadi.

### 1.1. Urutan Prioritas & Pengamanan Handle

Daftarkan akun secara berurutan sesuai daya jangkau ke segmen ASN dan dosen:

| Urutan | Platform | Handle Utama | Handle Cadangan | Tujuan Utama |
|---|---|---|---|---|
| 1 | LinkedIn Page | `jejakkinerja` | `jejak-kinerja` | Menjangkau dosen, peneliti, analis kebijakan, dan pencarian AI |
| 2 | YouTube | `@jejakkinerja` | `@jejakkinerjaid` | Tutorial berdurasi penuh dan YouTube Shorts (terindeks Google) |
| 3 | Instagram | `@jejakkinerja` | `@jejakkinerja.id` | Reels pendek, karusel contoh RHK, dan tautan dari grup WA |
| 4 | TikTok | `@jejakkinerja` | `@jejakkinerja.id` | Penemuan organik video 30 sampai 45 detik di kalangan ASN muda |
| 5 | X (Twitter) | `@jejakkinerja` | `@jejakkinerja_id` | Pembaruan rilis, diskusi BYOK/AGPL-3.0, dan Server MCP |

### 1.2. Profil Siap Salin per Platform

Gunakan satu nama tampilan (`Jejak Kinerja`) dan satu gambar profil (ekspor dari ikon aplikasi `public/icon-512.png`, ukuran `512x512` px). Tautan bio diarahkan ke `/demo` dengan parameter UTM per platform agar sumber kunjungan mudah dibedakan saat analitik dipasang.

#### Instagram (`https://instagram.com/jejakkinerja`)

| Kolom Profil | Isi Siap Salin |
|---|---|
| Nama & Kategori | `Jejak Kinerja` (Perangkat Lunak / Produktivitas) |
| Bio (134 karakter, batas 150) | `Asisten log harian SKP & realisasi ASN/Dosen. Cerita lewat chat, Telegram, atau MCP. AI tidak mengarang angka. Coba gratis 100 kredit.` |
| Tautan & Kontak | `https://jejakkinerja.id/demo?utm_source=instagram&utm_medium=bio` · email `halo@jejakkinerja.id` |

#### TikTok (`https://tiktok.com/@jejakkinerja`)

| Kolom Profil | Isi Siap Salin |
|---|---|
| Nama | `Jejak Kinerja` |
| Bio (79 karakter, batas 80) | `Log harian & realisasi SKP ASN/Dosen lewat chat, Telegram, dan ekstensi Chrome.` |
| Tautan situs | `https://jejakkinerja.id/demo?utm_source=tiktok&utm_medium=bio` *(isi setelah syarat akun bisnis / pengikut terpenuhi; sementara taruh di caption)* |

#### YouTube (`https://youtube.com/@jejakkinerja`)

Channel memakai nama `Jejak Kinerja` dengan handle `@jejakkinerja`, serta tautan banner ke Demo Interaktif (`https://jejakkinerja.id/demo`) dan GitHub (`https://github.com/aulfik/jejak-kinerja`).

```text
Panduan praktis mencatat log harian dan menyusun narasi realisasi SKP (PermenPANRB No. 6/2022) untuk ASN dan dosen dengan Jejak Kinerja.

Coba demo tanpa login: https://jejakkinerja.id/demo?utm_source=youtube&utm_medium=profile
Situs resmi: https://jejakkinerja.id
Kontak resmi: halo@jejakkinerja.id

Jejak Kinerja bersifat open-source (AGPL-3.0), independen, dan tidak berafiliasi dengan BKN, KemenPANRB, Kemdiktisaintek, atau instansi pemerintah mana pun.
```

#### LinkedIn Page (`https://linkedin.com/company/jejakkinerja`)

Siapkan akun LinkedIn pribadi sebagai pengelola halaman terlebih dahulu. Gunakan nama `Jejak Kinerja`, situs web `https://jejakkinerja.id/?utm_source=linkedin&utm_medium=profile`, dan tagline 100 karakter (batas 120): `Asisten dokumentasi log harian SKP dan narasi realisasi untuk ASN serta dosen. Open-source AGPL-3.0.`

```text
Jejak Kinerja membantu ASN (pelaksana, pejabat fungsional, tenaga kependidikan) dan dosen mengubah cerita kegiatan harian menjadi draf log SKP dan narasi realisasi per RHK sesuai PermenPANRB No. 6/2022.

Fitur utama:
- Impor Rencana SKP PDF menjadi daftar RHK terstruktur.
- Catat kegiatan dari web, dikte suara, Bot Telegram, atau Server MCP (OAuth 2.1).
- Susun draf narasi realisasi triwulan dan tahunan tanpa mengarang angka atau bukti.
- Pindahkan data ke portal e-Kinerja dengan Salin Berurutan gratis atau Ekstensi Chrome.

Kode sumber tersedia terbuka di GitHub (AGPL-3.0) dan mendukung kunci API pribadi (BYOK). Jejak Kinerja dikelola independen tanpa afiliasi dengan BKN, KemenPANRB, Kemdiktisaintek, atau instansi pemerintah mana pun.

Demo tanpa login: https://jejakkinerja.id/demo
Kontak: halo@jejakkinerja.id
```

#### X (`https://x.com/jejakkinerja`)

| Kolom Profil | Isi Siap Salin |
|---|---|
| Nama | `Jejak Kinerja` |
| Bio (136 karakter, batas 160) | `Asisten log SKP & realisasi ASN/Dosen (PermenPANRB 6/2022). Catat lewat web, Telegram, MCP. Tanpa mengarang fakta. Open-source AGPL-3.0.` |
| Tautan | `https://jejakkinerja.id/?utm_source=x&utm_medium=bio` |

### 1.3. Checklist Keamanan Akun

1. Daftar memakai `halo@jejakkinerja.id` dengan kata sandi acak yang berbeda untuk setiap platform dan simpan di *password manager*.
2. Aktifkan autentikasi dua faktor (2FA) berbasis aplikasi autentikator di seluruh platform (hindari SMS bila memungkinkan).
3. Simpan kode pemulihan (*backup codes*) di tempat terpisah di luar VPS dan repositori kode.
4. Sematkan 1 postingan pembuka di setiap akun yang langsung mengarah ke `https://jejakkinerja.id/demo`.

### 1.4. Menautkan Akun ke Environment Variables (`.env.local`)

Variabel media sosial sudah dibaca otomatis oleh [src/lib/sosial.ts](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/lib/sosial.ts) dan terhubung ke footer publik, halaman `/kontak`, serta properti `sameAs` pada JSON-LD di [src/lib/seo.ts](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/lib/seo.ts).

1. Tambahkan URL akun yang sudah jadi ke `/opt/jejak-kinerja/.env.local` di VPS (dan `.env.local` lokal bila ingin diuji):

   ```env
   NEXT_PUBLIC_URL_INSTAGRAM=https://instagram.com/jejakkinerja
   NEXT_PUBLIC_URL_TIKTOK=https://tiktok.com/@jejakkinerja
   NEXT_PUBLIC_URL_YOUTUBE=https://youtube.com/@jejakkinerja
   NEXT_PUBLIC_URL_X=https://x.com/jejakkinerja
   NEXT_PUBLIC_URL_LINKEDIN=https://linkedin.com/company/jejakkinerja
   ```

   Kosongkan atau biarkan belum diisi untuk platform yang belum dibuat; sistem hanya menampilkan tautan yang terisi URL `http`/`https` yang valid.

2. Rebuild dan restart service di VPS agar variabel `NEXT_PUBLIC_*` ikut masuk ke bundel halaman statis:

   ```bash
   ssh lighthouse "cd /opt/jejak-kinerja && npm run build && sudo systemctl restart jejak-kinerja"
   ```

3. Cek halaman `https://jejakkinerja.id/kontak` dan footer beranda untuk memastikan ikon serta kartu media sosial sudah muncul.

## 2. Materi Marketing Pertama: Tutup Tahun TW4 2026 & Rencana SKP 2027

### 2.1. Empat Varian Pesan Sebar Grup WhatsApp & Telegram

Semua pesan di bawah berbentuk teks polos tanpa format Markdown agar langsung rapi saat ditempel ke WhatsApp atau Telegram.

#### Varian A: Grup Dosen, Prodi, atau Fakultas

```text
Rekan-rekan dosen, menjelang tutup tahun Realisasi TW4 dan Tahunan SKP 2026 (plus persiapan Rencana SKP 2027 di Januari nanti), ada alat bantu ringan untuk merapikan log harian dan narasi realisasi per RHK.

Namanya Jejak Kinerja (https://jejakkinerja.id). Cara pakainya cukup ketik atau rekam cerita kegiatan sehari-hari, misalnya mengajar kelas, bimbingan, rapat akreditasi, atau draf artikel penelitian. Sistem memetakan ke RHK yang tepat, lalu di akhir triwulan tinggal klik untuk merangkumnya menjadi narasi realisasi sesuai PermenPANRB No. 6/2022.

Beberapa hal yang membuatnya aman dipakai dosen:
- Tidak mengarang angka, tanggal, atau bukti di luar catatan Anda sendiri.
- Semua hasil berstatus draf yang Anda periksa dulu sebelum disalin ke e-Kinerja / OSDM.
- Bisa langsung dicoba tanpa daftar akun di https://jejakkinerja.id/demo?utm_source=wa_dosen&utm_medium=group

Kalau mau dipakai langsung dengan data sendiri, akun baru mendapat 100 kredit gratis tanpa kartu kredit. Proyek ini juga open-source (AGPL-3.0) dan independen, bukan aplikasi resmi instansi.
```

#### Varian B: Grup ASN Pelaksana, Fungsional, dan Kepegawaian Instansi

```text
Selamat beraktivitas Bapak/Ibu ASN. Memasuki minggu-minggu akhir pengisian Realisasi TW4/Tahunan SKP 2026 dan persiapan Rencana SKP 2027, bagi yang sering lupa mencatat aktivitas bulanan saat mau mengisi e-Kinerja, silakan coba Jejak Kinerja:

https://jejakkinerja.id/demo?utm_source=wa_asn&utm_medium=group

Di halaman demo tersebut Bapak/Ibu bisa melihat contoh langsung cara kerjanya tanpa perlu login:
1. Unggah atau tempel Rencana SKP untuk mengekstrak RHK.
2. Catat aktivitas lewat chat web atau pesan suara Bot Telegram setelah kegiatan selesai.
3. Rangkum puluhan log menjadi draf narasi realisasi per RHK.
4. Pindahkan ke portal e-Kinerja dengan fitur Salin Berurutan (gratis) atau Ekstensi Chrome.

Privasi data dijaga dengan isolasi per akun (RLS), berkas bukti tetap di Google Drive pribadi, dan NIP 18 digit disamarkan otomatis sebelum diproses AI. Tersedia 100 kredit gratis untuk mencoba.
```

#### Varian C: Pesan Personal ke Rekan Dekat atau Operator Kepegawaian

```text
Mas/Mbak, lagi mulai nyicil rekap Realisasi TW4 atau siapin Rencana SKP 2027? Saya bikin aplikasi bantu namanya Jejak Kinerja supaya tidak pusing ngerangkai kalimat log dan realisasi dari nol.

Boleh coba klik-klik dulu versi demonya di https://jejakkinerja.id/demo tanpa daftar akun. Kalau ada masukan soal format RHK atau bahasa realisasinya, kabari saya ya.
```

#### Varian D: Status WhatsApp & Pengumuman Singkat Kanal Telegram

```text
Desember waktunya rekap Realisasi TW4 & Tahunan SKP 2026, Januari lanjut Rencana SKP 2027.

Catat kegiatan cukup lewat chat atau pesan suara Telegram, AI rapikan per RHK tanpa mengarang angka, lalu salin ke e-Kinerja.

Coba demonya tanpa login:
https://jejakkinerja.id/demo?utm_source=status_wa&utm_medium=social
```

### 2.2. Tiga Naskah Video Pendek (30 sampai 45 Detik)

Seluruh naskah berdurasi 35 sampai 40 detik dalam format vertikal `9:16` untuk TikTok, Instagram Reels, dan YouTube Shorts. Rekam layar langsung dari `/demo` atau akun uji memakai data fiktif `Rina Kartika, S.E.` atau `Dosen ASN` (jangan pernah merekam data atau NIP asli).

#### Video 1 (35 detik): "Rekap Realisasi TW4 & Tahunan tanpa Begadang"

| Waktu | Visual Layar | Teks di Layar | Narasi Lisan (*Voiceover*) |
|---|---|---|---|
| 0:00 sampai 0:05 | Rekam layar kotak kosong realisasi e-SKP atau daftar log menumpuk | TW4 2026: masih bingung rangkai narasi SKP? | "Akhir tahun waktunya isi Realisasi TW4 dan Tahunan SKP, tapi bingung merangkum puluhan catatan kerja jadi satu paragraf rapi?" |
| 0:05 sampai 0:15 | Buka `/demo/catat`, kirim 1 kalimat cerita santai, muncul kartu draf RHK | Cerita santai -> draf RHK otomatis | "Di Jejak Kinerja, setiap selesai kerja Anda tinggal cerita lewat chat atau pesan suara. Sistem otomatis memetakan aktivitas, volume, dan buktinya ke RHK yang sesuai." |
| 0:15 sampai 0:28 | Pindah ke `/demo/realisasi`, klik susun narasi untuk TW4/Tahunan | 1 klik rangkum log asli Anda | "Pas tutup triwulan, tinggal klik susun narasi. Semua angka dan bukti diambil dari log Anda sendiri, tanpa mengarang fakta baru." |
| 0:28 sampai 0:35 | Tampilkan tombol Salin Berurutan dan URL `jejakkinerja.id/demo` | Coba demo tanpa login | "Setelah dicek, tinggal salin ke e-Kinerja. Anda bisa langsung coba demonya tanpa login di jejakkinerja.id/demo." |

Caption Instagram, TikTok, dan YouTube Shorts:
  ```text
  Akhir tahun tidak perlu mengulang-ulang catatan dari awal lagi saat menyusun Realisasi TW4 dan Tahunan SKP 2026.

  Ceritakan kegiatan harian lewat chat, periksa draf per RHK, lalu rangkum narasi realisasinya dalam satu kali klik tanpa mengarang angka.

  Coba sendiri di https://jejakkinerja.id/demo (gratis, tanpa perlu login).

  #SKP2026 #eKinerja #ASN #DosenASN #JejakKinerja
  ```

#### Video 2 (35 detik): "Catat Log SKP dari HP Pakai Pesan Suara Telegram"

| Waktu | Visual Layar | Teks di Layar | Narasi Lisan (*Voiceover*) |
|---|---|---|---|
| 0:00 sampai 0:06 | Rekam layar HP membuka chat Bot Telegram setelah rapat | Habis rapat, langsung catat dari HP | "Sering lupa apa saja kerjaan minggu lalu pas mau isi log harian SKP?" |
| 0:06 sampai 0:18 | Tahan tombol mic di Telegram, kirim pesan suara 5 detik soal rapat SOP | Kirim pesan suara atau teks di Telegram | "Daripada ditunda sampai lupa, langsung kirim pesan suara atau foto notula ke Bot Telegram Jejak Kinerja." |
| 0:18 sampai 0:28 | Bot membalas kartu draf `U-3`, lalu buka daftar `/log` di web | Langsung jadi draf log U-3 | "Dalam hitungan detik, suaranya ditranskrip dan disusun jadi draf log lengkap dengan satuan kegiatan serta daftar bukti dukungnya." |
| 0:28 sampai 0:35 | Tampilkan halaman `/fitur/telegram` dan ajakan coba gratis | 100 kredit gratis di jejakkinerja.id | "Begitu sampai kantor tinggal periksa lalu setujui. Coba gratis 100 kredit di jejakkinerja.id." |

Caption Instagram, TikTok, dan YouTube Shorts:
  ```text
  Baru selesai rapat atau tugas lapangan? Tidak perlu tunggu buka laptop untuk mencatat kegiatan SKP.

  Kirim pesan suara, foto, atau teks ke Bot Telegram Jejak Kinerja. Sistem menyusun draf log harian per RHK yang bisa langsung Anda periksa dan simpan.

  Detail fitur Telegram: https://jejakkinerja.id/fitur/telegram

  #eKinerja #LogHarianSKP #ASN #Dosen #ProduktivitasASN #JejakKinerja
  ```

#### Video 3 (40 detik): "Siapkan Rencana SKP 2027 & Isi Portal 1 Klik"

| Waktu | Visual Layar | Teks di Layar | Narasi Lisan (*Voiceover*) |
|---|---|---|---|
| 0:00 sampai 0:07 | Buka `/rencana/impor` dan unggah PDF Rencana SKP contoh | Persiapan Rencana SKP 2027 dalam 1 menit | "Masuk awal tahun, siap-siap menyusun Rencana SKP 2027 lagi? Jangan input RHK manual dari nol." |
| 0:07 sampai 0:18 | Tunjukkan progress ekstraksi PDF menjadi daftar RHK U-1 sampai T-2 | Ekstrak semua RHK dari PDF SKP | "Unggah berkas PDF Rencana SKP atau tempel teksnya di Jejak Kinerja. Semua RHK utama, tambahan, dan target indikatornya langsung diekstrak otomatis." |
| 0:18 sampai 0:31 | Tampilkan panel Ekstensi Chrome mengisi form portal e-Kinerja | Isi formulir portal lebih cepat | "Saat waktunya memindahkan log harian atau realisasi ke portal e-Kinerja, Anda bisa memakai Salin Berurutan gratis atau Ekstensi Chrome untuk mengisi kolom secara otomatis sebelum Anda klik Simpan." |
| 0:31 sampai 0:40 | Tampilkan halaman depan `jejakkinerja.id` | Coba demo atau daftar gratis | "Coba alur lengkapnya di jejakkinerja.id/demo sebelum tahun kerja 2027 dimulai." |

Caption Instagram, TikTok, dan YouTube Shorts:
  ```text
  Siapkan alur kerja SKP 2027 lebih rapi sejak hari pertama.

  Unggah PDF Rencana SKP untuk mengekstrak daftar RHK, catat kegiatan harian lewat chat, lalu pindahkan ke portal e-Kinerja dengan Salin Berurutan atau Ekstensi Chrome.

  Coba alurnya di https://jejakkinerja.id/demo

  #SKP2027 #RencanaSKP #eKinerja #ASNIndonesia #DosenASN #JejakKinerja
  ```

### 2.3. Dua Draf Postingan Teks Siap Tayang

#### Draf 1: Postingan LinkedIn (untuk Dosen, Peneliti, dan ASN)

```text
Menjelang akhir tahun, dua pekerjaan administratif yang menyita waktu ASN dan dosen selalu sama: merekap Realisasi TW4 dan Tahunan SKP 2026, lalu langsung menyiapkan Rencana SKP 2027.

Masalah utamanya jarang soal tidak bekerja, melainkan lupa rincian kegiatan berbulan-bulan lalu saat harus menuliskannya ke format PermenPANRB No. 6/2022.

Saya membangun Jejak Kinerja (https://jejakkinerja.id) agar pencatatan kegiatan harian cukup dilakukan lewat cerita singkat di web, pesan suara Bot Telegram, atau terhubung langsung ke asisten AI melalui Server MCP.

Tiga prinsip utama yang saya pegang sejak awal:
1. Tidak mengarang angka, tanggal, atau bukti dukung di luar catatan pengguna sendiri.
2. Semua keluaran AI adalah draf; penyimpanan dan pengisian ke portal tetap membutuhkan persetujuan Anda.
3. Privasi dijaga dengan isolasi data Row Level Security (RLS), redaksi otomatis NIP 18 digit sebelum ke model AI, serta tanpa menyimpan berkas bukti di server.

Jejak Kinerja bersifat open-source (AGPL-3.0), mendukung kunci API pribadi (BYOK), dan tidak berafiliasi dengan BKN, KemenPANRB, Kemdiktisaintek, atau instansi pemerintah mana pun.

Jika ingin melihat alurnya tanpa mendaftar, silakan coba halaman demo interaktif (tersedia skenario ASN Fungsional dan Dosen):
https://jejakkinerja.id/demo?utm_source=linkedin&utm_medium=post

Masukan dari rekan-rekan dosen dan ASN sangat terbuka, baik lewat komentar maupun halo@jejakkinerja.id.
```

#### Draf 2: Utas X / Thread (5 Cuitan untuk Audiens Teknis & Pengguna AI/MCP)

```text
[1/5]
ASN dan dosen di Indonesia punya rutinitas tahunan yang sama: mencatat log harian dan menyusun realisasi SKP (PermenPANRB 6/2022).

Saya merilis Jejak Kinerja (open-source AGPL-3.0), asisten log SKP yang sekarang bisa dihubungkan langsung ke Claude, ChatGPT, atau Cursor lewat Remote MCP Server.

[2/5]
Endpoint MCP-nya berjalan di https://jejakkinerja.id/api/mcp memakai Streamable HTTP, mendukung OAuth 2.1 + PKCE (RFC 9728 / 8414) maupun Bearer Token statis, serta menyediakan 14 tools baca dan tulis.

Anda bisa bertanya ke asisten AI: "Cek hari kerja Oktober yang belum ada log, lalu siapkan draf untuk rapat tadi pagi."

[3/5]
Pagar keamanannya dibuat ketat:
- Isolasi data penuh lewat PostgreSQL Row Level Security (RLS).
- NIP 18 digit disamarkan otomatis sebelum teks dikirim ke LLM.
- Alat baca/ekspor CSV gratis tanpa potong kredit, sedangkan tool simpan/ubah wajib konfirmasiPengguna: true.

[4/5]
Selain MCP, ada tiga cara lain yang tetap terhubung ke akun yang sama:
- Aplikasi web (impor PDF Rencana SKP, dikte suara, lampiran Google Drive).
- Bot Telegram (terima teks, foto, dan pesan suara).
- Ekstensi Chrome & fitur Salin Berurutan untuk mengisi portal e-Kinerja.

[5/5]
Untuk self-hosted atau pengguna yang ingin memakai API key sendiri (Anthropic/OpenAI), tersedia fitur BYOK.

Coba demonya tanpa login di https://jejakkinerja.id/demo atau baca spesifikasi MCP di https://jejakkinerja.id/llms.txt
```

### 2.4. Kalender Eksekusi 30 Hari (7 Des 2026 sampai 6 Jan 2027)

| Pekan | Fokus Momen | Tugas Utama | Target Kanal |
|---|---|---|---|
| Pekan 1 (7 sampai 13 Des 2026) | Penyiapan kanal & pengenalan awal | Daftar 5 akun medsos memakai `halo@jejakkinerja.id`, pasang `NEXT_PUBLIC_URL_*` di VPS, unggah postingan LinkedIn & Utas X, kirim Varian C ke 10 rekan dekat untuk umpan balik awal | LinkedIn, X, WA personal |
| Pekan 2 (14 sampai 20 Des 2026) | Gelombang 1: Realisasi TW4 2026 | Tayangkan Video 1 (TW4 2026) di TikTok/Reels/Shorts, sebar Varian A ke grup dosen dan Varian B ke grup ASN, ajukan indeks di Bing Webmaster Tools & Brave Search | TikTok, IG Reels, YT Shorts, Grup WA/TG |
| Pekan 3 (21 sampai 27 Des 2026) | Gelombang 2: Catat cepat & keamanan | Tayangkan Video 2 (Bot Telegram voice note), sebar Varian D di status WA, terbitkan artikel panduan baru khusus contoh realisasi TW4 & tutup tahun 2026 | TikTok, IG, YT, Blog/Bantuan |
| Pekan 4 (28 Des 2026 sampai 6 Jan 2027) | Transisi ke Rencana SKP 2027 | Tayangkan Video 3 (Impor PDF SKP 2027 & Ekstensi Chrome), bagikan panduan Rencana SKP 2027 di LinkedIn dan grup dosen/ASN | Semua kanal |

## 3. Laporan Audit SEO & AI Search (GEO) `https://jejakkinerja.id`

Audit ini disusun berdasarkan pemeriksaan HTTP langsung pada `https://jejakkinerja.id`, pemindaian seluruh rute publik, dan peninjauan konfigurasi metadata pada **7 Desember 2026**.

### 3.1. Hasil Pengukuran Teknis Live (7 Desember 2026)

| Aspek | Hasil Pengukuran | Status |
|---|---|---|
| Protokol & Keamanan Transport | HTTP/2 + HSTS (`max-age=63072000; includeSubDomains`) | Baik |
| Konsistensi `www` ke non-`www` | `https://www.jejakkinerja.id` merespons `301` ke `https://jejakkinerja.id/` | Baik |
| Header Keamanan | `CSP`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` aktif | Baik |
| `robots.txt` | Mengizinkan `/`, `/fitur`, `/bantuan`, `/tentang`, `/kontak`, `/privasi`, `/syarat`, `/llms.txt`; memblokir rute privat aplikasi | Baik |
| `sitemap.xml` | Memuat 30 URL kanonis publik (termasuk `/fitur/telegram` dan `/fitur/mcp`) | Baik |
| Halaman `/demo` | Sengaja dipasang `noindex, follow` agar demo fiktif tidak menduplikasi halaman utama | Baik |
| Indeks Google (`site:jejakkinerja.id`) | Halaman utama, kebijakan privasi, dan beberapa halaman produk sudah terindeks dan dikutip ringkas | Perlu diperkuat |
| Dokumen AI (`/llms.txt`) | Aktif, status `200`, memuat harga, halaman publik, 17 artikel bantuan, dan spesifikasi MCP | Baik |

### 3.2. Temuan Audit & Perbaikan yang Sudah Diterapkan di Kode

1. **[Tinggi] Halaman `/fitur/*`, `/bantuan/*`, `/tentang`, dan `/kontak` sebelumnya tidak punya `og:image` maupun `twitter:image`**
   - *Dampak*: saat tautan artikel bantuan atau fitur dibagikan di grup WhatsApp, Telegram, X, atau LinkedIn, pratinjau tautan tampil tanpa gambar sehingga kurang menarik diklik.
   - *Perbaikan diterapkan*: `buatMetadataPublik()` di [src/lib/seo.ts](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/lib/seo.ts) kini menyertakan `openGraph.images` dan `twitter.images` ke `/opengraph-image` (`1200x630`).

2. **[Tinggi] `Organization` pada JSON-LD belum menghubungkan `sameAs` ke akun media sosial resmi**
   - *Dampak*: Google Knowledge Graph dan mesin pencari AI tidak dapat mengonfirmasi hubungan resmi antara `jejakkinerja.id` dengan akun GitHub serta akun media sosialnya.
   - *Perbaikan diterapkan*: `jsonLdWebSite()`, `jsonLdContactPage()`, dan `jsonLdArtikel()` di [src/lib/seo.ts](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/lib/seo.ts) kini menyertakan `sameAs` otomatis dari `bacaTautanSosial()`. Begitu `NEXT_PUBLIC_URL_*` diisi di VPS, seluruh profil resmi otomatis tercatat di schema.

3. **[Sedang] Title dan deskripsi di `/fitur`, `/fitur/[slug]`, dan `/bantuan` terlalu pendek atau melebihi batas SERP**
   - *Kondisi sebelumnya*: `/fitur` punya title 71 karakter dan deskripsi 199 karakter (terpotong di Google), sementara `/fitur/catat` hanya 30 karakter tanpa kata kunci SKP.
   - *Perbaikan diterapkan*: title dan deskripsi pada [src/app/fitur/page.tsx](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/app/fitur/page.tsx), [src/app/fitur/[slug]/page.tsx](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/app/fitur/[slug]/page.tsx), [src/app/bantuan/page.tsx](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/app/bantuan/page.tsx), dan [src/app/bantuan/[slug]/page.tsx](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/app/bantuan/[slug]/page.tsx) dirapikan ke kisaran optimal (judul ≤ 60 karakter, deskripsi ≤ 160 karakter).

### 3.3. Tindakan Lanjutan Non-Kode (Indeks & AI Search)

1. **Daftarkan situs ke Bing Webmaster Tools & Brave Search**:
   - Pencarian web ChatGPT dan Microsoft Copilot mengambil data dari indeks Bing; fitur pencarian Claude memakai indeks Brave.
   - Buka Bing Webmaster Tools, impor properti langsung dari Google Search Console, lalu kirimkan `https://jejakkinerja.id/sitemap.xml`.
   - Buka `search.brave.com/submit-url` untuk mengirimkan halaman utama, `/fitur`, dan artikel bantuan populer agar ikut terindeks di Brave.
2. **Aktifkan pemeriksaan *Generative AI performance* di Google Search Console**:
   - Pantau halaman bantuan mana yang mendapat tayangan di Google AI Overviews, terutama artikel istilah SKP dan contoh narasi realisasi.
3. **Tambahkan tanggal pembaruan dan artikel musiman berikutnya**:
   - Cantumkan keterangan pembaruan tahun (`Diperbarui Desember 2026`) pada artikel panduan bernilai pencarian tinggi seperti `11-contoh-log-harian-skp.md` dan `12-panduan-narasi-realisasi-triwulan.md` karena mesin AI memprioritaskan sumber bertanggal jelas.
   - Siapkan 2 artikel panduan baru di `konten/bantuan/` untuk menangkap trafik Januari 2027: panduan khusus menyusun dan mengimpor Rencana SKP 2027 serta panduan cara mengisi e-Kinerja untuk dosen triwulanan.

### 3.4. Peta Kata Kunci Prioritas (Desember 2026 sampai Januari 2027)

| Kluster Pencarian | Contoh Kata Kunci Target | Halaman Tujuan |
|---|---|---|
| Realisasi tutup tahun | contoh narasi realisasi SKP triwulan 4, cara mengisi realisasi tahunan e-Kinerja, bahasa hasil SKP PermenPANRB 6 2022 | `/bantuan/12-panduan-narasi-realisasi-triwulan`, `/fitur/realisasi` |
| Log harian ASN | contoh log harian e-Kinerja PNS PPPK, cara catat aktivitas harian SKP | `/bantuan/11-contoh-log-harian-skp`, `/fitur/catat` |
| Segmen Dosen | cara mengisi SKP dosen OSDM Kemdiktisaintek, contoh RHK dosen triwulan, catatan pengajaran dan penelitian SKP | `/`, `/bantuan/02-impor-rencana-skp` |
| Rencana SKP tahun baru | cara membuat Rencana SKP 2027, impor Rencana SKP PDF ke RHK | `/bantuan/02-impor-rencana-skp`, `/demo/rencana` |
| Otomasi & Integrasi | catat SKP lewat Bot Telegram, ekstensi Chrome e-Kinerja BKN, MCP server SKP | `/fitur/telegram`, `/fitur/ekstensi`, `/fitur/mcp`, `/llms.txt` |
