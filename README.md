# Jejak Kinerja

Asisten AI untuk **ASN (Pelaksana, Pejabat Fungsional, Tenaga Kependidikan) dan Dosen ASN**: ceritakan kegiatan harian lewat chat, suara, Bot Telegram, Ekstensi Chrome, atau AI Harness (MCP), lalu dapatkan draf log harian dan narasi realisasi SKP yang terikat ke RHK dan siap disalin ke portal e-Kinerja. Mengikuti **PermenPANRB No. 6/2022** serta panduan e-SKP.

Jejak Kinerja bersifat *open-source* (**AGPL-3.0**) dan **tidak berafiliasi** dengan BKN, KemenPANRB, Kemdiktisaintek, atau instansi mana pun.

---

## Status Sistem Terkini (11 Desember 2026)

- **Produksi Aktif:** `https://jejakkinerja.id` berjalan di VPS (`systemd`) dan Supabase Cloud dengan **43 berkas migrasi** (`0000` sampai `0042`), Google OAuth & Google Drive (`drive.file`), Bot Telegram (teks + voice note), Remote MCP Server (`/api/mcp` + OAuth 2.1 PKCE), Outbound Webhook bertanda tangan HMAC-SHA256, cron pemeliharaan & rekonsiliasi saldo River Console harian, serta fondasi SEO/GEO publik (`/robots.txt`, `/sitemap.xml`, JSON-LD, Open Graph, dan `/llms.txt`).
- **Verifikasi Terbaru:**
  - **Uji Unit & Komponen (`npm test` di Node v22):** **76 berkas uji (389 tes)** lulus 100%.
  - **Pemeriksaan Lint & Tipe (`npm run lint`, `npx tsc --noEmit`):** 0 galat.
  - **Build Produksi (`npm run build`):** 128 rute statis/dinamis App Router terkompilasi.
  - **Ekstensi Chrome (`npm run ekstensi:bangun`):** Manifest V3 terbangun di `ekstensi/dist/lokal/`.
  - **Verifikasi HTTP Produksi Live (`node scripts/uji-prod-live.cjs --semua`):** 13/13 pemeriksaan lulus (healthcheck, halaman publik, `/llms.txt`, RFC 9728/8414 OAuth discovery, CORS MCP, batas payload 413, dan guard `401` seluruh endpoint privat).

---

## Alur Utama Aplikasi

1. **Masuk:** Login via Google OAuth atau kode OTP 6 digit email.
2. **Masukkan Rencana SKP:** Unggah PDF atau tempel teks (streaming SSE progres + tombol **Batalkan**), lalu simpan RHK aktif.
3. **Catat Kegiatan:** Ceritakan aktivitas sehari-hari lewat `/catat` (ketik, dikte/rekam suara, lampiran PDF/gambar ke Drive, atau agenda kalender `.ics`), **Bot Telegram**, **Ekstensi Chrome (Catat Cepat)**, maupun **AI Harness via MCP**.
4. **Periksa & Setujui:** AI hanya membuat draf dan tidak pernah mengarang angka/bukti; pengguna memeriksa serta menyetujui tiap entri (dilengkapi deteksi otomatis **Duplikat** & **Tanpa Bukti** di `/log` dan `/realisasi`).
5. **Susun Realisasi & Salin ke Portal:** Ringkas narasi realisasi per RHK (TW1–TW4 & Tahunan) dengan streaming SSE + **Batalkan**, lalu salin berurutan, isi lewat Ekstensi Chrome, atau unduh arsip CSV/PDF/ZIP.

---

## Menjalankan di Komputer Lokal

Panduan lengkap instalasi dari nol tersedia di [docs/LOKAL.md](docs/LOKAL.md).

Ringkasan cepat (membutuhkan Node.js 22 dan Docker/OrbStack):

```bash
npm install
npm run db:start            # Menyalakan Supabase lokal; catat API URL & Publishable key
cp .env.example .env.local  # Lengkapi variabel lingkungan
npm run dev                 # Buka http://localhost:3000
```

Kotak surat OTP email lokal tersedia di Mailpit (`http://127.0.0.1:54324`), dan dashboard database di Supabase Studio (`http://127.0.0.1:54323`).

### Monitoring error (opsional)

Sentry dipakai untuk error tracking dan performance. Tanpa DSN, SDK non-aktif dan aplikasi berjalan normal.

```bash
# .env.local
NEXT_PUBLIC_SENTRY_DSN=   # DSN klien (browser)
SENTRY_DSN=              # DSN server/edge (boleh sama dengan di atas)
# Opsional, untuk unggah source map saat build:
SENTRY_AUTH_TOKEN=
SENTRY_ORG=
SENTRY_PROJECT=
```

Buat project Sentry (platform **Next.js**), salin DSN dari *Project Settings → Client Keys*, lalu isi `.env.local` (jangan di-commit). Privasi otomatis: NIP/NIK/email/HP/NPWP disamarkan dan token/sandi/OTP/authorization/cookie dibuang sebelum event dikirim (lihat `src/lib/sentry-privasi.ts`).

### Analytics produk (opsional)

PostHog dipakai untuk web analytics dan funnel event produk. Tanpa kunci, analytics non-aktif (no-op) dan aplikasi berjalan normal.

```bash
# .env.local
NEXT_PUBLIC_POSTHOG_KEY=        # Project API Key (phc_...) dari PostHog
NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
```

Buat project PostHog, salin *Project API Key* dari *Project Settings*, lalu isi `.env.local` (jangan di-commit). Event yang dikirim (`src/lib/analitik.ts`):

| Event | Kapan | Properti |
|---|---|---|
| `demo_dibuka` | Halaman demo dibuka | `utm_source`, `utm_medium`, `utm_campaign` (bila ada di URL) |
| `daftar_berhasil` | Akun baru aktif lewat kode email | `metode` |
| `log_dibuat` | Log harian disetujui & tersimpan | `hari_libur`, `punya_rhk`, `dengan_bukti` |
| `rencana_skp_diimpor` | Rencana SKP hasil impor disimpan | `jumlah_rhk`, `tahun` |
| `pembayaran_sukses` | Webhook pembayaran menambah kredit | `paket`, `kredit` |

Privasi: `person_profiles: "identified_only"` (aplikasi tidak pernah memanggil `identify`), session recording dimatikan, dan setiap event dibersihkan dari NIP/NIK/NPWP/email/HP/nama serta kredensial sebelum dikirim; parameter URL selain `utm_*` juga dibuang. Disarankan mematikan *GeoIP* di pengaturan project PostHog.

Melihat data: buka PostHog → *Product analytics* → buat insight *Funnels* dengan urutan `demo_dibuka` → `daftar_berhasil` → (`log_dibuat` atau `rencana_skp_diimpor`) → `pembayaran_sukses`; pecah `demo_dibuka` per `utm_source` untuk mengukur CTR konten per kanal.

### Blog statis (`blog.jejakkinerja.id`)

Folder [`blog/`](blog/README.md) berisi situs blog statis (Astro 7) untuk artikel pendukung Jejak Kinerja dan konten Si Mer (`@simer_id`) dari Instagram, Telegram, dan YouTube. Blog di-deploy terpisah dari aplikasi utama dan dilayani Caddy sebagai berkas statis. Detail lengkap ada di [blog/README.md](blog/README.md) dan bagian 6 di [docs/DEPLOY.md](docs/DEPLOY.md).

Tautan **Blog** di menu utama dan footer halaman publik aplikasi utama dapat diatur lewat `NEXT_PUBLIC_URL_BLOG` (bawaan `https://blog.jejakkinerja.id`).

```bash
cd blog
npm ci               # pasang dependensi blog
npm run dev         # server pengembangan Astro
npm run periksa     # validasi konten artikel
npm run build       # periksa + astro build → dist/
npm test             # node --test tests/*.test.mjs
node scripts/dari-simer.mjs <slug> --tulis   # konversi korsel Si Mer → draf artikel
```

---

## Daftar Perintah Penting

| Perintah | Fungsi & Keterangan |
|---|---|
| `npm run dev` | Menjalankan server pengembangan Next.js (`http://localhost:3000`) |
| `npm run build` | Membangun bundel produksi teroptimasi |
| `npm start` | Menjalankan server produksi Next.js |
| `npm test` | Menjalankan seluruh uji unit & komponen Vitest (`389` tes) |
| `npm run lint` | Pemeriksaan ESLint |
| `npm run ekstensi:bangun` | Membangun paket Ekstensi Chrome Manifest V3 ke `ekstensi/dist/` |
| `npm run uji:prod -- --semua` | Smoke check HTTP live terhadap `https://jejakkinerja.id` |
| `npm run cron:pemeliharaan` | Menjalankan pembersihan OAuth/Telegram/webhook & rekonsiliasi saldo River Console |
| `npm run uji:alur` | Uji alur fungsional multi-tenant & RLS terhadap Supabase lokal |
| `npm run uji:keamanan` | Audit keamanan otomatis (RLS, IDOR, `security definer`, formula CSV, headers) |
| `npm run uji:e2e` / `npm run uji:e2e:prod` | Pengujian Playwright E2E lokal (28 berkas skenario di `e2e/`, masuk `.gitignore` / tidak dipublikasikan) |
| `npm run uji:ai` | Validasi AI *end-to-end* dengan dokumen SKP riil |
| `npm run pantau` | Pemantau keluaran AI lokal (`AI_JEJAK=1`) di `http://127.0.0.1:3100` |
| `npm run skill:uji -- <skill>` | Evaluasi regresi kualitas keluaran prompt per *skill* |
| `npm run admin:tambah -- --email <email>` | Mendaftarkan atau mengelola admin pada tabel `public.admin_users` |
| `npm run db:start` / `db:stop` / `db:reset` | Mengelola stack Supabase lokal dan menerapkan ulang seluruh 43 migrasi |

---

## Penyedia AI & Konfigurasi Dinamis

Pengelola dapat mengatur penyedia **Utama** dan **Cadangan** (termasuk `Base URL` kustom anti-SSRF, *failover* otomatis, dan tombol Uji Koneksi) langsung dari panel `/admin/pengaturan` (tersimpan terenkripsi di `admin_penyedia_ai`). Jika tabel belum diisi, sistem memakai variabel lingkungan:

| `AI_PROVIDER` | Variabel Kunci | Model Bawaan |
|---|---|---|
| `river` (produksi aktif) | `RIVER_API_KEY` | `deepseek-ai/DeepSeek-V4.1-Flash` |
| `anthropic` | `ANTHROPIC_API_KEY` | `claude-haiku-5-5` (log) & `claude-sonnet-5-5` (impor/realisasi) |
| `openai_kompatibel` | `OPENAI_API_KEY` / BYOK | `gpt-4.1-mini` & `gpt-4.1` (atau endpoint kompatibel OpenAI) |
| `palsu` | *(tanpa kunci)* | Penyedia simulasi lokal untuk uji E2E bebas kredit (dilarang di produksi) |

Untuk transkripsi audio server fallback (`POST /api/catat/transkrip` & *voice note* Bot Telegram), konfigurasikan `STT_API_KEY` (opsional bersama `STT_BASE_URL` & `STT_MODEL`) atau `OPENAI_API_KEY`.

---

## Indeks Dokumentasi Perangkat Lunak

### Dokumentasi Teknis & Arsitektur
- **Arsitektur Lengkap & Basis Data:** [docs/ARSITEKTUR.md](docs/ARSITEKTUR.md)
- **Referensi API, Rute Halaman, MCP, & Webhook:** [docs/REFERENSI-API.md](docs/REFERENSI-API.md)

### Dokumentasi Operasional & Pengujian
- **Panduan Komputer Lokal Baru:** [docs/LOKAL.md](docs/LOKAL.md)
- **Panduan Operasional Admin & SQL:** [docs/ADMIN.md](docs/ADMIN.md)
- **Panduan Deploy Produksi (Supabase Cloud, VPS, Vercel):** [docs/DEPLOY.md](docs/DEPLOY.md)
- **Dokumentasi Blog Statis (`blog.jejakkinerja.id`):** [blog/README.md](blog/README.md)
- **Dokumentasi Ekstensi Chrome:** [ekstensi/README.md](ekstensi/README.md)

---

## Lisensi

AGPL-3.0 — proyek *open-source* independen yang dapat dipasang sendiri (*self-hosted*) menggunakan kunci API AI Anda sendiri. Paket kredit hanya berlaku untuk layanan cloud terkelola beserta pemrosesan AI dan ekstensi portal.
