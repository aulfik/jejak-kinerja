# Rencana Arsitektur dan Implementasi Multi-Portal: OSDM Kemdiktisaintek dan e-Kinerja BKN

Dokumen ini memetakan rencana perluasan **Jejak Kinerja** per **30 Desember 2026** dari dukungan satu portal (`osdm.kemdiktisaintek.go.id/skp/*`) menjadi arsitektur multi-portal yang mendukung seluruh ASN pengguna **e-Kinerja BKN** (`kinerja.bkn.go.id/*`). Rencana mencakup model data inti, lapisan AI, validasi portal, antarmuka web, kontrak API, dan Ekstensi Chrome Manifest V3 dalam empat tahap terukur.

Basis kode saat ini memuat 51 berkas migrasi (`0000` sampai `0050`, terakhir [20261225000050_minor_klaim_pembayaran_penulis.sql](../supabase/migrations/20261225000050_minor_klaim_pembayaran_penulis.sql)). Penulisan dokumen ini memadukan dua sumber: (1) hasil penelusuran baca-saja portal `kinerja.bkn.go.id` serta inspeksi bundle frontend publik (`app.js`) per 30 Desember 2026, dan (2) [Buku Panduan Aplikasi eKinerja BKN](./Buku%20Petunjuk%20Kinerja%20V.17012023%20Last%20Version.pdf) (`V.17012023`, tanggal versi pada nama berkas 17 Januari 2023, 46 halaman, Badan Kepegawaian Negara; rujukan lokal di folder `docs/` yang tidak di-commit ke repositori dan tercantum di `.gitignore`). Dokumen ini menjadi acuan resmi tim untuk pengembangan multi-portal pada repositori. Seluruh aturan keselamatan proyek tetap berlaku: manusia menekan tombol simpan akhir, AI hanya menyiapkan draf tanpa mengarang fakta, isolasi multi-tenant memakai RLS, dan data pribadi sensitif disamarkan sebelum dikirim ke penyedia AI.

## 1. Ringkasan Eksekutif dan Keputusan Produk

Bagian ini merangkum tujuan ekspansi dan tiga keputusan produk yang menjadi dasar desain seluruh tahap berikutnya.

| Keputusan | Pilihan yang Ditetapkan | Alasan Teknis dan Produk |
|---|---|---|
| Cakupan Tahap 1 e-Kinerja BKN | **Impor SKP + Rencana Aksi + Bukti Dukung jamak + Realisasi dan Sumber Data** (modul `Progress Harian` di `/kinerja_harian` ditunda ke Tahap 4) | Keempat komponen tersebut berlaku bagi seluruh ASN pengguna e-Kinerja BKN, sedangkan `Progress Harian` hanya aktif pada instansi yang menyalakan `is_kinerja_harian == "1"`. Kolom opsionalnya tetap disiapkan sejak migrasi Tahap 1 agar tidak perlu merombak skema nanti. |
| Identitas Portal | Disimpan di level **`rencana_skp.portal`** (`'osdm'` atau `'bkn'`) dengan nilai bawaan `'osdm'`, ditambah **`profiles.portal_bawaan`** yang **nullable tanpa default** | Satu akun ASN dapat menyimpan arsip SKP OSDM lama dan SKP e-Kinerja BKN baru secara berdampingan saat terjadi mutasi atau perubahan kebijakan instansi. Nilai `null` pada `profiles.portal_bawaan` menandai preferensi belum ditetapkan secara eksplisit (aplikasi membacanya sebagai `portal_bawaan ?? "osdm"`), sehingga impor SKP pertama dapat mengisi otomatis tanpa menimpa pilihan manual pengguna. |
| Distribusi Ekstensi Chrome | **Satu paket ekstensi Manifest V3 multi-portal** dengan adaptor terpisah (`adaptor-osdm` dan `adaptor-bkn`) | Selaras dengan kebijakan P19 pada [ekstensi/README.md](../ekstensi/README.md) (nama, deskripsi, dan ikon tanpa nama instansi), menyederhanakan proses tinjauan Chrome Web Store, dan menjaga `content_scripts` terisolasi per `matches` host. Skrip [scripts/bangun-ekstensi.cjs](../scripts/bangun-ekstensi.cjs) mendapat opsi `--portal semua\|osdm\|bkn` untuk kebutuhan pengembangan dan pengujian lokal. |

## 2. Perbandingan Teknis Portal: OSDM vs e-Kinerja BKN

Pemisahan arsitektur multi-portal bertumpu pada perbedaan struktural antara kedua portal, terutama pada framework antarmuka, siklus periode, dan batas karakter formulir.

### 2.1 Perbandingan Arsitektur dan Model Kerja

Tabel berikut merangkum perbedaan utama yang memengaruhi skema basis data, prompt AI, dan Ekstensi Chrome.

| Aspek | OSDM Kemdiktisaintek (`osdm.kemdiktisaintek.go.id/skp/*`) | e-Kinerja BKN (`kinerja.bkn.go.id/*`) |
|---|---|---|
| Arsitektur Frontend | MPA berbasis jQuery, Bootstrap 4, Summernote, Select2, dan `evoCalendar` | SPA berbasis **Vue 3.1.3** (build Laravel Mix/Webpack), **VeeValidate**, **Yup**, Bootstrap 5, Feather Icons, Choices.js, dan `vue-select` |
| Autentikasi | Sesi web internal portal | SSO OpenID Connect (Keycloak) di `sso-siasn.bkn.go.id` (`realm=public-siasn`, `client_id=si-kinerja`) dengan *silent SSO check* iframe |
| Format ID Resource | Integer/ID internal DOM portal | `skp_id`, `rhk_id`, `pembinaan_id`, dan `unor_id`: 32 karakter heksadesimal tanpa tanda hubung; `periode_id`: `YYYY-<32-hex>` |
| Jumlah SKP Aktif per Tahun | Satu SKP aktif per `(user_id, tahun)` | Dapat lebih dari satu SKP dalam tahun yang sama akibat mutasi, perpindahan unit kerja, atau pergantian pejabat penilai |
| Periode Penilaian | `TW1` sampai `TW4` dan `Tahunan` | Fleksibel: **Bulanan** (mis. Januari sampai Desember, umumnya bertenggat tanggal 15 bulan berikutnya), **Triwulanan**, atau **Final** |
| Granularitas Realisasi dan Bukti | Per RHK | Per **indikator (`skp_indikator_id`)**; satu RHK dapat memuat beberapa aspek dan indikator |
| Log Harian di Portal | Ada dan wajib lewat kalender harian (`evoCalendar`) | Opsional per instansi lewat flag `is_kinerja_harian == "1"` (`/kinerja_harian/{skp_id}/{periode}/0`). Log harian Jejak Kinerja tetap berfungsi sebagai sumber data penyusunan Realisasi, Sumber Data, dan Bukti Dukung. |
| Bentuk Realisasi | Narasi satu paragraf (batas aplikasi 2.000 karakter) | Capaian ringkas **`maxlength="45"`** ditambah field terpisah `sumber_data` (`maxlength="255"`) |
| Bentuk Bukti Dukung | Satu tautan folder Drive per log/RHK | Daftar satu-ke-banyak berisi pasangan **Nama Bukti Dukung** + **URL eksternal** (bukan unggah berkas ke server BKN) |
| Endpoint Baca Utama | Pembacaan DOM halaman dan fungsi `page-bridge` | REST JSON di bawah `/api/`: `GET /api/skp_awal`, `GET /api/skp/{skp_id}?master=1`, `GET /api/rhk/{rhk_id}?bagian=individu`, `GET /api/skp/{skp_id}/penilaian?master=1`, `GET /api/skp/{skp_id}/navigasi_periode`, `GET /api/skp/{skp_id}/penilaian/{periode_id}/rencana_aksi`, `GET /api/skp/{skp_id}/penilaian/{periode_id}/eviden?master=1` |

### 2.2 Spesifikasi Eksak Tiga Modal Tulis e-Kinerja BKN

Seluruh modal tulis pada e-Kinerja BKN memakai **Bootstrap 5 Modal** (`div.modal.show`, tombol tutup kanan atas `button.btn-close`, tombol footer batal `Close` dengan kelas `button.btn.btn-light-secondary`, dan tombol simpan `OK` dengan kelas `button.btn.btn-primary`). Tidak ada modal yang memakai `<textarea>` atau *rich-text editor*; seluruh input teks menggunakan `<input class="form-control">`.

| Modal dan Rute | Field (`name`) | Label Persis di UI | Tipe Elemen | Batas dan Validasi | Catatan Perilaku dan Endpoint |
|---|---|---|---|---|---|
| **Tambah / Edit Rencana Aksi** (`/skp/{skp_id}/penilaian/{periode_id}/rencana_aksi`) | `deskripsi` | `RENCANA AKSI` | `<input class="form-control">` | `maxlength="255"` | Pada mode Tambah muncul dropdown `Saran dari periode lain` (`select.saran-periode-pilih`). Modal terikat langsung ke baris RHK tempat tombol `Tambah` diklik. |
| *(mode standar)* | `target` | `TARGET` | `<input class="form-control">` | `maxlength="255"` | Menerima angka dan satuan dalam satu teks (contoh: `87%`, `250 Bidang`). |
| *(mode `is_kinerja_harian == "1"`)* | `skp_indikator_id`, `is_trajectory`, `target_renaksi`, `satuan_renaksi` | Pilih Indikator (`tahun > 2025`), Radio Trajectory/Non-Trajectory, Target, Satuan | `<select>`, radio (`"1"`/`"0"`), `<input type="number">`, `<input>` | `satuan_renaksi` `maxlength="25"` | Hanya tampil bila instansi mengaktifkan kinerja harian; ditangani pada Tahap 4. |
| **Tambah / Edit Bukti Dukung** (`/skp/{skp_id}/penilaian/{periode_id}/eviden`) | `eviden` | `Nama Bukti Dukung` | `<input class="form-control">` | `maxlength="255"`, wajib diisi | Terikat ke `skp_indikator_id` baris tabel. Tersedia fitur `SaranPeriodeLain`. |
| *(lanjutan)* | `bukti_eviden` | `Bukti Dukung (Link ke file Google Drive/Dropbox/etc)` | `<input class="form-control">` | `maxlength="600"`, wajib, validasi Yup URL `http(s)://` | Dilengkapi tombol `Coba buka link` dan penambahan otomatis awalan `https://` untuk domain valid. Endpoint: `POST /api/skp/{skp_id}/penilaian/{periode}/eviden` dan `PUT .../eviden/{skp_eviden_id}`. |
| **Edit Realisasi** (`/skp/{skp_id}/penilaian/{periode_id}/eviden`) | `realisasi` | `Realisasi` | `<input class="form-control">` | **`maxlength="45"`** | Capaian sangat padat, bukan paragraf narasi. Terikat ke `skp_indikator_id`. |
| *(lanjutan)* | `sumber_data` | `Sumber Data` | `<input class="form-control">` | `maxlength="255"` | Teks bebas (bukan dropdown). Di tabel `/eviden` dirender sebagai `"<realisasi> berdasarkan <sumber_data>"`. Endpoint: `PUT /api/skp/{skp_id}/penilaian/{periode}/realisasi/{skp_indikator_id}`. |

### 2.3 Catatan Operasional Khusus e-Kinerja BKN

Empat perilaku lapangan berikut harus ditangani sejak tahap perancangan adaptor dan antarmuka web:

- Pembatasan jam unduh PDF dan Excel: portal BKN menampilkan banner pemeliharaan yang membatasi jam operasional ekspor PDF dan Excel. Impor SKP langsung dari tab browser lewat Ekstensi Chrome menghilangkan ketergantungan pada jadwal unduh tersebut.
- Guard batas waktu pengisian: jika periode sudah melewati tenggat pada banner `"Batas waktu pengisian eviden dan realisasi SKP untuk periode ini adalah tanggal YYYY-MM-DD"`, klik tombol `Tambah`/`Edit` Bukti Dukung maupun `Edit` Realisasi langsung diblokir oleh `window.alert("Anda melewati batas waktu pengisian eviden dan realisasi")`.
- Struktur `rowspan` pada tabel `/eviden`: tabel `HASIL KERJA` memiliki 10 kolom (`NO.`, `RENCANA HASIL KERJA PIMPINAN YANG DIINTERVENSI`, `RENCANA HASIL KERJA`, `RENCANA AKSI`, `ASPEK`, `INDIKATOR KINERJA INDIVIDU`, `TARGET TAHUNAN`, `BUKTI DUKUNG`, `REALISASI`, `FEEDBACK`) dengan baris pemisah `Utama` dan `Tambahan`. Satu RHK dengan banyak indikator menggabungkan kolom kiri memakai `rowspan`, sehingga pemetaan baris tidak boleh bergantung pada `td:nth-child(k)` secara naif.
- Pembedaan kelas tombol `Edit` di `/eviden`: tombol `Edit` Bukti Dukung di dalam `ul > li` memakai kelas `button.btn.btn-sm.btn-warning` (tanpa `.icon.py-1.px-1`), sedangkan tombol `Edit` Realisasi memakai kelas `button.btn.icon.btn-sm.btn-warning.py-1.px-1`. Tombol `Tambah` Bukti Dukung dan `Tambah` Rencana Aksi memakai `button.btn.icon.btn-sm.btn-success.py-1.px-1`.

### 2.4 Alur Baku e-Kinerja BKN Menurut Buku Panduan BKN

Selain inspeksi portal langsung, alur kerja menyeluruh e-Kinerja BKN dirujuk dari [Buku Panduan Aplikasi eKinerja BKN](./Buku%20Petunjuk%20Kinerja%20V.17012023%20Last%20Version.pdf) (`V.17012023`, tanggal versi 17 Januari 2023, Bab 2 sampai Bab 8). Terdapat perbedaan versi yang wajib diperhatikan: buku panduan (Bab 2, halaman 2 sampai 3) mendokumentasikan akses `https://kinerja.bkn.go.id` memakai **NIP dan Password MySAPK** (reset sandi di `https://mysapk.bkn.go.id`) serta susunan menu lama (`SKP`, `Tim Kerja`, `Monitoring Kurva`, `Monitoring Pengisian`, `Manajemen Unor`, `Manajemen Pegawai`). Sementara itu, inspeksi portal 30 Desember 2026 memperlihatkan autentikasi **SSO OpenID Connect Keycloak** pada `sso-siasn.bkn.go.id` (`realm=public-siasn`, `client_id=si-kinerja`) dan sidebar terbaru. Seluruh rancangan teknis login dan selektor DOM mengikuti kondisi portal 30 Desember 2026, sedangkan buku panduan menjadi rujukan alur kerja Bab 3 sampai Bab 8.

Tabel berikut memetakan alur baku dari buku panduan ke entitas Jejak Kinerja dan cakupan tahap implementasi.

| Bab / Alur (Buku Panduan) | Langkah di e-Kinerja BKN | Padanan di Jejak Kinerja | Cakupan Rencana |
|---|---|---|---|
| Bab 3.1, 3.2, dan 4 (hal. 4 sampai 8) | **Form Setting Periode SKP**: mengisi tanggal **Periode Awal**, **Periode Akhir**, dan **Pendekatan** (`Kuantitatif` atau `Kualitatif`). | `rencana_skp.periode_mulai`, `rencana_skp.periode_akhir`, `rencana_skp.dokumen->>'pendekatan'`, serta hasil impor SKP. | Tahap 1 dan Tahap 2 |
| Bab 3.1, 3.2, dan 4 (hal. 5 sampai 9) | **Tambah RHK dan Indikator**: mengisi Klasifikasi RHK, Jenis RHK (`utama` atau `tambahan`), Rencana Hasil Kerja, dan Penugasan dari. Pada SKP **Kuantitatif**, tambah Indikator berisi Indikator, Target, dan Perspektif; pada SKP **Kualitatif**, hanya Indikator tanpa Target maupun Perspektif. Catatan redaksi: Bab 4 halaman 9 buku panduan menukar istilah Kualitatif dan Kuantitatif pada paragraf indikator; acuan yang diikuti adalah penjelasan Bab 3.1 dan 3.2. | Tabel `rhk` dan JSONB `rhk.indikator_terstruktur` (termasuk `perspektif` dan `targetTeks` yang bersifat opsional). | Tahap 1 dan Tahap 2 |
| Bab 4 dan Bab 5.1 (hal. 8, 11 sampai 13) | **RHK yang dapat diintervensi / Matriks Peran Hasil / Matriks Bawahan** (khusus JPT): Sinkronisasi SKP Bawahan, Tambah Pegawai via NIP, dan Tambah RHK untuk bawahan dengan memilih RHK Atasan yang Diintervensi. | `rhk.rhk_pimpinan`. | Tahap 1 dan Tahap 2 |
| Bab 4.1 dan Bab 5.2 (hal. 9 sampai 10, 13 sampai 14) | **Ajukan SKP dan Persetujuan**: status berubah dari `Draft` menjadi `Persetujuan`; SKP yang sudah diajukan terkunci sampai ditinjau. Atasan hanya dapat melihat SKP bawahan berstatus `Persetujuan` (bukan `Draft`) dan menyetujuinya lewat `Edit Status`. | `rencana_skp.status_portal` (`'draft'`, `'pengajuan'`, `'persetujuan'`). | Tahap 1 dan Tahap 3 |
| Bab 6.1.1 (hal. 15 sampai 16) | **Pengisian Rencana Aksi** per periode penilaian pada menu penilaian SKP. | Tabel `rencana_aksi`, skill AI `rencana-aksi`, dan `adaptor-bkn.js`. | Tahap 1 sampai Tahap 3 |
| Bab 6.1.2 (hal. 16 sampai 17) | **Pengisian Eviden**: mengisi Nama Eviden dan Bukti Eviden berupa tautan Google Drive, Dropbox, atau layanan serupa (pada UI 2026 disebut **Bukti Dukung**). | Tabel `bukti_dukung` dan `adaptor-bkn.js`. | Tahap 1 sampai Tahap 3 |
| Bab 6.1.2 (hal. 17) | **Edit Realisasi dan Sumber Data** pada kolom realisasi di halaman eviden. | `realisasi.indikator_kunci`, `realisasi.teks` (maks 45 karakter), dan `realisasi.sumber_data` (maks 255 karakter). | Tahap 1 sampai Tahap 3 |
| Bab 6.1.3 sampai 6.1.8 (hal. 17 sampai 33) | **Penilaian Bawahan** (`Hasil Penilaian Kinerja` dan `Hasil Perilaku Kerja`), **Lihat Kurva** (kurva merah ideal, kurva hijau realisasi), **Feedback Perilaku Rekan Kerja** (cari pegawai via NIP), **Cetak Form Penilaian dan Dokumen Evaluasi Kinerja Pegawai** (tanda tangan digital memakai Anchor atau tanda tangan basah), **Keberatan** (maks 14 hari kerja sejak penilaian, notifikasi WhatsApp ke Atasan Pejabat Penilai, cek status atau batalkan, revisi oleh Atasan Pejabat Penilai), serta **Pembinaan** (Mentoring, Coaching wajib Tujuan, Fakta, Peluang, dan Langkah, serta Konseling khusus Perilaku Kerja dengan notifikasi WhatsApp). | Bukan alur pelaporan harian pegawai. Cetak evaluasi menjadi kandidat ekspor arsip Tahap 4. | Di luar cakupan Tahap 1 sampai 3 |
| Bab 7 (hal. 34 sampai 37) | **Dashboard Nasional dan Instansi**: `Dashboard Pengisian` (belum buat, draft, sedang pengajuan, persetujuan atau sudah disetujui), `Dashboard Keterlibatan Matriks` (`Matriks 0`, `Matriks 1`, `Matriks >=2`), dan `Dashboard Penilaian` (nasional menampilkan nilai akhir tahun, instansi per periode). Super admin BKN melihat semua instansi; admin instansi melihat instansinya saja. | Pemantauan manajerial kelembagaan BKN. | Di luar cakupan |
| Bab 8 (hal. 38 sampai 41) | **Angka Kredit / PAK**: konversi nilai SKP ke angka kredit, prasyarat menambah atau mengunggah SK PAK 2022 sebelum konversi tahun berikutnya, draft PAK berisi 3 dokumen (`Dokumen Konversi Predikat Kinerja`, `Akumulasi Angka Kredit`, dan `Penetapan Angka Kredit`), persetujuan pejabat penilai, dan integrasi ke Riwayat Angka Kredit SIASN/MyASN. | Alur jabatan fungsional lanjutan di luar pencatatan harian. | Di luar cakupan Tahap 1 sampai 3 (kandidat pasca-Tahap 4) |

### 2.5 Glosarium Istilah Buku Panduan, UI 2026, dan Kode

Beberapa istilah pada Buku Panduan `V.17012023` berbeda penamaan dengan antarmuka portal 30 Desember 2026 maupun kolom di basis data Jejak Kinerja. Tabel berikut menjadi rujukan penyelarasan bagi tim pengembang dan parser impor.

| Istilah Buku Panduan (V.17012023) | Istilah UI 30 Desember 2026 | Kolom atau Objek Kode |
|---|---|---|
| Eviden | Bukti Dukung | tabel `bukti_dukung`, payload portal `eviden` dan `bukti_eviden` |
| Rencana Aksi | Rencana Aksi | tabel `rencana_aksi` |
| Matriks Peran Hasil / Matriks Bawahan | Matriks Peran Hasil (`/skp/{skp_id}/tim_kerja`) | `rhk.rhk_pimpinan` |
| Periode Awal / Periode Akhir | Periode (rentang tanggal mulai sampai akhir SKP) | `rencana_skp.periode_mulai` dan `rencana_skp.periode_akhir` |
| Pendekatan (`Kuantitatif` / `Kualitatif`) | Pendekatan (terlihat pada SKP aktif: `Kuantitatif`) | `rencana_skp.dokumen->>'pendekatan'` (diproyeksikan ke `RencanaAktif.pendekatan`) |
| Form Penilaian dan Dokumen Evaluasi Kinerja Pegawai | Cetak Form Penilaian dan Cetak Dokumen Evaluasi Kinerja | kandidat ekspor arsip Tahap 4 |

## 3. Tahap 1: Fondasi Model Data Inti dan Migrasi Basis Data

Tahap ini memperluas skema [20261101000000_skema_awal.sql](../supabase/migrations/20261101000000_skema_awal.sql) menjadi dua berkas migrasi berurutan setelah nomor `0050`. Penambahan kolom dan tabel bersifat aditif terhadap data eksisting, tetapi penggantian constraint unik `realisasi` dari `(rhk_id, periode, tahun)` menjadi `(rhk_id, indikator_kunci, periode, tahun)` **wajib** disertai pembaruan seluruh jalur `upsert` `realisasi` dan mock test OSDM dalam paket perubahan Tahap 1 yang sama agar PostgreSQL tidak menolak klausa `ON CONFLICT` lama dengan galat `42P10`.

### 3.1 Migrasi `20261230000051_multi_portal_skp_dan_periode.sql`

Migrasi pertama menambahkan identitas portal pada profil (nullable tanpa nilai bawaan agar status "belum ditetapkan" dapat dibedakan) dan rencana SKP, membuka dukungan multi-SKP per tahun bagi portal BKN, menambahkan `diinput_portal_at` beserta indeks parsialnya pada `realisasi`, memperluas granularitas indikator pada `realisasi`, serta mengizinkan kode periode bulanan dan `Final`. Kolom `umpan_balik_atasan` dan `umpan_balik_ditindaklanjuti` dari [20261216000043_realisasi_umpan_balik.sql](../supabase/migrations/20261216000043_realisasi_umpan_balik.sql) langsung dipakai ulang untuk kolom `FEEDBACK` pada `/eviden`.

Sebelum menjalankan migrasi pada basis data produksi maupun staging, verifikasi nama constraint aktual pada `public.realisasi` lewat `\d public.realisasi` atau kueri `pg_constraint`. Blok `do $$ ... end $$;` di bawah mendeteksi nama constraint `check (periode ...)` dan `unique (rhk_id, periode, tahun)` secara dinamis agar tidak gagal diam-diam bila nama otomatis PostgreSQL berbeda.

```sql
-- 1. Preferensi portal bawaan pada profil pengguna (nullable tanpa default).
alter table public.profiles
  add column if not exists portal_bawaan text
  check (portal_bawaan is null or portal_bawaan in ('osdm', 'bkn'));

-- 2. Identitas portal dan rentang periode pada rencana_skp.
alter table public.rencana_skp
  add column if not exists portal text not null default 'osdm'
    check (portal in ('osdm', 'bkn')),
  add column if not exists eksternal_id text
    check (eksternal_id is null or char_length(eksternal_id) <= 64),
  add column if not exists periode_mulai date,
  add column if not exists periode_akhir date,
  add column if not exists label_periode text
    check (label_periode is null or char_length(label_periode) <= 120),
  add column if not exists status_portal text
    check (status_portal is null or char_length(status_portal) <= 40);

-- Ganti indeks unik tunggal agar SKP BKN dapat berjumlah lebih dari satu per tahun.
drop index if exists public.rencana_skp_satu_aktif;

create unique index if not exists rencana_skp_osdm_satu_aktif
  on public.rencana_skp (user_id, tahun)
  where status = 'aktif' and portal = 'osdm';

create unique index if not exists rencana_skp_eksternal_unik
  on public.rencana_skp (user_id, portal, eksternal_id)
  where status = 'aktif' and eksternal_id is not null;

-- 3. Identitas eksternal dan RHK pimpinan pada tabel rhk.
alter table public.rhk
  add column if not exists eksternal_id text
    check (eksternal_id is null or char_length(eksternal_id) <= 64),
  add column if not exists rhk_pimpinan text
    check (rhk_pimpinan is null or char_length(rhk_pimpinan) <= 1000);

create index if not exists rhk_rencana_eksternal_idx
  on public.rhk (rencana_id, eksternal_id)
  where eksternal_id is not null;

-- 4. Perluasan granularitas indikator, sumber_data, diinput_portal_at, dan periode pada realisasi.
alter table public.realisasi
  add column if not exists indikator_kunci text not null default '',
  add column if not exists sumber_data text
    check (sumber_data is null or char_length(sumber_data) <= 255),
  add column if not exists diinput_portal_at timestamptz;

-- Ikuti pola indeks parsial logs_diinput_portal pada migrasi 20261127000025.
create index if not exists realisasi_diinput_portal
  on public.realisasi (user_id)
  where diinput_portal_at is not null;

-- Hapus constraint lama berdasarkan definisi aktual di pg_constraint.
do $$
declare
  v_nama text;
begin
  for v_nama in
    select conname from pg_constraint
    where conrelid = 'public.realisasi'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%periode%'
  loop
    execute format('alter table public.realisasi drop constraint if exists %I', v_nama);
  end loop;

  for v_nama in
    select conname from pg_constraint
    where conrelid = 'public.realisasi'::regclass
      and contype = 'u'
      and pg_get_constraintdef(oid) like '%(rhk_id, periode, tahun)%'
  loop
    execute format('alter table public.realisasi drop constraint if exists %I', v_nama);
  end loop;
end;
$$;

alter table public.realisasi
  add constraint realisasi_periode_check check (
    periode in (
      'TW1', 'TW2', 'TW3', 'TW4', 'Tahunan', 'Final',
      'B01', 'B02', 'B03', 'B04', 'B05', 'B06',
      'B07', 'B08', 'B09', 'B10', 'B11', 'B12'
    )
  );

alter table public.realisasi
  add constraint realisasi_rhk_indikator_periode_tahun_key
    unique (rhk_id, indikator_kunci, periode, tahun);
```

Keputusan untuk baris `portal = 'bkn' and eksternal_id is null` (misalnya hasil impor PDF BKN tanpa ekstensi): di tingkat basis data, baris tersebut **diizinkan berjumlah lebih dari satu** dalam tahun yang sama untuk mendukung skenario mutasi atau pergantian pejabat penilai sebelum pengguna menyambungkan ekstensi. Pencegahan duplikasi dilakukan di lapisan aplikasi (`simpanRencanaDariDraf`) dengan memeriksa kesamaan `(tahun, periode_mulai, periode_akhir)` atau `label_periode`, lalu meminta konfirmasi pengguna apakah ingin merevisi SKP tersebut atau menambahkan SKP baru.

Penyelarasan kontrak kolom `rencana_skp` dengan Buku Panduan BKN `V.17012023` dan UI 30 Desember 2026:

- `periode_mulai` dan `periode_akhir` memetakan langsung field `Periode Awal` dan `Periode Akhir` dari Form Setting Periode SKP (Bab 3.1 dan Bab 4 buku panduan).
- `status_portal` (`text`, maks 40 karakter) menyimpan status SKP yang dikenal di portal dengan normalisasi huruf kecil: `'draft'`, `'pengajuan'`, dan `'persetujuan'` (selaras dengan label portal `"Draft"`, `"Pengajuan"`, dan `"Persetujuan"` pada Bab 4.1, 5.2, dan 7.2 buku panduan serta inspeksi UI 2026). Nilai lain yang mungkin muncul di portal tetap diterima selama tidak melebihi 40 karakter.
- `pendekatan` (`'Kuantitatif' | 'Kualitatif' | null`) diputuskan **tetap disimpan pada JSONB `rencana_skp.dokumen->>'pendekatan'`** (tanpa menambah kolom baru di migrasi `0051`). Keputusan ini selaras dengan [src/lib/ai/impor.ts](../src/lib/ai/impor.ts), [src/app/api/ekstensi/impor/rhk/route.ts](../src/app/api/ekstensi/impor/rhk/route.ts), dan [src/app/api/ekstensi/data/route.ts](../src/app/api/ekstensi/data/route.ts) sehingga tidak menciptakan dua sumber kebenaran.

Kontrak objek JSONB `rhk.indikator_terstruktur` diperluas secara opsional dengan empat properti baru agar tetap serasi dengan data lama:

- `eksternalId?: string`: ID `skp_indikator_id` dari e-Kinerja BKN (32 karakter heksadesimal).
- `indikatorKunci?: string`: kunci stabil untuk mengikat baris `realisasi`, `rencana_aksi`, dan `bukti_dukung` (diisi `eksternalId` bila ada, atau hash/indeks lokal `i-1`, `i-2` saat berasal dari PDF). Nilai kosong `''` khusus untuk realisasi tingkat RHK milik OSDM.
- `targetTeks?: string`: teks target tahunan persis dokumen portal (mis. `"250 Bidang"`, `"87%"`). Bersifat **opsional dan tidak wajib** untuk SKP Kualitatif sesuai Bab 3.2 buku panduan.
- `perspektif?: string`: perspektif indikator untuk SKP Kuantitatif (sesuai Bab 3.1 buku panduan). Bersifat **opsional dan tidak wajib** untuk SKP Kualitatif.

### 3.2 Migrasi `20261230000052_rencana_aksi_dan_bukti_dukung.sql`

Migrasi kedua menambahkan tabel `public.rencana_aksi` dan `public.bukti_dukung` mengikuti pola hardening repositori: kebijakan RLS memakai `user_id = (select auth.uid())` dan indeks parsial `diinput_portal_at` sesuai [20261127000025_indeks_dan_rls_initplan.sql](../supabase/migrations/20261127000025_indeks_dan_rls_initplan.sql), `revoke all ... from anon` sesuai [20261128000028_notifikasi_aktivitas.sql](../supabase/migrations/20261128000028_notifikasi_aktivitas.sql), serta trigger `before update` memakai `public.sentuh_updated_at()` dari [20261101000000_skema_awal.sql](../supabase/migrations/20261101000000_skema_awal.sql). Migrasi ini juga menyiapkan kolom opsional untuk mode Kinerja Harian Tahap 4 dan memperbarui RPC `pindahkan_ke_versi_baru` dari [20261225000048_p2_pindah_log_indikator_dan_tahun_rpc.sql](../supabase/migrations/20261225000048_p2_pindah_log_indikator_dan_tahun_rpc.sql).

```sql
-- 1. Tabel rencana_aksi (satu-ke-banyak per RHK/indikator dan periode).
create table if not exists public.rencana_aksi (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  rhk_id uuid not null references public.rhk (id) on delete cascade,
  indikator_kunci text not null default '',
  periode text not null check (
    periode in (
      'TW1', 'TW2', 'TW3', 'TW4', 'Tahunan', 'Final',
      'B01', 'B02', 'B03', 'B04', 'B05', 'B06',
      'B07', 'B08', 'B09', 'B10', 'B11', 'B12'
    )
  ),
  tahun int not null check (tahun between 2020 and 2100),
  urutan int not null default 1,
  deskripsi text not null check (char_length(deskripsi) between 1 and 255),
  target text not null default '' check (char_length(target) <= 255),
  -- Kolom opsional untuk Tahap 4 (is_kinerja_harian == "1").
  is_trajectory boolean,
  target_angka numeric,
  target_satuan text check (target_satuan is null or char_length(target_satuan) <= 25),
  eksternal_id text check (eksternal_id is null or char_length(eksternal_id) <= 64),
  diinput_portal_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (rhk_id, indikator_kunci, periode, tahun, urutan)
);

create index if not exists rencana_aksi_lookup_idx
  on public.rencana_aksi (user_id, rhk_id, tahun, periode, urutan);

create index if not exists rencana_aksi_diinput_portal
  on public.rencana_aksi (user_id)
  where diinput_portal_at is not null;

create unique index if not exists rencana_aksi_eksternal_unik
  on public.rencana_aksi (user_id, eksternal_id)
  where eksternal_id is not null;

alter table public.rencana_aksi enable row level security;
revoke all on public.rencana_aksi from anon;

create policy "rencana aksi milik sendiri" on public.rencana_aksi
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create trigger rencana_aksi_sentuh_updated_at
  before update on public.rencana_aksi
  for each row execute function public.sentuh_updated_at();

-- 2. Tabel bukti_dukung (satu-ke-banyak tautan + nama per indikator dan periode).
create table if not exists public.bukti_dukung (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  rhk_id uuid not null references public.rhk (id) on delete cascade,
  indikator_kunci text not null default '',
  periode text not null check (
    periode in (
      'TW1', 'TW2', 'TW3', 'TW4', 'Tahunan', 'Final',
      'B01', 'B02', 'B03', 'B04', 'B05', 'B06',
      'B07', 'B08', 'B09', 'B10', 'B11', 'B12'
    )
  ),
  tahun int not null check (tahun between 2020 and 2100),
  nama text not null check (char_length(nama) between 1 and 255),
  url text not null check (char_length(url) between 1 and 600 and url ~* '^https?://'),
  log_id uuid references public.logs (id) on delete set null,
  eksternal_id text check (eksternal_id is null or char_length(eksternal_id) <= 64),
  diinput_portal_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bukti_dukung_lookup_idx
  on public.bukti_dukung (user_id, rhk_id, tahun, periode);

create index if not exists bukti_dukung_log_idx
  on public.bukti_dukung (log_id)
  where log_id is not null;

create index if not exists bukti_dukung_diinput_portal
  on public.bukti_dukung (user_id)
  where diinput_portal_at is not null;

create unique index if not exists bukti_dukung_eksternal_unik
  on public.bukti_dukung (user_id, eksternal_id)
  where eksternal_id is not null;

alter table public.bukti_dukung enable row level security;
revoke all on public.bukti_dukung from anon;

create policy "bukti dukung milik sendiri" on public.bukti_dukung
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create trigger bukti_dukung_sentuh_updated_at
  before update on public.bukti_dukung
  for each row execute function public.sentuh_updated_at();
```

Pada berkas migrasi yang sama, fungsi `public.pindahkan_ke_versi_baru(p_lama uuid, p_baru uuid)` diperbarui agar:

1. Tetap memindahkan `logs` ke RHK baru berkode sama dan mereset `indikator_teks` sesuai perbaikan `REAUDIT-22`.
2. Memindahkan `realisasi` dengan pencocokan `not exists` berbasis `(rhk_id, indikator_kunci, periode, tahun)`.
3. Ikut memindahkan `rencana_aksi` dan `bukti_dukung` ke `rhk_id` baru berkode sama (tanpa menimpa baris `eksternal_id` yang sudah ada).
4. Hanya dipanggil saat pengguna memilih **Revisi Versi SKP Ini**. Ketika pengguna menambahkan **SKP Baru di Tahun Sama** (misalnya karena mutasi atau pergantian pejabat penilai), kedua SKP berdiri sendiri sebagai baris aktif terpisah tanpa menjalankan RPC ini.

### 3.3 Modul TypeScript, Jalur Simpan Realisasi, dan Lapisan Server Inti pada Tahap 1

Perubahan kode Tahap 1 wajib mencakup modul murni, pembaruan klausa `onConflict` realisasi, dan penyesuaian seluruh jalur server yang sebelumnya mengasumsikan satu SKP aktif per tahun. Seluruh uji Vitest eksisting (`npm test`) wajib tetap lulus; baseline jumlah uji diukur ulang saat eksekusi dimulai.

Perubahan modul tipe dan logika murni:

- [src/lib/periode.ts](../src/lib/periode.ts): pertahankan konstanta `PERIODE` lama khusus OSDM (`TW1` sampai `TW4` dan `Tahunan`), lalu tambahkan `PERIODE_BULANAN` (`B01` sampai `B12`), `PERIODE_SEMUA` (gabungan `PERIODE`, `Final`, dan `PERIODE_BULANAN`), `labelPeriode(kode)`, `rentangPeriode(kode, tahun)`, serta `daftarPeriodeUntukEvaluasi(mode: "bulanan" | "triwulanan" | null, portal: "osdm" | "bkn")`.
- [src/lib/portal.ts](../src/lib/portal.ts): tambahkan tipe `JenisPortal = "osdm" | "bkn"`, konstanta batas karakter per portal, serta fungsi `normalisasiUrlBkn()` dan `periksaFormatBkn()`.
- [src/lib/rencana.ts](../src/lib/rencana.ts): perluas tipe `DrafGabung`, `RevisiGabung`, dan kontrak indikator terstruktur dengan properti opsional `portal`, `eksternalId`, `periodeMulai`, `periodeAkhir`, `statusPortal`, `pendekatan`, `rhkPimpinan`, dan `perspektif`.

Pembaruan wajib pada empat berkas untuk mencegah galat PostgreSQL `42P10` sesudah migrasi `0051` mengganti constraint unik `realisasi`:

1. [src/app/api/realisasi/simpan/route.ts](../src/app/api/realisasi/simpan/route.ts): ganti `onConflict: "rhk_id,periode,tahun"` menjadi `onConflict: "rhk_id,indikator_kunci,periode,tahun"` pada jalur utama maupun jalur fallback galat `42703`, dan kirim `indikator_kunci: ""` untuk payload OSDM.
2. [src/app/api/ekstensi/impor/realisasi/route.ts](../src/app/api/ekstensi/impor/realisasi/route.ts): ganti `onConflict` menjadi `"rhk_id,indikator_kunci,periode,tahun"` dan tetapkan `indikator_kunci: ""` bila tidak dikirim.
3. [src/lib/mcp-server.ts](../src/lib/mcp-server.ts): perbarui `upsert` pada tool simpan realisasi agar memakai `onConflict: "rhk_id,indikator_kunci,periode,tahun"` dan mengirim `indikator_kunci: ""` untuk OSDM.
4. [src/app/api/ekstensi/impor/realisasi/__tests__/route.test.ts](../src/app/api/ekstensi/impor/realisasi/__tests__/route.test.ts): sesuaikan ekspektasi mock `opts.onConflict` menjadi `"rhk_id,indikator_kunci,periode,tahun"`.

Pembaruan wajib lapisan server multi-SKP (menghapus asumsi satu rencana aktif per tahun):

- [src/lib/data.ts](../src/lib/data.ts): perluas `SELECT_RENCANA_RHK`, `RencanaAktif`, `RencanaDenganRhkRow`, dan `rapikanRencanaRow` agar mengambil `portal`, `eksternal_id`, `periode_mulai`, `periode_akhir`, `label_periode`, `status_portal`, proyeksi `pendekatan:dokumen->>pendekatan`, serta `rhk.eksternal_id` dan `rhk.rhk_pimpinan`. Perbarui `ambilRencanaAktif(supabase, tahun?, userId?, opsi?: { rencanaId?: string; portal?: JenisPortal })` agar pemilihan satu baris bersifat deterministik dengan urutan prioritas `rencanaId` → `portal` eksplisit / `portal_bawaan` → `created_at desc` memakai `.limit(1)` (bukan `.maybeSingle()` tanpa pengurutan deterministik). Perbarui `ambilRencanaAktifCached` agar kunci `React.cache` menyertakan `rencanaId` dan `portal`, bukan hanya `tahun`. Audit dan perbarui seluruh 62 pemanggil `ambilRencanaAktif` di `src/` beserta route dan server action terkait agar meneruskan `rencanaId` atau `portal` yang dipilih pengguna.
- [src/lib/rencana-server.ts](../src/lib/rencana-server.ts): terima opsi `modeSimpan: "revisi" | "skp_baru"` dan `rencanaIdTarget?: string`. Pada mode `revisi`, ganti kueri `.eq("tahun", draf.tahun).eq("status", "aktif").maybeSingle()` menjadi `.eq("id", rencanaIdTarget)` dan hitung `versi = target.versi + 1`. Pada mode `skp_baru` di tahun yang sama (misalnya mutasi BKN), jangan mengarsipkan SKP aktif lain dan mulai `versi = 1` untuk kontrak SKP baru tersebut; untuk `portal = 'bkn'` tanpa `eksternal_id`, jalankan cek duplikasi aplikasi berdasarkan `(tahun, periode_mulai, periode_akhir)` atau `label_periode`. Simpan `dokumen.pendekatan`, `status_portal` ternormalisasi (`'draft'`, `'pengajuan'`, atau `'persetujuan'`), `periode_mulai`/`periode_akhir`, serta `indikator_terstruktur[].perspektif` secara konsisten. Perbarui `profiles.portal_bawaan` hanya bila nilainya masih `null`.
- [src/lib/transisi-server.ts](../src/lib/transisi-server.ts): ganti `.eq("tahun", baru).eq("status", "aktif").maybeSingle()` agar aman ketika terdapat lebih dari satu SKP aktif pada tahun yang sama (filter `rencanaId`/`portal` atau `.limit(1)` deterministik), serta perluas pengecekan akhir tahun `.in("periode", ["TW4", "Tahunan"])` agar turut mengenali `"Final"` dan `"B12"` bagi SKP BKN.
- [src/lib/notifikasi-server.ts](../src/lib/notifikasi-server.ts): perbarui pemanggilan `ambilRencanaAktif(supabase, tahun)` dan perhitungan pengingat periode agar mendukung multi-SKP serta tenggat bulanan BKN.
- [src/app/api/ekstensi/data/route.ts](../src/app/api/ekstensi/data/route.ts): deduplikasi `daftarTahunRencana`, ganti `semuaRencana.find((r) => r.tahun === tahun)` dengan pemilihan berdasarkan `rencanaId` atau `(portal, tahun)`, dan sertakan `rencanaId` pada respons JSON.

## 4. Tahap 2: Lapisan AI, Validasi Portal, UI Web, dan Kontrak API

Tahap ini menghubungkan skema baru dengan aturan validasi portal, prompt AI yang sesuai karakter e-Kinerja BKN, tampilan web adaptif, serta endpoint REST bagi web maupun Ekstensi Chrome.

### 4.1 Profil Validasi per Portal (`src/lib/portal.ts`)

Seluruh pemeriksaan format sebelum salin atau isi otomatis diarahkan ke tabel batas karakter terpusat berikut.

| Bidang | Batas OSDM | Batas e-Kinerja BKN | Aturan Validasi Tambahan BKN |
|---|---:|---:|---|
| `realisasi` | 2.000 karakter | **45 karakter** | Wajib padat, tanpa baris baru, tanpa kata `berdasarkan` yang menduplikasi `sumber_data`. |
| `sumberData` | (tidak terpisah) | **255 karakter** | Teks bebas; merangkum sumber dokumen/sistem tempat capaian berasal. |
| `rencanaAksi` | (tidak ada) | **255 karakter** | Satu baris ringkas berbasis kata kerja hasil. |
| `targetRencanaAksi` | (tidak ada) | **255 karakter** | Wajib memuat angka dan satuan yang selaras dengan target tahunan IKI. |
| `namaBuktiDukung` | (tidak terpisah) | **255 karakter** | Wajib diisi; deskriptif terhadap berkas/tautan. |
| `urlBuktiDukung` | 500 karakter | **600 karakter** | Wajib valid `http(s)://` setelah `normalisasiUrlBkn()` (otomatis menambah `https://` pada domain valid, selaras dengan validasi modul `8564` di `app.js` BKN). |

Catatan validasi indikator: fungsi `periksaFormatBkn()` **tidak boleh** mewajibkan `targetTeks` atau `perspektif` pada indikator ketika `pendekatan === "Kualitatif"`, karena SKP Kualitatif pada e-Kinerja BKN (Buku Panduan Bab 3.2) hanya berisi teks indikator tanpa target maupun perspektif.

### 4.2 Skema dan Skill AI

Seluruh panggilan AI tetap melewati `redaksiSensitif()`, reservasi kredit atomik (`tahan_kredit`), streaming SSE, dukungan pembatalan (`AbortSignal`), serta aturan persetujuan manusia pada `prompts/SOUL.md`.

1. Realisasi e-Kinerja BKN (perluasan [src/lib/ai/realisasi.ts](../src/lib/ai/realisasi.ts)):
   - Tambahkan `SkemaItemRealisasiBkn` dengan bidang per indikator: `rhkCode`, `indikatorKunci`, `realisasi` (target ketat maks 45 karakter, mis. `"14 laporan bulanan"` atau `"100% (8 kegiatan)"`), `sumberData` (maks 255 karakter), `kandidatBuktiDukung` (array `{ nama, url, logId }` dari tautan yang memang tercatat), `kondisi` (`"terisi" | "perlu bukti" | "dikosongkan"`), `jejak`, `peringatan`, dan `kekurangan`.
   - Tambahkan validator deterministik pasca-generasi: tolak atau tandai peringatan kritis bila `realisasi.length > 45`, dan buang setiap item `kandidatBuktiDukung` yang nilai `url`-nya tidak muncul persis di daftar tautan log harian, `rhk.link_bukti`, atau Drive masukan. Aturan ini mencegah halusinasi tautan bukti.
2. Skill baru `prompts/skills/rencana-aksi/SKILL.md` dan `src/lib/ai/rencana-aksi.ts`:
   - Menerima daftar RHK, IKI, target tahunan, periode target (`B01` sampai `B12`, `TW1` sampai `TW4`), serta riwayat rencana aksi periode sebelumnya (bila ada).
   - Menghasilkan draf butir `rencanaAksi` (`deskripsi <= 255`, `target <= 255`) yang realistis terhadap durasi periode tanpa mengarang penugasan di luar dokumen SKP.
3. Pembaruan [prompts/skills/impor-rencana-skp/SKILL.md](../prompts/skills/impor-rencana-skp/SKILL.md) dan [src/lib/ai/impor.ts](../src/lib/ai/impor.ts):
   - Kenali ciri format cetak PDF e-Kinerja BKN (kolom `RENCANA HASIL KERJA PIMPINAN YANG DIINTERVENSI`, `ASPEK`, `INDIKATOR KINERJA INDIVIDU`, `TARGET TAHUNAN`, `MODEL SKP: JAJF`, `PERIODE PENILAIAN: ... SD ... TAHUN YYYY`).
   - Ekstrak bidang opsional `portal`, `periodeMulai`, `periodeAkhir`, `rhkPimpinan`, `periodeEvaluasi`, `pendekatan`, serta `perspektif` (opsional untuk SKP Kuantitatif; biarkan kosong bersama `targetTeks` pada SKP Kualitatif). Kenali istilah `Eviden` dan `Bukti Dukung` sebagai sinonim.

#### Registrasi Fitur AI `rencana_aksi` pada Infrastruktur Kredit dan Uji Skill

Sebelum menjalankan `npm run skill:uji -- rencana-aksi` maupun endpoint `/api/rencana-aksi/susun`, fitur `'rencana_aksi'` wajib didaftarkan di seluruh lapisan infrastruktur AI dan kredit agar tidak ditolak constraint basis data, tipe TypeScript, atau runner uji skill:

- Migrasi DB Tahap 2 (mis. `supabase/migrations/20261230000053_fitur_ai_rencana_aksi.sql`), mengikuti pola [20261110000022_fitur_impor_log.sql](../supabase/migrations/20261110000022_fitur_impor_log.sql) dan [20261225000049_p3_hardening_db_admin.sql](../supabase/migrations/20261225000049_p3_hardening_db_admin.sql): perluas constraint `ai_usage_fitur_check`, tambahkan cabang `'rencana_aksi'` di `public.perkiraan_kredit(p_fitur text)`, serta perluas daftar validasi fitur pada `public.tahan_kredit(p_fitur text, p_permintaan_id uuid)` dan `public.telegram_tahan_kredit(...)`.
- [src/lib/ai/klien.ts](../src/lib/ai/klien.ts): tambahkan `"rencana_aksi"` ke tipe `Fitur` (dan ke `FiturRevisi` bila alur revisi AI untuk rencana aksi ditambahkan).
- [src/lib/ai/skill.ts](../src/lib/ai/skill.ts): tambahkan `"rencana-aksi"` ke union `NamaSkill`.
- [src/lib/ai/palsu.ts](../src/lib/ai/palsu.ts): tambahkan `"rencana_aksi"` ke union fitur dan implementasikan keluaran simulasi untuk uji lokal/E2E bebas kredit.
- [scripts/pantau/ai.cjs](../scripts/pantau/ai.cjs): daftarkan kunci `rencana_aksi` pada peta `FITUR` dan tambahkan `"rencana-aksi"` ke array modul di `muatModul()`.
- [scripts/pantau/skill-uji.cjs](../scripts/pantau/skill-uji.cjs): pastikan runner mengenali skill `"rencana-aksi"` sehingga tidak keluar dengan galat daftar skill tidak dikenal (`process.exit(1)`).

### 4.3 Pembaruan Antarmuka Web (`src/app/(app)/`)

Antarmuka web tetap sederhana bagi pengguna OSDM dan hanya menampilkan kontrol khusus BKN ketika `rencana.portal === "bkn"` atau saat satu tahun memiliki lebih dari satu SKP aktif.

- Pemilih SKP aktif (`rencanaId`): komponen selektor di `/rencana`, `/log`, `/realisasi`, dan `/catat` yang hanya tampil bila satu tahun memiliki lebih dari satu SKP aktif (mis. menampilkan label periode dan jabatan singkat).
- Halaman `/rencana`: tambahkan lencana portal (`OSDM` atau `e-Kinerja BKN`), opsi simpan **Revisi Versi SKP Ini** vs **Tambah SKP Baru di Tahun Sama**, serta tampilan kolom `RHK Pimpinan` dan butir indikator terstruktur (`targetTeks`).
- Halaman `/realisasi`: tampil adaptif berdasarkan `rencana.portal`. Untuk `osdm`, tampilan narasi 2.000 karakter per RHK dipertahankan seperti sekarang. Untuk `bkn`, pemilih periode menyesuaikan `periode_evaluasi` (`B01` sampai `B12`, atau `TW1` sampai `TW4`, plus `Final`); tersedia dua subtab, yaitu **Rencana Aksi** (daftar per RHK + tombol **Susun Draf dengan AI**) dan **Bukti Dukung & Realisasi** (pengelompokan RHK → Indikator IKI, penghitung karakter langsung `x/45` untuk `Realisasi` dan `x/255` untuk `Sumber Data`, editor daftar `Bukti Dukung` dengan pemilih cepat dari log/Drive atau input manual, tampilan `FEEDBACK` atasan, dan tombol salin cepat per field).
- Halaman `/pengaturan`: baca `profiles.portal_bawaan` (tampilkan bawaan `OSDM` saat nilainya `null`), lalu sediakan pilihan **Portal Bawaan** (`OSDM` atau `e-Kinerja BKN`) yang disimpan secara eksplisit lewat `PATCH /api/pengguna/profil`.

### 4.4 Kontrak API Aplikasi dan Ekstensi

Seluruh endpoint wajib memeriksa sesi pengguna (atau token ekstensi lewat `autentikasiEkstensi`), menerapkan *rate limit*, dan memvalidasi kepemilikan `rhkId`/`rencanaId` melalui RLS.

| Endpoint | Status | Ringkasan Kontrak dan Perubahan |
|---|---|---|
| `GET/POST/PATCH/DELETE /api/rencana-aksi` | Baru | Operasi CRUD rencana aksi per `(rhkId, indikatorKunci, periode, tahun)` dengan validasi panjang `deskripsi <= 255` dan `target <= 255`. |
| `POST /api/rencana-aksi/susun` | Baru | Streaming SSE draf rencana aksi AI untuk periode tertentu (mendukung `AbortSignal` dan reservasi kredit fitur `'rencana_aksi'`). |
| `GET/POST/PATCH/DELETE /api/bukti-dukung` | Baru | Operasi CRUD daftar tautan bukti dukung (`nama <= 255`, `url <= 600` yang sudah dinormalisasi `https://`, tautan opsional `logId`). |
| [POST /api/realisasi](../src/app/api/realisasi/route.ts) | Diperbarui | Ganti `z.enum(PERIODE)` ke `z.enum(PERIODE_SEMUA)` (validasi periode sesuai portal rencana). Dukung mode `bkn` (`indikatorKunci`, `sumberData`, batas `realisasi <= 45`, kandidat `buktiDukung` dari log, dan skema `SkemaItemRealisasiBkn`). |
| [POST /api/realisasi/simpan](../src/app/api/realisasi/simpan/route.ts) | Diperbarui | Ganti `z.enum(PERIODE)` ke `z.enum(PERIODE_SEMUA)`, terima `indikatorKunci` dan `sumberData`, gunakan `onConflict: "rhk_id,indikator_kunci,periode,tahun"` di jalur utama maupun fallback galat `42703`, dan tegakkan batas `45` karakter untuk portal `bkn`. |
| [POST /api/realisasi/revisi](../src/app/api/realisasi/revisi/route.ts) | Diperbarui | Ganti `z.enum(PERIODE)` ke `z.enum(PERIODE_SEMUA)` dan dukung konteks `indikatorKunci` serta batas karakter portal `bkn`. |
| [PATCH /api/pengguna/profil](../src/app/api/pengguna/profil/route.ts) | Diperbarui | Perbarui [src/lib/profil.ts](../src/lib/profil.ts) dan respons `select(...)` agar menerima, memvalidasi, menyimpan, serta mengembalikan `portal_bawaan` (`'osdm' \| 'bkn'`). |
| [GET /api/ekstensi/data](../src/app/api/ekstensi/data/route.ts) | Diperbarui | Tambah query `?portal=osdm\|bkn`, `?rencanaId=...`, `?periode=...` (validasi dari `PERIODE_SEMUA`). Kembalikan `portal`, `rencanaId`, `daftarTahunRencana` terdeduplikasi, `daftarRencana`, `rencanaAksi`, `buktiDukung`, serta `sumberData` dan `indikatorKunci` pada `realisasi`. Pertahankan parameter `?tw=` untuk kompatibilitas ekstensi lama. |
| [POST /api/ekstensi/impor/rhk](../src/app/api/ekstensi/impor/rhk/route.ts) | Diperbarui | Tambah `portal`, `eksternalSkpId`, `periodeMulai`, `periodeAkhir`, `periodeEvaluasi`, `eksternalRhkId`, dan `eksternalIndikatorId`. Ganti seluruh teks catatan `"portal OSDM"` yang tertulis tetap agar dinamis sesuai nilai `portal`. |
| [POST /api/ekstensi/impor/realisasi](../src/app/api/ekstensi/impor/realisasi/route.ts) | Diperbarui | Terima `indikatorKunci`, `sumberData`, `onConflict: "rhk_id,indikator_kunci,periode,tahun"`, dan kode periode dari `PERIODE_SEMUA` (termasuk `B01` sampai `B12` dan `Final`). |
| `POST /api/ekstensi/impor/rencana-aksi` | Baru | Impor/sinkron bacaan Rencana Aksi dari `/rencana_aksi` e-Kinerja BKN (deduplikasi memakai `eksternal_id`). |
| `POST /api/ekstensi/impor/bukti-dukung` | Baru | Impor/sinkron bacaan tautan Bukti Dukung dari `/eviden` e-Kinerja BKN (deduplikasi memakai `eksternal_id`). |
| `POST /api/ekstensi/tandai` | Diperbarui | Perluas jenis entitas yang ditandai `diinput_portal_at` menjadi `log`, `realisasi`, `rencana_aksi`, dan `bukti_dukung`. |

#### Aturan Pemakaian `PERIODE` vs `PERIODE_SEMUA`

Konstanta `PERIODE` (`TW1` sampai `TW4` dan `Tahunan`) **tetap khusus jalur OSDM**. Seluruh jalur API, UI, maupun pustaka yang melayani rencana berportal BKN wajib beralih ke `PERIODE_SEMUA` (`TW1` sampai `TW4`, `Tahunan`, `Final`, dan `B01` sampai `B12`). Daftar berkas `src/` yang memakai `PERIODE` atau membatasi daftar periode secara tetap dan wajib diaudit pada Tahap 2:

- Route API: `src/app/api/realisasi/route.ts`, `src/app/api/realisasi/simpan/route.ts`, `src/app/api/realisasi/revisi/route.ts`, `src/app/api/ekstensi/data/route.ts`, `src/app/api/ekstensi/impor/realisasi/route.ts`, `src/app/api/integrasi/ical/route.ts`, serta audit parameter periode di `src/app/api/log/ekspor/route.ts`.
- Halaman dan komponen UI: `src/app/(app)/realisasi/page.tsx`, `src/app/(app)/realisasi/realisasi.tsx`, `src/app/(app)/log/page.tsx`, `src/app/(app)/integrasi/kartu-integrasi.tsx`, `src/app/(app)/rencana/pohon-kinerja.tsx`, `src/app/demo/realisasi/page.tsx`, dan `src/app/demo/pohon/page.tsx`.
- Pustaka dan server: `src/lib/periode.ts`, `src/lib/arsip.ts`, `src/lib/arsip-pdf.ts`, `src/lib/cermin-kinerja.ts`, `src/lib/kesiapan.ts`, `src/lib/realisasi-konteks.ts`, `src/lib/mcp-server.ts`, `src/lib/transisi-server.ts`, `src/lib/pengingat.ts`, `src/lib/pohon.ts`, dan `src/lib/notifikasi-server.ts`.

## 5. Tahap 3: Arsitektur Ekstensi Chrome Multi-Portal

Tahap ini merefaktor kode monolith pada [ekstensi/src/content.js](../ekstensi/src/content.js) (3.386 baris) menjadi inti bersama dan adaptor portal yang terisolasi.

### 5.1 Struktur Berkas dan Manifest

Pembagian berkas di `ekstensi/src/` memisahkan kode DOM portal dari logika panel, autentikasi, dan cache:

- Inti bersama: `lib.js`, `background.js`, `popup.html`, `popup.js`, `popup.css`, `ui.css`, `panel.css`, `panel-inti.js` (wadah Shadow DOM, manajemen status, sinkronisasi, tooltip, dialog konfirmasi *"Sudah tersimpan di portal?"*), dan `dom-reaktif.js` (helper pengisian input Vue 3).
- Adaptor OSDM: `adaptor-osdm.js` dan `page-bridge-osdm.js` (hasil pemisahan dari [ekstensi/src/content.js](../ekstensi/src/content.js) dan [ekstensi/src/page-bridge.js](../ekstensi/src/page-bridge.js)).
- Adaptor e-Kinerja BKN: `adaptor-bkn.js` (berjalan di dunia terisolasi tanpa `page-bridge` jQuery).

Pada [ekstensi/src/manifest.json](../ekstensi/src/manifest.json) dan [scripts/bangun-ekstensi.cjs](../scripts/bangun-ekstensi.cjs), konfigurasi diubah agar:

1. `host_permissions` mencakup `https://osdm.kemdiktisaintek.go.id/skp/*`, `https://kinerja.bkn.go.id/*`, `__APP__`, dan `__SUPABASE__`.
2. `content_scripts` dibagi dua entri `matches`:
   - `https://osdm.kemdiktisaintek.go.id/skp/*` memuat `lib.js`, `panel-inti.js`, `adaptor-osdm.js`, dan `page-bridge-osdm.js` (`world: "MAIN"`).
   - `https://kinerja.bkn.go.id/*` memuat `lib.js`, `dom-reaktif.js`, `panel-inti.js`, dan `adaptor-bkn.js`.
3. Skrip build menerima argumen `--portal semua|osdm|bkn` (bawaan `semua`) agar pengembangan dan pengujian E2E tiap portal tetap terisolasi.

### 5.2 Teknik Pengisian Reaktif untuk Vue 3 dan VeeValidate

Mengubah `el.value` secara langsung pada input Vue 3 tidak memperbarui state `v-model` maupun validasi Yup di VeeValidate. Helper `isiInputVue(el, nilai)` pada `dom-reaktif.js` menjalankan urutan berikut:

1. Fokuskan elemen (`el.focus()`).
2. Tetapkan nilai melalui *native prototype setter* (`Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, nilai)`).
3. Kirim event berurutan: `new Event("input", { bubbles: true })`, `new Event("change", { bubbles: true })`, dan `new Event("blur", { bubbles: true })`.
4. Baca balik nilai input untuk memastikan Vue tidak menimpa atau memotong teks melewati `maxlength`.

### 5.3 Perilaku `adaptor-bkn.js` per Rute SPA

Karena Vue Router berpindah halaman tanpa memuat ulang dokumen, `adaptor-bkn.js` memantau perubahan URL lewat kombinasi pembungkus `history.pushState`/`replaceState`, listener `popstate`, dan `MutationObserver` ringan terhadap root aplikasi.

| Rute e-Kinerja BKN | Peran Adaptor | Detail Selektor dan Pengamanan |
|---|---|---|
| `/skp` dan `/skp/{skp_id}` | Impor dan sinkronisasi Rencana SKP ke Jejak Kinerja | Deteksi `skp_id` dari URL, baca metadata periode, pegawai/pejabat penilai (tanpa mengambil NIP bila mode privasi), tabel `HASIL KERJA` (`Utama`/`Tambahan`), `RHK Pimpinan`, aspek, IKI, target tahunan, `PERILAKU KERJA`, dan `LAMPIRAN`. Kirim ke `/api/ekstensi/impor/rhk` dengan `portal: "bkn"` dan `eksternalSkpId`. |
| `/skp/{skp_id}/penilaian/{periode_id}/rencana_aksi` | Pengisian dan sinkronisasi Rencana Aksi | Petakan baris `<tr>` tabel 3 kolom lewat nomor urut dan judul RHK (`td:nth-child(2)`). Saat modal `div.modal.show` berjudul `Tambah Rencana Aksi` atau `Edit Rencana Aksi` terbuka, isi `input[name="deskripsi"]` dan `input[name="target"]` memakai `isiInputVue()`. Setelah modal ditutup pengguna, tampilkan konfirmasi untuk menandai `diinput_portal_at`. |
| `/skp/{skp_id}/penilaian/{periode_id}/eviden` | Pengisian Bukti Dukung, pengisian Realisasi, serta baca balik `FEEDBACK` | (1) Baca banner tenggat `"tanggal YYYY-MM-DD"` sejak halaman dibuka; bila sudah lewat, tampilkan peringatan di panel sebelum pengguna menekan tombol modal. (2) Parsing tabel 10 kolom tahan `rowspan`: lacak nilai `RHK Pimpinan` dan `RHK` terakhir dari baris `<tr>` sebelumnya bila sel kiri digabung, lalu cocokkan pasangan `ASPEK` + `INDIKATOR KINERJA INDIVIDU`. (3) Bedakan tombol `Edit` Bukti Dukung (`button.btn.btn-sm.btn-warning`) dari `Edit` Realisasi (`button.btn.icon.btn-sm.btn-warning.py-1.px-1`). (4) Pada modal Bukti Dukung, isi `input[name="eviden"]` dan `input[name="bukti_eviden"]` satu per satu sesuai item yang dipilih pengguna. (5) Pada modal Realisasi, isi `input[name="realisasi"]` (cek `<= 45`) dan `input[name="sumber_data"]` (`<= 255`). (6) Sediakan fitur baca-saja untuk menarik data `REALISASI`, `BUKTI DUKUNG`, dan `FEEDBACK` eksisting ke Jejak Kinerja. |

### 5.4 Batas Keamanan Mutlak Ekstensi

Seluruh aturan keamanan pada [ekstensi/README.md](../ekstensi/README.md) tetap mengikat `adaptor-bkn.js`:

- Ekstensi **tidak pernah** menekan tombol `OK`, `Simpan`, `Hapus`, `Ajukan`, `Kirim ke SIASN`, atau mengirim request mutasi (`POST`/`PUT`/`PATCH`/`DELETE`) ke domain `kinerja.bkn.go.id`.
- Ekstensi **tidak pernah** membaca, menyimpan, atau meneruskan cookie sesi, token Keycloak SSO, maupun header `Authorization` milik portal BKN.
- Tidak ada kanal perintah jarak jauh dari server Jejak Kinerja ke browser pengguna; setiap pengisian dipicu interaksi manual (`e.isTrusted`) di panel Shadow DOM.

## 6. Tahap 4: Ekspansi Pasca-Rilis

Setelah Tahap 1 sampai 3 stabil di produksi, pengembangan dilanjutkan ke fitur lanjutan tanpa mengubah tabel inti Tahap 1. Subbagian kedua menegaskan fitur e-Kinerja BKN yang sengaja berada di luar cakupan Tahap 1 sampai 3.

### 6.1 Rencana Fitur Tahap 4

1. Dukungan `Progress Harian` (`/kinerja_harian/{skp_id}/{periode}/0`):
   - Aktifkan tampilan dan input kolom `is_trajectory`, `target_angka`, dan `target_satuan` (sudah tersedia pada `public.rencana_aksi`) khusus bagi instansi dengan flag `is_kinerja_harian == "1"`.
   - Tambahkan alur pengisian di `adaptor-bkn.js` untuk memetakan entri `public.logs` Jejak Kinerja ke formulir `Kegiatan Harian`, `Rencana Aksi`, `Tanggal Kegiatan`, `Jam Mulai Kegiatan`, `Jam Selesai Kegiatan`, `Sumber Data`, `Realisasi` (bilangan bulat positif), `Bukti Dukung`, dan opsi centang `#is_selesai` (`SELESAI RENCANA AKSI PERIODE INI`).
2. Ekspor arsip format e-Kinerja BKN:
   - Sesuaikan generator PDF, CSV, dan ZIP agar rencana berportal `bkn` mencetak lampiran terstruktur berisi Rencana Aksi, daftar Bukti Dukung (nama + tautan), serta Realisasi beserta Sumber Data per indikator dan periode.
3. Perluasan server MCP (`/api/mcp`):
   - Tambahkan parameter opsional `rencanaId` dan dukungan periode bulanan/`Final` pada tool eksisting (`ambil_rencana_skp`, `ambil_realisasi`, `susun_realisasi_ai`, `simpan_realisasi_terverifikasi`).
   - Tambahkan tiga tool baru: `ambil_rencana_aksi`, `susun_draf_rencana_aksi`, dan `simpan_rencana_aksi_terverifikasi` (seluruh aksi simpan tetap meminta verifikasi pengguna).

### 6.2 Fitur e-Kinerja BKN di Luar Cakupan Tahap 1 sampai 3

Berdasarkan pemetaan Buku Panduan BKN `V.17012023` (Bab 6.1.3 sampai Bab 8), fitur berikut **tidak** dibangun pada Tahap 1 sampai 3:

- **Keberatan** (pengajuan maks 14 hari kerja, notifikasi WhatsApp, revisi Atasan Pejabat Penilai) dan **Pembinaan** (Mentoring, Coaching dengan Tujuan/Fakta/Peluang/Langkah, Konseling khusus Perilaku Kerja): alur tindak lanjut administratif berjenjang yang dijalankan langsung di portal BKN.
- **Feedback Perilaku Rekan Kerja** (360 derajat via NIP), **Penilaian Bawahan** (`Hasil Penilaian Kinerja` dan `Hasil Perilaku Kerja`), serta **Lihat Kurva** (kurva ideal merah vs realisasi hijau): peran penilaian atasan dan rekan kerja di luar alur pencatatan kinerja diri Jejak Kinerja.
- **Dashboard Nasional dan Instansi** (`Dashboard Pengisian`, `Dashboard Keterlibatan Matriks`, dan `Dashboard Penilaian`): fitur pemantauan kelembagaan khusus admin instansi dan super admin BKN.
- **Cetak Form Penilaian dan Dokumen Evaluasi Kinerja Pegawai** (termasuk tanda tangan digital Anchor maupun basah): pencetakan resmi tetap dilakukan di portal BKN; Jejak Kinerja hanya merencanakan ekspor arsip pelengkap di Tahap 4.
- **Angka Kredit / PAK dan integrasi SIASN/MyASN** (prasyarat PAK 2022, 3 dokumen draft PAK, persetujuan pejabat penilai): fitur jabatan fungsional khusus di luar alur SKP harian dan baru dipertimbangkan pasca-Tahap 4.

## 7. Matriks Risiko, Mitigasi, dan Gerbang Verifikasi

Bagian ini mengikat setiap risiko teknis ke mitigasi konkret dan perintah verifikasi wajib sebelum berpindah tahap.

### 7.1 Risiko Utama dan Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Realisasi melebihi 45 karakter | Teks terpotong oleh `maxlength="45"` di modal BKN sehingga capaian tidak lengkap | Validator deterministik di `src/lib/portal.ts` dan pasca-generasi AI, penghitung karakter langsung `x/45` di UI `/realisasi`, serta cek baca-balik nilai input pada `isiInputVue()`. |
| Perubahan DOM atau selektor SPA BKN | Pengisian atau pemetaan baris gagal setelah pembaruan BKN | Pusatkan seluruh selektor di satu objek konfigurasi dalam `adaptor-bkn.js`, utamakan atribut semantik (`name`, label `<label>`, judul modal `<h5>`) daripada kelas utility CSS, dan sediakan fallback tombol salin cepat di panel. |
| Bentrok data saat multi-SKP dalam satu tahun | Log atau realisasi masuk ke SKP periode mutasi yang salah | Gunakan indeks parsial unik `(user_id, portal, eksternal_id)`, sediakan pemilih SKP eksplisit bila satu tahun punya lebih dari satu SKP aktif, dan pisahkan alur **Revisi Versi** dari **SKP Baru**. |
| Pengisian pada periode lewat tenggat | Pengguna terkena `window.alert` blokir dari BKN | Deteksi tanggal pada banner tenggat di `/eviden` dan bandingkan dengan tanggal lokal Asia/Jakarta untuk menampilkan peringatan dini di panel ekstensi. |
| Kebocoran PII atau token SSO Keycloak | Pelanggaran privasi pengguna | Ekstensi dilarang menyentuh cookie/`localStorage`/header `Authorization` BKN; NIP dan identifier sensitif tetap disamarkan `redaksiSensitif()` sebelum memanggil penyedia AI. |
| Penolakan tinjauan Chrome Web Store (P19) | Distribusi ekstensi tertunda | Pertahankan nama, deskripsi, dan ikon netral tanpa nama instansi; jelaskan dengan transparan bahwa ekstensi hanya membantu pengisian formulir dan tidak menekan Simpan otomatis. |
| Perbedaan versi Buku Panduan BKN (`V.17012023`, 17 Januari 2023) vs UI Portal 30 Desember 2026 | Parser impor PDF atau validator keliru menolak SKP Kualitatif yang tidak memiliki Target atau Perspektif, bingung antara istilah `Eviden` dan `Bukti Dukung`, atau salah asumsi autentikasi (MySAPK vs SSO Keycloak) | Jadikan hasil inspeksi portal 30 Desember 2026 sebagai rujukan utama login, selektor DOM, dan field modal; kenali sinonim `Eviden` dan `Bukti Dukung` pada parser impor; ikuti definisi SKP Kuantitatif/Kualitatif Bab 3.1 dan 3.2 (bukan teks tertukar di Bab 4 hal. 9); dan jadikan `targetTeks` serta `perspektif` opsional pada skema Zod maupun `periksaFormatBkn()`. |
| Regresi bagi pengguna OSDM eksisting | Simpan realisasi gagal (`42P10`) akibat `onConflict` lama, kueri `.maybeSingle()` gagal pada 62 pemanggil `ambilRencanaAktif` saat ada lebih dari satu SKP aktif, atau fitur lama rusak | Perbarui seluruh jalur `upsert` `realisasi` dan mock test bersamaan dengan migrasi `0051`, ganti kueri tunggal menjadi deterministik (`rencanaId` → `portal` → `created_at desc`), tetapkan bawaan `portal = 'osdm'` dan `indikator_kunci = ''`, pertahankan rute OSDM di `adaptor-osdm.js`, dan pastikan seluruh uji Vitest eksisting (`npm test`, baseline diukur ulang saat awal eksekusi) tetap lulus. |

### 7.2 Gerbang Verifikasi per Tahap

Setiap tahap baru dianggap selesai setelah seluruh pemeriksaan yang relevan lulus tanpa galat.

| Tahap | Perintah / Uji Verifikasi Wajib |
|---|---|
| Tahap 1 (Basis Data & Modul Inti) | Jalankan `npm install` (bila `node_modules` kosong) lalu ukur baseline `npm test` sebelum perubahan; verifikasi nama constraint `public.realisasi` lewat `\d public.realisasi` atau `pg_constraint`; jalankan `npm run db:reset`, `npm run uji:alur` dengan skenario wajib: (a) simpan realisasi OSDM **sesudah** migrasi `0051` (0 galat `42P10`), (b) 1 SKP OSDM + 1 SKP BKN aktif pada tahun yang sama (simpan log dan realisasi masuk ke rencana yang benar tanpa galat `maybeSingle()`), (c) 2 SKP BKN dalam 1 tahun dan periode `B01` sampai `B12`, serta (d) RLS `(select auth.uid())`, `revoke anon`, trigger `sentuh_updated_at`, dan indeks `diinput_portal_at` pada `realisasi`, `rencana_aksi`, dan `bukti_dukung`; lanjutkan `npm run uji:keamanan`, `npx tsc --noEmit`, dan `npm test` |
| Tahap 2 (AI, Validasi, UI Web, API) | Pastikan migrasi `0053` serta registrasi fitur `'rencana_aksi'` di `klien.ts`, `skill.ts`, `palsu.ts`, `scripts/pantau/ai.cjs`, dan `scripts/pantau/skill-uji.cjs` selesai terlebih dahulu; jalankan uji unit baru untuk `periksaFormatBkn()`, `normalisasiUrlBkn()`, `periode.ts`, validator anti-halusinasi URL bukti dukung, serta batas 45 karakter; jalankan `npm run skill:uji -- rencana-aksi`, `npm run lint`, `npx tsc --noEmit`, `npm test`, dan `npm run build` |
| Tahap 3 (Ekstensi Chrome Multi-Portal) | `npm run ekstensi:bangun` dengan `--portal semua`, `--portal osdm`, dan `--portal bkn`; uji Playwright terhadap fixture HTML tiruan halaman `/skp/{id}`, `/rencana_aksi`, dan `/eviden` (mencakup `rowspan`, Vue-like input event listener, dan banner lewat tenggat) tanpa menyentuh server BKN produksi; verifikasi manual akhir baca-saja dan cek tidak ada request mutasi ke BKN |
| Tahap 4 (Pasca-Rilis) | Uji unit dan integrasi untuk `is_trajectory`, ekspor PDF/CSV/ZIP format BKN, serta tool MCP baru; jalankan ulang `npm run uji:prod -- --semua` setelah rilis |

## Langkah Berikutnya

Dokumen ini menjadi acuan resmi tim sebelum eksekusi kode dimulai. Setelah dokumen disetujui, eksekusi dimulai dari **Tahap 1**: menyiapkan migrasi SQL (`0051` dan `0052`), memperbarui ketiga jalur `onConflict` realisasi beserta mock test-nya, menyesuaikan `ambilRencanaAktif` beserta audit 62 pemanggil di `src/`, `transisi-server.ts`, `notifikasi-server.ts`, dan `ekstensi/data/route.ts`, memperbarui `periode.ts`, `portal.ts`, `rencana.ts`, dan `rencana-server.ts`, lalu memvalidasi seluruh migrasi serta RLS lewat `npm run db:reset`, `npm run uji:alur`, `npm run uji:keamanan`, dan `npm test`.
