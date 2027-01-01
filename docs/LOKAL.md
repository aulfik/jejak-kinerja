# Panduan Menjalankan Jejak Kinerja di Komputer Lokal

Panduan ini disusun untuk siapa pun—mulai dari pengembang baru hingga pengelola sistem—yang ingin menjalankan aplikasi **Jejak Kinerja** di komputer lokal (macOS, Linux, atau Windows via WSL2) secara mandiri dari awal sampai siap pakai.

---

## 1. Prasyarat Perangkat Lunak

Sebelum memulai, pastikan perangkat lunak berikut telah terpasang di komputer Anda:

1. **Node.js (v20 atau v22 LTS):**  
   Unduh dari [nodejs.org](https://nodejs.org). Periksa versi di terminal:
   ```bash
   node -v
   npm -v
   ```
2. **Container Engine (Docker atau OrbStack):**
   - macOS: Sangat disarankan memakai **[OrbStack](https://orbstack.dev)** (lebih ringan dan hemat baterai) atau **Docker Desktop**.
   - Linux / Windows (WSL2): **Docker Engine** atau **Docker Desktop**.
   - Pastikan daemon Docker sedang berjalan:
     ```bash
     docker ps
     ```
3. **Git:**  
   Untuk mengunduh dan mengelola repositori kode.

---

## 2. Langkah Persiapan Awal

### 2.1. Clone Repositori
Buka terminal dan masuk ke folder kerja Anda:
```bash
git clone <url-repositori> jejak-kinerja
cd jejak-kinerja
```

### 2.2. Memasang Dependensi
Pasang seluruh pustaka Node.js yang dibutuhkan:
```bash
npm install
```

### 2.3. Menyalakan Basis Data Supabase Lokal
Jalankan stack Supabase lokal berbasis Docker (Postgres, Kong API Gateway, Supabase Studio, dan Mailpit):
```bash
npm run db:start
```
> 💡 **Apa yang terjadi di balik layar?**  
> Supabase CLI akan menyalakan kontainer Docker yang dibutuhkan, membuat skema awal, dan secara otomatis menjalankan berkas migrasi `0000` s.d. `0004` (tabel profil, rencana SKP, log, realisasi, chat, pemakaian AI, dan langganan).

Setelah selesai, terminal akan menampilkan ringkasan alamat layanan:
- **API URL:** `http://127.0.0.1:54321`
- **Database URL:** `postgresql://postgres:postgres@127.0.0.1:54322/postgres`
- **Studio URL:** `http://127.0.0.1:54323` (antarmuka GUI database)
- **Mailpit URL:** `http://127.0.0.1:54324` (server penangkap email OTP lokal)
- **Publishable Key:** kunci berawalan `sb_publishable_...`

### 2.4. Menyiapkan Variabel Lingkungan (`.env.local`)
Salin berkas contoh konfigurasi:
```bash
cp .env.example .env.local
```
Buka `.env.local` di teks editor Anda:
1. Pastikan `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`.
2. Isi `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` dengan kunci publishable dari keluaran `npm run db:start` (atau jalankan `npx supabase status` untuk melihatnya kembali).
3. Isi `SUPABASE_SERVICE_ROLE_KEY` dengan nilai `SERVICE_ROLE_KEY` dari keluaran `npx supabase status -o env`. Kunci ini dipakai server untuk pencatatan `ai_usage`, enkripsi kunci BYOK, Google Drive, MCP, Telegram, webhook, `/api/health`, `npm run uji:alur`, dan `npm run uji:keamanan`. Tanpa kunci ini, `/api/health` membalas HTTP 503 `{"ok":false,"db":"gagal"}`. Jangan pernah meng-commit `.env.local` ke Git.
4. **Penyedia AI:**
   - Untuk pengujian gratis tanpa saldo AI, aplikasi dapat diuji alurnya langsung lewat skrip uji.
   - Untuk mencoba fitur AI sungguhan di antarmuka web, setel `AI_PROVIDER=river` dan isi `RIVER_API_KEY` dari [console.river.ai/keys](https://console.river.ai/keys).

---

## 3. Menjalankan Server Pengembangan (Dev Server)

Jalankan dev server Next.js:
```bash
npm run dev
```
Buka browser Anda di **[http://localhost:3000](http://localhost:3000)**.

### Cara Masuk / Login Pertama Kali (OTP Lokal):
1. Di halaman selamat datang, klik tombol **"Coba gratis"** atau langsung buka `http://localhost:3000/masuk`.
2. Masukkan alamat email sembarang (misal: `dosen@kampus.test`).
3. Buka tab baru di browser Anda ke **Mailpit** di **[http://localhost:54324](http://localhost:54324)**.
4. Anda akan melihat email baru masuk bertajuk *"Kode masuk Jejak Kinerja"*. Buka email tersebut, salin kode OTP 6 angka.
5. Kembali ke halaman login di `http://localhost:3000/masuk`, tempelkan 6 angka tersebut. Anda akan langsung masuk ke beranda aplikasi!

### Opsional: Masuk dengan Google di lokal
Diuji 10 November 2026 (Supabase CLI 2.122).

1. [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services → OAuth consent screen**: tipe
   *External*, status *Testing*, tambahkan email Google Anda di **Test users** (hanya akun ini yang bisa masuk
   selama mode Testing).
2. **Credentials → Create credentials → OAuth client ID** (*Web application*):
   - Authorized JavaScript origins: `http://localhost:3000`
   - Authorized redirect URIs: `http://127.0.0.1:54321/auth/v1/callback` (alamat Auth Supabase lokal, bukan
     alamat aplikasi)
3. Isi Client ID dan secret di berkas **`.env` di akar proyek** (bukan `.env.local`; Supabase CLI hanya membaca
   `.env` untuk `env()` di `supabase/config.toml`). Berkas ini diabaikan git.
   ```
   SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID=....apps.googleusercontent.com
   SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET=GOCSPX-...
   ```
4. Pastikan `[auth.external.google] enabled = true` di `supabase/config.toml`, lalu mulai ulang **tanpa**
   `--no-backup` supaya data tetap ada: `npx supabase stop` lalu `npx supabase start`.
5. Periksa: `curl -s http://127.0.0.1:54321/auth/v1/settings -H "apikey: <publishable key>"` menampilkan
   `"google": true`. Lalu klik **Masuk dengan Google** di `/masuk`.

Penggabungan akun (diuji 10 November 2026): akun yang dibuat lewat Google, lalu masuk dengan kode email ke alamat
Gmail yang sama, tetap **satu akun** (ID pengguna sama). Arah sebaliknya (akun kode email lebih dulu, lalu Google)
mengikuti penautan identitas otomatis Supabase untuk email yang sudah terverifikasi; belum diuji dengan akun nyata.

Bila `.env` kosong tetapi `enabled = true`, tombol Google gagal; kembalikan ke `enabled = false` untuk memakai
kode email saja.

---

## 4. Daftar Perintah Pengujian (Testing)

Aplikasi Jejak Kinerja dilengkapi dengan pengujian otomatis menyeluruh yang dapat Anda jalankan di komputer lokal:

| Perintah | Deskripsi | Keterangan |
| :--- | :--- | :--- |
| `npx tsc --noEmit` | **Typecheck** TypeScript | Memastikan tidak ada tipe data yang cacat di seluruh kode. |
| `npm run lint` | **Linting** ESLint | Memeriksa kepatuhan gaya kode dan aturan Next.js. |
| `npm test` | **Unit Test** (Vitest) | Menjalankan 54 pengujian unit untuk parser, kalkulasi SKP, dan utilitas. |
| `npm run uji:alur` | **Uji Alur Terpadu** (Integration) | Menguji 48 skenario lengkap (login OTP, impor SKP, catat log, realisasi, RLS, CSV, hapus akun) **tanpa memakai kuota AI**. |
| `npm run biaya` | **Laporan Biaya AI** | Menganalisis konsumsi token riil dari tabel database `ai_usage`. |
| `npm run uji:ai` | **Uji AI End-to-End** (Opsional) | Menguji panggilan API model River AI sungguhan. Membutuhkan saldo River AI. |

> 💡 **Menjalankan Laporan Biaya dengan Tarif Spesifik:**
> ```bash
> HARGA_INPUT_PER_JUTA=0.15 HARGA_OUTPUT_PER_JUTA=0.60 HARGA_CACHE_PER_JUTA=0.0375 npm run biaya
> ```

---

## 5. Menjalankan Build Produksi di Lokal

Untuk memverifikasi bahwa aplikasi dapat dikompilasi dan berjalan dalam performa produksi (seperti yang nantinya ada di Vercel):

1. Bangun proyek:
   ```bash
   npm run build
   ```
2. Jalankan server produksi lokal:
   ```bash
   npm start
   ```
3. Buka **[http://localhost:3000](http://localhost:3000)**. Anda dapat menjalankan `APP_URL=http://localhost:3000 npm run uji:alur` untuk membuktikan seluruh alur berfungsi pada mode produksi.

---

## 6. Mencoba dari Ponsel di Jaringan Wi-Fi yang Sama (LAN)

> ✅ **Terbukti di Gladi Bersih:** Antarmuka responsif mobile dapat diuji coba langsung melalui HP Anda tanpa memerlukan hosting internet.

Langkah-langkah:
1. **Ketahui Alamat IP Komputer Anda:**
   - macOS: Buka terminal dan ketik `ipconfig getifaddr en0` (atau periksa di *System Settings > Wi-Fi > Details*).
   - Linux: Ketik `hostname -I`.
   - Contoh IP LAN yang didapat: `10.42.0.112` atau `192.168.1.50`.
2. **Sesuaikan `.env.local`:**
   Ubah baris URL Supabase agar menggunakan IP LAN komputer Anda (bukan `127.0.0.1` atau `localhost`):
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=http://<IP-LAN-KOMPUTER>:54321
   ```
   *(Hal ini diperlukan karena JavaScript di peramban HP Anda perlu memanggil API Supabase di komputer host).*
3. **Jalankan Dev Server:**
   ```bash
   npm run dev
   ```
   *(Next.js 15 secara otomatis menerima koneksi LAN di port 3000).*
4. **Buka di Ponsel Anda:**
   - Aplikasi: Buka browser HP ke `http://<IP-LAN-KOMPUTER>:3000`
   - Mailpit (Kotak Surat Masuk): Buka browser HP ke `http://<IP-LAN-KOMPUTER>:54324`
5. Masukkan email uji di HP, buka Mailpit di tab sebelah untuk melihat kode 6-digit, dan masuk. Anda dapat langsung menguji keindahan tampilan mobile di layar sentuh ponsel Anda!

---

## 7. Perintah Pengelolaan Basis Data

- **Membuka Antarmuka Supabase Studio (GUI):**  
  Buka [http://localhost:54323](http://localhost:54323) di peramban web untuk melihat isi tabel, menjalankan SQL Editor, atau melihat relasi data.
- **Menghentikan Basis Data Sementara:**  
  ```bash
  npm run db:stop
  ```
  *(Data Anda tetap aman tersimpan di volume Docker).*
- **Menghidupkan Basis Data Kembali:**  
  ```bash
  npm run db:start
  ```
- **Reset Basis Data ke Kondisi Awal (Perhatian: menghapus seluruh data lokal):**  
  ```bash
  npm run db:reset
  ```

---

## 8. Kesalahan Umum

- **`/api/health` membalas HTTP 503 `{"ok":false,"db":"gagal"}`**: pastikan Supabase lokal sedang berjalan (`npm run db:start`) dan `SUPABASE_SERVICE_ROLE_KEY` sudah diisi di `.env.local` dari nilai `SERVICE_ROLE_KEY` pada keluaran `npx supabase status -o env`.
- **`npm run uji:keamanan` gagal fatal dengan `AuthRetryableFetchError`**: Supabase lokal belum menyala atau alamat `NEXT_PUBLIC_SUPABASE_URL` di `.env.local` tidak mengarah ke stack yang aktif. Jalankan `npm run db:start` lalu mulai ulang dev server sebelum mengulang pengujian.
