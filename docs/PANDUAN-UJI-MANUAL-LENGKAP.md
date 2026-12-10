# Panduan Daftar Periksa Uji Manual Lengkap (Tahap 1–6 Jalur A–D)

Gunakan daftar periksa ini untuk memverifikasi seluruh fitur aplikasi secara manual di komputer lokal maupun pada server produksi (`https://jejakkinerja.id`). Untuk uji dasar langkah demi langkah dari nol (membuat akun uji, Mailpit, & isolasi multi-tenant), rujuk juga `docs/UJI-MANUAL.md` (catatan lokal, masuk `.gitignore`).

---

## Persiapan Awal Pengujian

- **Mode Produksi (`https://jejakkinerja.id`):**
  - Pastikan layanan VPS sehat via `curl -s https://jejakkinerja.id/api/health` (harus `200`, `{"ok":true,"db":"ok"}`).
  - Opsional: jalankan skrip smoke HTTP otomatis sebelum mulai mengeklik UI:
    ```bash
    node scripts/uji-prod-live.cjs --semua
    ```
- **Mode Lokal (`http://localhost:3000`):**
  - Pastikan Docker/OrbStack hidup, jalankan `npm run db:start` lalu `npm run dev`.
  - Kotak masuk OTP lokal berada di **Mailpit** (`http://127.0.0.1:54324`).

---

## Bagian A — Halaman Publik, Branding, & Inklusivitas ASN Non-Dosen (Tahap 1 & Jalur D)

- [ ] **A1. Favicon & Tab Browser:** Buka `/selamat-datang` di desktop & seluler; pastikan ikon SVG papan klip bercentang biru muncul tajam pada tab browser mode terang maupun gelap.
- [ ] **A2. Halaman Depan Multi-Peran (`/selamat-datang`):**
  - [ ] Periksa badge hero menyebut **Asisten ASN (PNS, PPPK, Fungsional & Dosen)**.
  - [ ] Pada blok **"Dari cerita singkat menjadi draf e-SKP rapi"**, klik tab **ASN Fungsional & Pelaksana** dan **Dosen ASN**, pastikan teks masukan dan hasil susunan AI berganti sesuai contoh masing-masing.
  - [ ] Uji pergantian **Mode Gelap / Terang** pada tombol tema di header.
- [ ] **A3. Halaman Fitur, Bantuan, & Legal:**
  - [ ] Buka `/fitur/catat`, `/fitur/realisasi`, `/fitur/ekstensi` dan pastikan pratinjau kartu tampil utuh tanpa terpotong.
  - [ ] Buka `/bantuan` → cari kata `"kuitansi"` → buka artikel → buka `/bantuan/istilah` dan uji filter kategori serta pencarian `"berita acara"`.
  - [ ] Buka `/tentang`, `/privasi`, `/syarat`, `/kontak`: pastikan redaksi mencakup ASN pelaksana/fungsional maupun dosen serta tautan CS Telegram/WhatsApp Bisnis aktif.
  - [ ] Buka `/llms.txt`: pastikan mengembalikan dokumen Markdown deskripsi endpoint & tool MCP.

---

## Bagian B — Autentikasi, Profil Peran, Rencana SKP, & Pohon Kinerja

- [ ] **B1. Masuk (`/masuk`):** Uji login OTP email atau Google OAuth; cek placeholder email netral (`nama@instansi.go.id`).
- [ ] **B2. Onboarding & Profil (`/`, `/pengaturan`):**
  - [ ] Pastikan nama/jabatan default di sidebar dan beranda tidak memaksa label "Dosen ASN" jika belum diisi (`Pegawai ASN / Fungsional`).
  - [ ] Uji mengisi jabatan non-dosen (mis. `"Pranata Komputer"` / `"Analis Kebijakan"`) dan simpan profil → muat ulang `/catat` → pastikan 4 contoh cerita awal di kotak kosong `/catat` otomatis berubah menjadi contoh pekerjaan ASN umum!
  - [ ] Uji ubah kembali ke `"Lektor"` / `"Dosen"` → pastikan contoh di `/catat` kembali ke contoh akademik.
- [ ] **B3. Impor Rencana SKP (`/rencana/impor` — Jalur C1):**
  - [ ] Unggah berkas PDF Rencana SKP (atau tempel teks ≥ 40 karakter).
  - [ ] Amati bilah `<Progres />` menampilkan tahapan server secara bertahap lewat SSE (*Menyiapkan dokumen → Membaca teks → Menyusun RHK → Memeriksa hasil*).
  - [ ] Uji klik tombol **Batalkan** di tengah pemrosesan: pastikan toast pembatalan muncul dan proses berhenti bersih.
  - [ ] Ulangi hingga draf keluar, uji **Simpan sebagai draf** lokal, lalu **Simpan Rencana SKP**, dan periksa hasilnya di `/rencana` serta `/pohon`.

---

## Bagian C — Catat Kegiatan, Voice-to-Log, & Google Drive (Jalur A1, C1)

- [ ] **C1. Streaming Progres & Pembatalan (`/catat`):**
  - [ ] Kirim cerita kegiatan harian → pastikan indikator status progres bertahap muncul bersama tombol **Batalkan**.
  - [ ] Uji klik **Batalkan** saat AI sedang berpikir → pesan teks dikembalikan ke kolom ketik agar bisa disunting ulang tanpa kredit terpakai.
- [ ] **C2. Voice-to-Log (Jalur A1):**
  - [ ] Di Chrome/Edge/Safari, tekan tombol mikrofon pada `/catat`, ucapkan kegiatan harian dalam Bahasa Indonesia, lalu hentikan rekaman dan pastikan hasil dikte menempel ke kotak cerita.
  - [ ] *(Opsional jika `STT_API_KEY` / `OPENAI_API_KEY` aktif di server):* Uji di browser tanpa Web Speech API (atau simulasi unggah audio `MediaRecorder` ke `POST /api/catat/transkrip`) untuk memverifikasi transkripsi server.
- [ ] **C3. Lampiran & Google Drive:**
  - [ ] Seret/lampirkan 1 PDF atau gambar JPG/PNG/WebP (< 4 MB) dan kirim. Jika Google Drive ditautkan di `/integrasi`, centang unggah otomatis ke Drive dan pastikan tautan file masuk ke bukti dukung draf.
- [ ] **C4. Perintah `ingat:` & Persetujuan Manusia:**
  - [ ] Ketik `ingat: setiap hari Selasa rapat koordinasi bagian organisasi`, kirim (gratis kredit), lalu cek di `/pengaturan/asisten`.
  - [ ] Setujui 1 kartu draf → pastikan muncul pesan *"Tersimpan"*.

---

## Bagian D — Log Harian, Audit Kualitas Data, & Realisasi (Jalur C1 & C2)

- [ ] **D1. Deteksi Otomatis Duplikat & Tanpa Bukti Dukung (`/log` — Jalur C2):**
  - [ ] Buat 2 log dengan nama aktivitas identik di tanggal yang sama (atau berjarak 1–2 hari di RHK sama), dan 1 log kerja di masa lalu tanpa dokumen pendukung, tanpa tautan bukti, serta tanpa folder Drive utama/RHK.
  - [ ] Buka `/log` pada TW yang bersangkutan:
    - [ ] Pastikan banner **"Pemeriksaan kualitas log"** tampil melaporkan jumlah duplikat dan log tanpa bukti.
    - [ ] Uji klik tombol/pill **Duplikat (n)** dan **Tanpa Bukti (m)**; pastikan daftar log tersaring presisi.
    - [ ] Pastikan kartu log bertanda tag kuning **Kemungkinan Duplikat** dan/atau tag merah **Tanpa Bukti**.
- [ ] **D2. Impor Log PDF & CSV (`/log/impor` — Jalur C1):**
  - [ ] Uji impor CSV UTF-8 dan periksa penanda duplikat di pratinjau sebelum simpan.
  - [ ] Uji mode **PDF e-Kinerja**: amati progres SSE real-time dan pastikan tombol **Batalkan** berfungsi sebelum selesai.
- [ ] **D3. Realisasi & Kualitas Data Sebelum AI (`/realisasi` — Jalur C1 & C2):**
  - [ ] Jika masih ada log duplikat atau tanpa bukti di TW aktif, pastikan banner peringatan kualitas muncul di `/realisasi` dengan tautan langsung ke `/log?tw=...&jenis=Duplikat` dan `TanpaBukti`.
  - [ ] Klik **Susun RHK dengan AI** pada 1 baris atau **Susun dengan AI** untuk semua RHK:
    - [ ] Perhatikan label progres langsung pada tombol RHK dan counter global di header.
    - [ ] Uji klik **Batalkan** global saat antrean berjalan: antrean segera berhenti dan sisa RHK tidak memanggil AI.
  - [ ] Sunting narasi realisasi dan klik **Simpan**.

---

## Bagian E — Ekosistem Integrasi: Kalender `.ics`, Telegram, Ekstensi, MCP, & Webhook (Jalur A & B)

- [ ] **E1. Kalender iCal `.ics` Ekspor & Impor Saran Log (`/integrasi` — Jalur A2):**
  - [ ] Unduh berkas `.ics` dari kartu Kalender iCal dan buka di Apple Calendar/Google Calendar untuk memastikan event valid.
  - [ ] Unggah berkas `.ics` contoh pada bagian impor di `/integrasi`, centang 1–3 agenda, klik **Susun draf di Catat**, dan pastikan halaman berpindah ke `/catat?isian=...` dengan teks agenda siap dikirim ke AI.
- [ ] **E2. Bot Telegram (`/integrasi` & Telegram — Jalur A1):**
  - [ ] Buat kode tautan di `/integrasi` → kirim `/start KODE` ke bot Telegram (`TELEGRAM_BOT_USERNAME`).
  - [ ] Kirim pesan teks kegiatan → verifikasi balasan draf beserta tombol inline **Setujui** / **Buang**.
  - [ ] Klik **Setujui** di Telegram → verifikasi log masuk ke `/log`.
  - [ ] *(Opsional jika STT aktif):* Kirim **Voice Note** ke bot Telegram dan pastikan bot membalas transkrip beserta draf log.
- [ ] **E3. Ekstensi Chrome (`ekstensi/dist/lokal` — Jalur A3):**
  - [ ] Muat folder `ekstensi/dist/lokal` via `chrome://extensions` (*Developer Mode → Load unpacked*).
  - [ ] Masuk di popup Ekstensi dengan akun Jejak Kinerja.
  - [ ] Uji blok **Catat Cepat (AI)**: ketik cerita kegiatan → tekan susun draf → periksa pratinjau lalu klik **Setujui** → pastikan log muncul di web `/log`.
  - [ ] Buka portal e-Kinerja dan uji pengisian kolom otomatis oleh Ekstensi.
- [ ] **E4. Server MCP & OAuth 2.1 (`/integrasi` & AI Harness):**
  - [ ] Uji koneksi Remote MCP ke `https://jejakkinerja.id/api/mcp` dari Claude Code / Cursor / Antigravity lewat alur OAuth 2.1 (`/mcp/oauth/authorize`) maupun token statis `jk_mcp_...` (`baca` dan `tulis`).
  - [ ] Panggil tool `ambil_rencana_skp`, `cari_log`, `susun_draf_log`, lalu `simpan_log_terverifikasi` (`konfirmasiPengguna: true` + `idempotencyKey` sama dua kali untuk membuktikan idempotency).
  - [ ] Muat ulang panel **Riwayat aktivitas agen MCP** di `/integrasi` dan pastikan status `sukses` maupun `duplikat` tercatat.
- [ ] **E5. Outbound Webhook HMAC-SHA256 (`/integrasi` — Jalur B1):**
  - [ ] Tambahkan 1 endpoint HTTPS uji (mis. webhook n8n atau endpoint `https://webhook.site/...`), pilih seluruh event (`log.tersimpan`, `log.diperbarui`, `realisasi.tersimpan`), dan salin **Signing Secret** (`whsec_...`) yang tampil satu kali.
  - [ ] Klik **Uji kirim** → pastikan status HTTP muncul (`200`) di kartu endpoint dan di **Riwayat pengiriman webhook**.
  - [ ] Verifikasi di penerima bahwa header `X-Jejak-Event`, `X-Jejak-Delivery`, `X-Jejak-Timestamp`, dan `X-Jejak-Signature` (`t=...,v1=...`) valid dihitung dari `<timestamp>.<rawBody>`.
  - [ ] Simpan 1 log baru di `/catat` (atau ubah 1 log di `/log`, atau simpan 1 realisasi di `/realisasi`) → segarkan riwayat webhook di `/integrasi` dan pastikan event terkirim otomatis.
  - [ ] Uji tombol **Jeda / Aktifkan**, **Putar secret**, dan **Hapus**.

---

## Bagian F — Panel Admin, River Console, Saldo, & Cron (Tahap 2, 3, & Jalur B2)

- [ ] **F1. Ringkasan, Pengguna, & Pembayaran (`/admin`, `/admin/pengguna`, `/admin/pembayaran`):**
  - [ ] Akun non-admin mendapat `404` di `/admin`.
  - [ ] Admin bisa mencari pengguna, melakukan koreksi kredit dengan catatan, serta mencatat pembayaran dan mengunduh kuitansi PDF di `/langganan`.
- [ ] **F2. Penyedia AI & Kontak CS (`/admin/pengaturan`):**
  - [ ] Tambah/sunting penyedia **Utama** dan **Cadangan**, klik **Uji Koneksi**, dan aktifkan toggle **Failover Otomatis ke Cadangan**.
  - [ ] Ubah username Telegram CS atau nomor WhatsApp Bisnis CS → verifikasi tautan di `/selamat-datang` dan `/kontak` ikut berubah.
- [ ] **F3. Dashboard Token River, Harga Layanan, & Cron (`/admin/token` — Jalur B2):**
  - [ ] Pastikan kartu saldo River Console, tren token per saluran (`web`/`telegram`/`mcp`/`ekstensi`), dan tabel audit `x-river-request-id` termuat tanpa menyingkap isi teks log pengguna.
  - [ ] Klik **Sinkron tarif resmi River** dan uji panel **Rumus Harga Layanan Kredit**.
  - [ ] Pada kartu **Pemeliharaan Harian & Rekonsiliasi Saldo River Otomatis**, pastikan badge **CRON_SECRET aktif** hijau, klik **Jalankan pemeliharaan & rekonsiliasi sekarang**, dan pastikan entri baru berstatus `sukses` muncul pada tabel riwayat.

---

## Bagian G — Pemeriksaan Otomatis dari Terminal Lokal

Jalankan perintah berikut di terminal lokal untuk mengonfirmasi konsistensi setelah seluruh pengujian manual selesai:

```bash
npm run lint                                    # ESLint nol error
npx tsc --noEmit                                # TypeScript strict check
npm run build                                   # Verifikasi build Next.js (120 rute)
npm run ekstensi:bangun                         # Bangun ulang paket ekstensi Chrome
node scripts/uji-prod-live.cjs --semua          # Verifikasi 13/13 endpoint live produksi
```

Jika Supabase lokal (`npm run db:start`) dinyalakan di komputer Anda dengan Docker/OrbStack:
```bash
npm test                                        # Disarankan di Node v22 (atau jalankan di VPS)
npm run uji:alur                                # Uji alur bisnis & isolasi RLS
npm run uji:keamanan                            # 73 pemeriksaan keamanan
npm run uji:e2e:prod                            # Jalankan seluruh 27 skenario Playwright E2E
```
