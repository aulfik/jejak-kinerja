# Panduan Deploy Jejak Kinerja ke Produksi (Supabase Cloud, VPS & Vercel)

Panduan ini disusun langkah demi langkah untuk pengelola aplikasi maupun pengguna yang ingin memasang sendiri (*self-hosted*). Repositori ini berlisensi **AGPL-3.0** (open-source) dan dapat dijalankan dengan kunci API **River AI**, **Anthropic**, atau **OpenAI** milik Anda sendiri. Panduan ini mencakup peluncuran awal di **VPS** (disarankan untuk menghindari batas payload/durasi serverless) maupun alternatif di **Vercel**.

---

## 1. Persiapan Akun & Layanan Cloud

Sebelum memulai, pastikan Anda telah memiliki:
1. Akun **[GitHub](https://github.com)** atau penyedia Git lainnya untuk menyimpan repositori kode sumber (`https://github.com/aulfik/jejak-kinerja.git`).
2. Akun **[Supabase](https://supabase.com)** untuk basis data PostgreSQL dan otentikasi.
3. Akun **[Brevo](https://www.brevo.com)** (disarankan, gratis 300 email/hari) untuk Custom SMTP pengiriman kode OTP masuk.
4. **VPS Linux** (misal Ubuntu 22.04/24.04 LTS) untuk peluncuran awal, atau akun **[Vercel](https://vercel.com)** untuk hosting serverless.
5. Kunci API **[River AI](https://console.river.ai/keys)** dengan saldo aktif untuk pemrosesan AI (DeepSeek).

---

## 2. Pengaturan Basis Data & Otentikasi di Supabase Cloud

Dokumentasi resmi Supabase Deployment: [https://supabase.com/docs/guides/deployment](https://supabase.com/docs/guides/deployment)

### 2.1. Membuat Proyek Baru
1. Buka [Supabase Dashboard](https://supabase.com/dashboard) dan klik **"New Project"**.
2. Pilih organisasi Anda.
3. Masukkan nama proyek (misal: `jejak-kinerja-prod`).
4. Buat kata sandi basis data yang kuat dan catat di tempat aman.
5. **Pilih Region Terdekat:** Pilih **Southeast Asia (Singapore - ap-southeast-1)** agar latensi ke Indonesia sangat rendah (< 30 ms).  
   *Rujukan resmi region Supabase:* [https://supabase.com/docs/guides/platform/regions](https://supabase.com/docs/guides/platform/regions)
6. Tunggu 1–2 menit hingga penyediaan basis data selesai.
7. Ambil kredensial proyek di menu **Settings (ikon roda gigi) > API**:
   - **Project URL:** `https://<project-ref>.supabase.co` (digunakan sebagai `NEXT_PUBLIC_SUPABASE_URL`).
   - **anon / public key:** Kunci panjang berawalan `ey...` (digunakan sebagai `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`).

### 2.2. Menerapkan Skema & Migrasi Database
> ✅ **Terbukti di Lokal & Produksi:** Seluruh 54 berkas migrasi (`20261101000000_skema_awal.sql` s.d. `20261230000053_fitur_ai_rencana_aksi.sql`) diterapkan secara berurutan pada basis data baru tanpa konflik dependensi tabel. Setelah `db push`, daftarkan email pengelola pertama melalui `npm run admin:tambah -- <email-anda>` atau SQL sesuai [docs/ADMIN.md](ADMIN.md).

Dari komputer lokal Anda di dalam direktori proyek `jejak-kinerja`:

1. Masuk ke CLI Supabase:
   ```bash
   npx supabase login
   ```
2. Hubungkan repositori lokal ke proyek Supabase cloud:
   ```bash
   npx supabase link --project-ref <project-ref-anda>
   ```
   *(Ganti `<project-ref-anda>` dengan kode proyek Anda, misal: `abcdefghijklmno` yang ada di URL dashboard).*
3. Terapkan seluruh migrasi (skema tabel, RLS, view `rhk_statistik`, dan RPC `hapus_akun_saya`):
   ```bash
   npx supabase db push
   ```
   *Rujukan resmi migrasi database:* [https://supabase.com/docs/guides/deployment/database-migrations](https://supabase.com/docs/guides/deployment/database-migrations)

### 2.3. Pengaturan URL Otentikasi (Auth URL)
> ✅ **Terbukti di Gladi Bersih:** Pengalihan URL setelah verifikasi OTP dan Google callback berjalan lancar dengan konfigurasi rute `/auth/callback`.

Dokumentasi resmi: [https://supabase.com/docs/guides/auth/redirect-urls](https://supabase.com/docs/guides/auth/redirect-urls)

1. Di Dashboard Supabase, buka menu **Authentication > URL Configuration**.
2. **Site URL:** Masukkan domain produksi utama Anda (misal: `https://jejakkinerja.id` atau domain Vercel `https://jejak-kinerja.vercel.app`).
3. **Redirect URLs:** Tambahkan URL callback:
   - `https://<domain-anda>/auth/callback`
   - `https://*.chromiumapp.org/**` *(untuk login Google pada Ekstensi Chrome)*
   - `http://localhost:3000/auth/callback` (untuk pengujian lokal pengembang)
4. Klik **Save**.

### 2.4. Pengaturan Layanan Email (Custom SMTP — Panduan Brevo)
> ⚠️ **PENTING TENTANG BATAS EMAIL BAWAAN CLOUD:**  
> Layanan email bawaan Supabase Free Plan dibatasi ketat maksimum **3 email per jam** (30 per jam pada Pro Plan) dan hanya diizinkan untuk keperluan pengujian ke email anggota tim proyek. Pengguna luar yang mencoba masuk akan mengalami kegagalan kirim bila batas terlampaui. Oleh karena itu, **Anda wajib mengaktifkan Custom SMTP**.  
> *Rujukan resmi batas kirim email:* [https://supabase.com/docs/guides/platform/going-into-prod#rate-limits](https://supabase.com/docs/guides/platform/going-into-prod#rate-limits) dan [https://supabase.com/docs/guides/auth/auth-smtp](https://supabase.com/docs/guides/auth/auth-smtp)

Langkah menyiapkan **Brevo** (kuota gratis 300 email/hari):
1. **Verifikasi Pengirim / Domain di Brevo:**
   - Masuk ke dashboard Brevo → buka menu **Senders, Domains & IPs**.
   - Bila menggunakan domain sendiri (disarankan agar email OTP tidak masuk folder Spam), tambahkan domain Anda di tab **Domains** lalu pasang record DNS **SPF**, **DKIM**, dan **DMARC** di penyedia domain Anda hingga status terverifikasi (*Authenticated*).
   - Tambahkan alamat pengirim (misal `noreply@domain-anda.id`) di tab **Senders**; atau untuk uji awal tanpa domain khusus, verifikasi email pengirim Anda lewat tautan konfirmasi Brevo.
2. **Buat Kunci SMTP di Brevo:**
   - Buka menu profil kanan atas → **SMTP & API** → tab **SMTP**.
   - Catat **SMTP Server**: `smtp-relay.brevo.com` dan **Port**: `587`.
   - Catat **Login** (email/username akun SMTP Brevo Anda — *jangan keliru menyalin Sender Email bila berbeda*).
   - Klik **Generate a new SMTP key**, beri nama misal `supabase-jejak-kinerja`, lalu salin nilai **SMTP Key** (hanya muncul sekali).
3. **Pasang di Supabase Dashboard:**
   - Buka **Project Settings > Authentication > SMTP Settings** dan aktifkan **Enable Custom SMTP**.
   - Isi bidang berikut:
     - **Sender email:** alamat pengirim yang sudah terverifikasi di Brevo (misal `noreply@domain-anda.id`).
     - **Sender name:** `Jejak Kinerja`.
     - **Host:** `smtp-relay.brevo.com`.
     - **Port number:** `587` *(STARTTLS)*.
     - **Username:** nilai **Login** dari halaman SMTP Brevo.
     - **Password:** nilai **SMTP Key** yang baru dibuat.
   - Klik **Save changes**.
4. **Sesuaikan Rate Limit Email:**
   - Setelah Custom SMTP aktif, buka **Authentication > Rate Limits** dan naikkan batas kirim email (*Rate limit for sending emails*) seperlunya (misal 30–60 email/jam sesuai kebutuhan) agar tidak tertahan di angka bawaan.
5. **Memasang Template Email OTP:**
   *Rujukan resmi template email Supabase:* [https://supabase.com/docs/guides/auth/auth-email-templates](https://supabase.com/docs/guides/auth/auth-email-templates)
   - Buka menu **Authentication > Email Templates**.
   - Pada bagian **Magic Link** dan **Confirm signup**:
     - Atur **Subject**: `Kode masuk Jejak Kinerja`
     - Salin seluruh isi berkas `supabase/templates/masuk.html` dari repositori ke kotak **Body**.
     - Pastikan variabel `{{ .Token }}` tetap ada (untuk menampilkan kode 6-digit) dan `{{ .ConfirmationURL }}` (untuk tautan masuk otomatis sekali klik).
   - Klik **Save changes**.

### 2.5. Pengaturan Masuk dengan Google (Google OAuth)
Dokumentasi resmi Google OAuth Supabase: [https://supabase.com/docs/guides/auth/social-login/auth-google](https://supabase.com/docs/guides/auth/social-login/auth-google)

1. Buka [Google Cloud Console - Credentials](https://console.cloud.google.com/apis/credentials).
2. Buat proyek baru atau pilih proyek yang sudah ada.
3. Konfigurasi **OAuth consent screen** (Pilih tipe *External*, isi nama aplikasi `Jejak Kinerja`, email dukungan pengembang, serta domain publik aplikasi Anda).
4. Buat kredensial baru melalui **Create Credentials > OAuth client ID**:
   - Application type: **Web application**.
   - Name: `Jejak Kinerja Web`.
   - Authorized JavaScript origins: `https://<domain-anda>` (dan `http://localhost:3000` untuk dev).
   - Authorized redirect URIs: `https://<project-ref>.supabase.co/auth/v1/callback` *(ganti `<project-ref>` dengan ID proyek Supabase Cloud Anda)*.
   - Satu OAuth client boleh dipakai untuk lokal dan cloud: tambahkan kedua origin dan kedua redirect URI
     (`http://127.0.0.1:54321/auth/v1/callback` untuk lokal). Langkah lokal yang sudah teruji ada di `docs/LOKAL.md`.
   - Selama consent screen berstatus *Testing*, hanya email di **Test users** yang bisa masuk. Sebelum peluncuran,
     klik **Publish app**; untuk cakupan `email` dan `profile` biasanya tidak perlu verifikasi Google.
5. Klik **Create**, lalu salin **Client ID** dan **Client Secret**.
6. Kembali ke Dashboard Supabase > **Authentication > Providers > Google**:
   - Aktifkan toggle **Enable Google provider**.
   - Tempel **Client ID** dan **Client Secret**.
   - Klik **Save**.

---

## 3. Penerapan di VPS (Ubuntu/Debian + Node.js 22 + systemd + Caddy HTTPS)

Peluncuran awal di **VPS** memiliki keunggulan penting dibanding hosting serverless: **tidak ada batas payload 4,5 MB** saat mengunggah berkas PDF Rencana SKP berukuran besar, **tidak ada cold start**, serta kendali penuh atas timeout streaming AI.

### 3.1. Prasyarat VPS
- Sistem operasi **Ubuntu 22.04 / 24.04 LTS** atau Debian 12, minimal **1 vCPU / 2 GB RAM** (1 GB RAM perlu swap ≥ 2 GB untuk proses `npm run build`).
- Domain/subdomain yang record **A** DNS-nya sudah diarahkan ke IP publik VPS.
- Firewall (**UFW**) hanya membuka SSH (`22`), HTTP (`80`), dan HTTPS (`443`):
  ```bash
  sudo ufw allow OpenSSH
  sudo ufw allow 80,443/tcp
  sudo ufw enable
  ```
- Pasang **Node.js 22 LTS**, **git**, dan **Caddy** (untuk reverse proxy & sertifikat HTTPS Let's Encrypt otomatis):
  ```bash
  # Node.js 22 (Nodesource)
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs git caddy
  node -v && npm -v
  ```

### 3.2. Clone Repositori & Siapkan `.env.local`
```bash
sudo mkdir -p /opt/jejak-kinerja
sudo chown "$USER":"$USER" /opt/jejak-kinerja
git clone https://github.com/aulfik/jejak-kinerja.git /opt/jejak-kinerja
cd /opt/jejak-kinerja
```

Buat kunci acak ≥32 karakter untuk enkripsi BYOK (`BYOK_ENCRYPTION_KEY`):
```bash
openssl rand -base64 36
```

Lalu buat berkas `/opt/jejak-kinerja/.env.local` dengan hak akses ketat:
```bash
cp .env.example .env.local
chmod 600 .env.local
nano .env.local
```

Contoh isi minimum untuk produksi awal VPS (menggunakan River AI, pembayaran manual, dan kontak CS dikosongkan dahulu):
```env
APP_URL=https://domain-anda.id
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<anon-publishable-key>

AI_PROVIDER=river
RIVER_API_KEY=<kunci-river-ai-anda>

# Wajib di produksi VPS (hasil openssl rand -base64 36)
BYOK_ENCRYPTION_KEY=<hasil-openssl-rand-base64-36>

# Lapis pengaman tambahan pengelola /admin (cocokkan dengan tabel public.admin_users)
ADMIN_EMAILS=<email-admin-anda>

# Kosongkan bila CS WhatsApp/Telegram belum diaktifkan
NEXT_PUBLIC_TELEGRAM_ADMIN=
NEXT_PUBLIC_WA_ADMIN=
```

> 🔒 **Keamanan:** Jangan pernah menambahkan `service_role key` Supabase ke `.env.local`. Pastikan berkas `.env.local` hanya dapat dibaca pemilik (`chmod 600`) dan jangan jalankan `AI_JEJAK=1` atau `AI_PROVIDER=palsu` di server produksi.

### 3.3. Build Aplikasi & Jalankan via `systemd`
```bash
cd /opt/jejak-kinerja
npm ci
npm run build
```

Buat layanan systemd `/etc/systemd/system/jejak-kinerja.service` (ganti `User=www-data` atau user deploy Anda yang memiliki `/opt/jejak-kinerja`):
```ini
[Unit]
Description=Jejak Kinerja Next.js Production Server
After=network.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/opt/jejak-kinerja
Environment=NODE_ENV=production
ExecStart=/usr/bin/npm run start -- -H 127.0.0.1 -p 3000
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Aktifkan dan jalankan service:
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now jejak-kinerja
sudo systemctl status jejak-kinerja
```

### 3.4. Konfigurasi Reverse Proxy & Streaming HTTPS (Caddy)
Edit `/etc/caddy/Caddyfile` (ganti `domain-anda.id` dengan domain produksi Anda):
```caddy
domain-anda.id {
    encode zstd gzip
    reverse_proxy 127.0.0.1:3000 {
        # Teruskan Host asli dan matikan buffering agar stream SSE (/api/catat dan /api/realisasi) lancar
        header_up X-Forwarded-Host {host}
        flush_interval -1
    }
}
```

Muat ulang Caddy:
```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```
Caddy otomatis menerbitkan dan memperbarui sertifikat TLS/HTTPS Let's Encrypt.

### 3.5. Pembaruan Rilis di VPS
Setiap kali ada pembaruan kode atau migrasi baru:
```bash
cd /opt/jejak-kinerja
git pull --ff-only origin main
npm ci
npm run build
sudo systemctl restart jejak-kinerja
```
*(Bila ada berkas baru di `supabase/migrations/`, jalankan `npx supabase db push` lebih dahulu sebelum me-restart service).*

---

## 4. Penerapan di Vercel (Alternatif Serverless)

Dokumentasi resmi Vercel Next.js: [https://vercel.com/docs/frameworks/nextjs](https://vercel.com/docs/frameworks/nextjs)

### 4.1. Batasan Teknis Serverless Vercel yang Harus Diperhatikan
> ⚠️ **CATATAN PENTING ARSITEKTUR:**
> 1. **Batas Durasi Eksekusi Fungsi (Max Execution Duration):**  
>    Pada paket Vercel Hobby (Gratis), batas durasi fungsi serverless maksimum adalah **300 detik** (5 menit). Rute AI Jejak Kinerja telah dikonfigurasi dengan `maxDuration = 120` (`/api/catat`) dan `maxDuration = 300` (`/api/realisasi`). Hal ini aman dan didukung penuh pada paket Hobby.  
>    *Rujukan resmi:* [https://vercel.com/docs/functions/runtimes#max-duration](https://vercel.com/docs/functions/runtimes#max-duration)
> 2. **Batas Muatan Permintaan (Request Body Payload Limit - 4.5 MB):**  
>    Vercel Serverless Function membatasi ukuran body request maksimal **4.5 MB** (4,718,592 bytes). Bila pengguna mengunggah berkas PDF Rencana SKP berukuran di atas 4.5 MB langsung ke serverless endpoint, Vercel akan menolak dengan galat HTTP 413 `FUNCTION_PAYLOAD_TOO_LARGE`.  
>    *Rujukan resmi:* [https://vercel.com/docs/functions/limitations#request-body-size](https://vercel.com/docs/functions/limitations#request-body-size)  
>    *Mitigasi:* Berkas PDF Rencana SKP baku (10-25 halaman teks BKN/Kemdikbud) rata-rata hanya berukuran 200 KB - 1.5 MB sehingga normalnya aman. Namun jika pengguna memiliki scan resolusi tinggi, sarankan untuk mengompres PDF atau menyalin teksnya langsung.

### 4.2. Mengunggah Repositori ke Git Remote
Bila repositori lokal Anda belum terhubung ke remote Git:
```bash
git remote add origin https://github.com/<username>/jejak-kinerja.git
git push -u origin main
```

### 4.3. Impor Proyek di Vercel
1. Buka [Vercel Dashboard - New Project](https://vercel.com/new).
2. Pilih repositori `jejak-kinerja` dan klik **Import**.
3. **Framework Preset:** `Next.js` (terdeteksi otomatis).
4. **Root Directory:** `./`
5. **Build Command:** `next build`
6. **Output Directory:** `.next`
7. **Function Region:** Setelah proyek dibuat, buka **Settings > Functions** dan ubah **Function Region** ke **Singapore (`sin1`)** agar sejajar dengan region Supabase (`ap-southeast-1`) dan menghindari latensi lintas benua pada setiap kueri database.

### 4.4. Mengisi Variabel Lingkungan (Environment Variables) di Vercel
> ✅ **Terbukti di Gladi Bersih:** Hasil pemeriksaan build produksi membuktikan **0 kebocoran kunci rahasia** ke berkas aset publik (`.next/static`). Berkas prompt rujukan (`prompts/referensi/*.md`) berhasil disertakan ke bundel serverless via konfigurasi `outputFileTracingIncludes`.

Pada menu **Environment Variables**, tambahkan variabel berikut:

| Nama Variabel | Status | Nilai yang Harus Diisi |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | **Wajib** | URL proyek Supabase Cloud (`https://<project-ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **Wajib** | Kunci anon/public key dari Supabase API Settings |
| `AI_PROVIDER` | **Wajib** | Isi dengan `river` |
| `RIVER_API_KEY` | **Wajib** | Kunci API River AI Anda |
| `NEXT_PUBLIC_TELEGRAM_ADMIN` | **Disarankan** | Username CS Telegram untuk bantuan & pembelian kredit (tanpa atau dengan `@`, misal: `@cs_jejakkinerja`) |
| `NEXT_PUBLIC_WA_ADMIN` | **Disarankan** | Nomor WhatsApp Bisnis CS untuk bantuan & pembelian kredit (format tanpa `+`, misal: `6281234567890`) |
| `NEXT_PUBLIC_URL_PORTAL` | Opsional | Alamat portal SKP untuk tombol "OSDM" (bawaan `https://osdm.kemdiktisaintek.go.id/skp/`) |
| `NEXT_PUBLIC_URL_EKSTENSI` | Opsional (T3) | Tautan Chrome Web Store (unlisted/publik) untuk tombol **Pasang ekstensi** di `/integrasi` & `/log` |
| `NEXT_PUBLIC_URL_BLOG` | Opsional | Tautan blog statis di menu utama dan footer publik (bawaan `https://blog.jejakkinerja.id`) |
| `NEXT_PUBLIC_URL_GITHUB`, `NEXT_PUBLIC_URL_INSTAGRAM`, `NEXT_PUBLIC_URL_FACEBOOK`, `NEXT_PUBLIC_URL_YOUTUBE`, `NEXT_PUBLIC_URL_X`, `NEXT_PUBLIC_URL_LINKEDIN`, `NEXT_PUBLIC_URL_TIKTOK` | Opsional | Tautan GitHub (bawaan repositori resmi) & akun media sosial publik pada footer, `/tentang`, dan `/kontak` |
| `ADMIN_EMAILS` | **Disarankan** | Lapis pengaman tambahan daftar email pengelola `/admin` (pisah koma bila lebih dari satu) |
| `BYOK_ENCRYPTION_KEY` | **Wajib (bila fitur kunci pribadi aktif)** | Rahasia acak ≥32 karakter untuk enkripsi AES-256-GCM kunci API Anthropic/OpenAI pengguna |
| `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME` | Opsional (T3) | Mengaktifkan webhook Bot Telegram (`/api/telegram/webhook`) dan tautan `/start KODE` |
| `PAYMENT_GATEWAY_PROVIDER`, `PAYMENT_GATEWAY_SECRET` | Opsional (T3) | Mengaktifkan verifikasi webhook Payment Gateway (`midtrans`, `xendit`, atau `tripay`) |

> 🔒 **Keamanan:** Jangan pernah menambahkan `service_role key` Supabase ke variabel lingkungan Vercel. Seluruh operasi aplikasi berjalan aman di bawah kendali Row Level Security (RLS) PostgreSQL.

7. Klik **Deploy**. Vercel akan mengompilasi kode dan menerbitkan URL produksi dalam waktu ±1 menit.

---

## 5. Daftar Periksa Pengujian Setelah Deploy (Sanity Checklist)

> ✅ **Status Deployment Saat Ini (1 Januari 2027):** Rilis multi-portal (OSDM + e-Kinerja BKN) dan pembaruan P1 sudah di-deploy ke produksi: 3 migrasi baru (`20261230000051`–`20261230000053`) diterapkan ke Supabase Cloud, aplikasi VPS (`lighthouse`, `/opt/jejak-kinerja`) berjalan di commit `3577aab` dengan `/api/health` mengembalikan `{"ok":true,"db":"ok"}`, `npm run uji:prod -- --semua` lulus 14/14, dan CI GitHub Actions untuk commit tersebut hijau (run `53120906787`, kedua job sukses termasuk build produksi dan `uji:alur`). Pembaruan terakhir mencakup skrip `uji:alur` yang mengikuti tahun berjalan (`ed5d56c`), badge portal di Beranda/Pohon Kinerja/Realisasi OSDM (`f8bde7d`), materi marketing `/fitur`, `/fitur/ekstensi`, `/fitur/mcp`, kartu integrasi, dan `/syarat` untuk kedua portal (`1c2fac8`), dokumentasi arsitektur multi-portal (`3876609`), langkah CI build produksi + `uji:alur` (`99c5928`), tautan panduan e-Kinerja BKN di Realisasi BKN/draf impor serta copy ekosistem OSDM + BKN (`601147e`), penonaktifan transisi warna saat pergantian tema (`5556646`), dan penyesuaian tahun dokumen pada draf impor AI palsu (`3577aab`). Perbaikan suite E2E tahun-agnostik juga telah lulus **73 passed, 7 skipped, 0 failed**. Ekstensi Chrome produksi sudah dibangun ulang ke versi `0.8.0` (tag `ekstensi-v0.8.0`, berkas `ekstensi/dist/jejak-kinerja-ekstensi-produksi.zip`) dan tinggal diunggah ke Chrome Web Store (serta mengisi `NEXT_PUBLIC_URL_EKSTENSI` bila sudah tayang). Penerapan produksi utama (Supabase Cloud, Custom SMTP, Google OAuth/Drive, VPS + Caddy, dan Bot Telegram) telah selesai dijalankan pada domain produksi sejak 1 Desember 2026. Daftar periksa di bawah tetap dipertahankan sebagai acuan verifikasi setelah pembaruan rilis atau pemasangan mandiri (*self-hosted*).

Segera setelah aplikasi tayang di domain produksi Anda, lakukan verifikasi mandiri menggunakan browser:

- [ ] **1. Halaman Masuk & OTP:** Buka `/masuk`, kirim OTP ke email Anda, pastikan email masuk ke inbox dalam < 5 detik, dan masukkan 6-digit kode untuk login.
- [ ] **2. Tampilan Tamu vs Pengguna Masuk:** Pastikan membuka `/` tanpa login menampilkan halaman selamat datang (`/selamat-datang`), sedangkan saat login langsung masuk ke dashboard Rencana SKP.
- [ ] **3. Impor Dokumen Rencana SKP:** Unggah berkas SKP atau tempel teks SKP rekaan. Pastikan daftar RHK (Utama dan Tambahan) teridentifikasi lengkap dengan target indikator.
- [ ] **4. Pencatatan Kegiatan Harian:** Masuk ke menu Catat, kirim narasi kegiatan ("Mengajar mata kuliah Pemrograman Web sesi ke-3"), pastikan AI menyusun draf log, lalu simpan.
- [ ] **5. Tinjau Halaman Log & Ekspor CSV:** Periksa log tersimpan di tabel, coba edit log, dan klik tombol **Ekspor CSV**. Buka berkas CSV di spreadsheet dan pastikan karakter Indonesia serta tanda aksen tampil sempurna (BOM UTF-8).
- [ ] **6. Susun Realisasi Periodik:** Buka menu Realisasi, pilih Triwulan berjalan, klik tombol **Susun dengan AI**, periksa kemajuan indikator "x dari y RHK selesai", dan simpan narasi.
- [ ] **7. Tautan Kebijakan Privasi & Syarat Layanan:** Pastikan halaman `/privasi` dan `/syarat` dapat diakses langsung oleh publik tanpa login.
- [ ] **8. Mode Gelap & Panel Admin:** Verifikasi tombol pengalih tema (Terang/Gelap/Sistem) persisten setelah muat ulang, pastikan akun non-admin menerima 404 di `/admin`, dan akun admin terdaftar dapat mengakses `/admin`.

---

## 6. Blog statis `blog.jejakkinerja.id`

Blog artikel pendukung Jejak Kinerja dan konten Si Mer (`@simer_id`) ada di folder `blog/` (Astro 7, output statis) dan dilayani Caddy langsung dari berkas statis, tanpa proses Node.js tambahan.

### 6.1 DNS

Di Cloudflare → `jejakkinerja.id` → DNS → Add record:

| Type | Name | Content | Proxy status |
| --- | --- | --- | --- |
| `A` | `blog` | `43.128.101.74` | **DNS only** (awan abu-abu) |

Verifikasi: `dig +short A blog.jejakkinerja.id` → `43.128.101.74` (sama dengan `sop.jejakkinerja.id` dan `skp.jejakkinerja.id`).

### 6.2 Konfigurasi lingkungan blog

Buat `/opt/jejak-kinerja/blog/.env` (jangan di-commit, `chmod 600`):

```env
PUBLIC_POSTHOG_KEY=phc_...
PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
PUBLIC_GOOGLE_SITE_VERIFICATION=...
```

Tanpa `PUBLIC_POSTHOG_KEY`, build tetap berhasil dan analytics non-aktif (no-op).

### 6.3 Build & tes

```bash
cd /opt/jejak-kinerja/blog
npm ci
npm run periksa        # validasi konten artikel
npm run build          # periksa → astro build → dist/
npm test               # node --test tests/*.test.mjs
ls -la dist             # index.html, artikel/, rss.xml, robots.txt, llms.txt, sitemap-index.xml, 404.html, _astro/
```

Jangan jalankan build aplikasi utama dan build blog bersamaan agar RAM VPS cukup.

### 6.4 Caddy

Tambahkan blok di `blog/deploy/Caddyfile.example` ke `/etc/caddy/Caddyfile`, lalu:

```bash
sudo cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.bak.$(date +%Y%m%d%H%M%S)
sudoedit /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
systemctl is-active caddy
```

Blok tersebut melayani `root * /opt/jejak-kinerja/blog/dist`, cache immutable untuk `/_astro/*`, `handle_errors` 404 → `/404.html`, dan CSP yang mengizinkan PostHog (`connect-src 'self' https://us.i.posthog.com https://us-assets.i.posthog.com`) dengan `script-src 'self'`.

### 6.5 Verifikasi pasca-deploy

```bash
curl -sI https://blog.jejakkinerja.id/ | head -15
curl -sI https://blog.jejakkinerja.id/ | grep -i content-security-policy
curl -s -o /dev/null -w 'HOME=%{http_code}\n' https://blog.jejakkinerja.id/
curl -s -o /dev/null -w 'ARTIKEL=%{http_code}\n' https://blog.jejakkinerja.id/artikel/cara-mengisi-log-harian-skp-ekinerja/
curl -s -o /dev/null -w 'RSS=%{http_code}\n' https://blog.jejakkinerja.id/rss.xml
curl -s -o /dev/null -w 'SITEMAP=%{http_code}\n' https://blog.jejakkinerja.id/sitemap-index.xml
curl -s -o /dev/null -w 'ROBOTS=%{http_code}\n' https://blog.jejakkinerja.id/robots.txt
curl -s -o /dev/null -w 'LLMS=%{http_code}\n' https://blog.jejakkinerja.id/llms.txt
curl -s -o /dev/null -w '404=%{http_code}\n' https://blog.jejakkinerja.id/artikel/tidak-ada/
curl -s https://blog.jejakkinerja.id/robots.txt
curl -s https://blog.jejakkinerja.id/artikel/cara-mengisi-log-harian-skp-ekinerja/ | grep -o '"@type":"BlogPosting"'
curl -s https://blog.jejakkinerja.id/ | grep -c 'posthog'
curl -s -o /dev/null -w 'APP_HEALTH=%{http_code}\n' https://jejakkinerja.id/api/health
curl -s https://jejakkinerja.id/tentang | grep -c 'blog.jejakkinerja.id'
```

Expected: `HOME=200`, `ARTIKEL=200`, `RSS=200`, `SITEMAP=200`, `ROBOTS=200`, `LLMS=200`, `404=404`, `APP_HEALTH=200`, CSP memuat host PostHog, `robots.txt` memuat `Sitemap: https://blog.jejakkinerja.id/sitemap-index.xml`, dan halaman artikel memuat `"@type":"BlogPosting"`. Bila `NEXT_PUBLIC_URL_BLOG` terpasang di aplikasi utama, `https://jejakkinerja.id/tentang` memuat tautan `blog.jejakkinerja.id`.

### 6.6 Rollback

Hapus/komentari blok `blog.jejakkinerja.id` di `/etc/caddy/Caddyfile` (atau pulihkan dari `Caddyfile.bak.*`), lalu `sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy`. Aplikasi utama tidak terpengaruh karena tidak ada proses systemd tambahan untuk blog.
