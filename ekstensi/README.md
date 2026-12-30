# Ekstensi Jejak Kinerja – Pengisi Formulir (tidak resmi)

Ekstensi Chrome (Manifest V3) yang mengisi formulir **log harian**, **rencana aksi**, **bukti dukung**,
dan **realisasi** di portal SKP dari catatan Jejak Kinerja. Mendukung dua adaptor terisolasi:
portal OSDM dan portal e-Kinerja BKN.

## Aturan keamanan yang tidak boleh dilanggar

- Hanya **mengisi** formulir yang sedang dibuka dari klik pengguna (`event.isTrusted`).
- Tidak pernah menekan tombol `OK`, `Simpan`, `Submit`, `Hapus`, `Ajukan`, `Kirim`, `Kirim ke SIASN`,
  atau `Setuju`, tidak memanggil `form.submit()`, dan tidak menjalankan perintah jarak jauh.
- Adaptor e-Kinerja BKN berjalan di dunia terisolasi saja (tanpa `page-bridge` MAIN world), hanya
  membaca DOM portal, dan tidak pernah mengirim permintaan mutasi (`POST`/`PUT`/`PATCH`/`DELETE`)
  ke `kinerja.bkn.go.id`.
- Batas karakter formulir e-Kinerja BKN dipatuhi: maksimal 45 karakter untuk realisasi dan 255
  karakter untuk sumber data. Bila teks lebih panjang, ekstensi memberi peringatan jelas sebelum
  memendekkannya.
- **Aturan Progress Harian (`/kinerja_harian/{skp_id}/{periode}/0`)**:
  - Ekstensi hanya mengisi kolom formulir dari klik pengguna (`event.isTrusted`) dan tidak pernah menekan `Simpan`.
  - Kotak centang **SELESAI RENCANA AKSI PERIODE INI** (`#is_selesai`) tidak pernah dicentang otomatis; hanya diisi `true` bila pengguna sendiri mencentangnya di panel ekstensi.
  - Realisasi Progress Harian wajib berupa bilangan bulat positif (`> 0`).
  - Penandaan log sudah masuk portal (`diinput_portal_at`) hanya terjadi lewat klik tombol pengguna di panel, bukan otomatis.
- Tidak membaca `document.cookie`, penyimpanan lokal portal, atau header `Authorization` portal,
  dan tidak meminta maupun menyimpan kata sandi portal. Login ke akun Jejak Kinerja mendukung
  **Masuk dengan Google (PKCE)** dan **OTP kode email**.
- Chrome Web Store: tambahkan pola `https://*.chromiumapp.org/**` pada Redirect URLs di Supabase
  Authentication sebelum menerbitkan ekstensi.
- Khusus paket berbayar: server memeriksa langganan di setiap permintaan `/api/ekstensi/*`.
- Nama, deskripsi, dan ikon tidak memakai nama instansi (kebijakan P19). Domain portal hanya muncul
  di `host_permissions` dan `content_scripts` manifest.

## Susunan

| Berkas | Peran |
|---|---|
| `src/manifest.json` | Templat Manifest V3 (`v0.7.0`); `__PORTAL_OSDM__`, `__PORTAL_BKN__`, `__APP__`, `__SUPABASE__` diganti saat dibangun |
| `src/background.js` | Login OTP/Google (Supabase Auth REST), segarkan token, panggil API Jejak Kinerja (`data`, `tandai`, `imporRhk`, `imporRealisasi`, `imporRencanaAksi`, `imporBuktiDukung`), cache 5 menit |
| `src/popup.*` | Masuk, status langganan, Sinkronkan, Catat Cepat, Keluar (menghapus semua data ekstensi) |
| `src/lib.js` | Logika murni lintas portal (pencocokan RHK, parser tabel eviden BKN, parser tenggat, deteksi periode, pemotong aman) |
| `src/dom-reaktif.js` | Helper pengisian input native dan reaktif (`isiInputVue`, `isiInputNative`, `tunggu`) untuk Vue 3 / VeeValidate |
| `src/panel-inti.js` | Inti bersama panel Shadow DOM (`__JK_PANEL_CSS__`, ikon, tooltip, dialog konfirmasi, `sesi-berubah`, `pantauRute` SPA) |
| `src/adaptor-osdm.js` | Adaptor portal OSDM (log harian, impor kalender, realisasi, rencana SKP, pintasan `Alt`) |
| `src/page-bridge-osdm.js` | Dunia MAIN khusus OSDM (jQuery/Summernote/Select2/`tambah_log()`) |
| `src/adaptor-bkn.js` | Adaptor portal e-Kinerja BKN (dunia terisolasi: sinkron SKP, Rencana Aksi, dan Eviden) |

## Membangun dan memasang

Opsi `--portal` menerima `semua` (bawaan), `osdm`, atau `bkn`:

```bash
npm run ekstensi:bangun                                                         # lokal, semua → ekstensi/dist/lokal
node scripts/bangun-ekstensi.cjs --portal osdm                                  # lokal, OSDM → ekstensi/dist/lokal-osdm
node scripts/bangun-ekstensi.cjs --portal bkn                                   # lokal, BKN  → ekstensi/dist/lokal-bkn
node scripts/bangun-ekstensi.cjs --portal semua --keluar test-results/ext-semua # folder keluaran khusus
JK_APP_URL=https://<domain> node scripts/bangun-ekstensi.cjs --target produksi --portal semua --zip
```

Skrip build menyuntikkan gabungan `ui.css` + `panel.css` ke `panel-inti.js`, menghapus `panel.css`
dari folder keluaran, dan memastikan tidak ada sisa placeholder `__...__`.

Alamat Supabase dan publishable key (publik) dibaca dari env atau `.env.local`.

Pasang: buka `chrome://extensions` → nyalakan **Mode pengembang** → **Muat yang belum dibongkar** →
pilih folder keluaran (mis. `ekstensi/dist/lokal`). Setelah mengubah kode, bangun ulang lalu klik
ikon muat ulang pada kartu ekstensi.

## Uji & Paket

- Uji unit logika murni & DOM reaktif: `npm test` (`src/lib/__tests__/ekstensi-lib.test.ts` dan
  `src/lib/__tests__/ekstensi-dom-reaktif.test.ts`).
- Uji E2E Playwright (memerlukan Supabase lokal dan dev server aktif):
  - Regresi OSDM: `APP_URL=http://localhost:3000 npx playwright test e2e/17-ekstensi.e2e.ts --project=desktop`
  - Adaptor BKN: `APP_URL=http://localhost:3000 npx playwright test e2e/30-ekstensi-bkn.e2e.ts --project=desktop`
- Bangun paket `.zip` siap muat: `npm run ekstensi:bangun -- --zip` (atau tambah `--target produksi --portal semua|osdm|bkn --zip`).
