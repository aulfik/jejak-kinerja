# Dokumentasi Arsitektur Perangkat Lunak — Jejak Kinerja

Dokumen ini adalah referensi teknis menyeluruh mengenai arsitektur, struktur kode, skema basis data, orkestrasi AI, keamanan, serta variabel lingkungan **Jejak Kinerja** per **3 Desember 2026** (mencakup migrasi `0000` sampai `0039`, Tahap 1–5, dan Tahap 6 Jalur A–D).

> **Konteks Produk:** Jejak Kinerja adalah asisten pencatatan log harian SKP dan penyusunan narasi realisasi berbasis AI yang mematuhi **PermenPANRB No. 6/2022** serta panduan e-Kinerja. Aplikasi mendukung seluruh rumpun **ASN (Pelaksana, Pejabat Fungsional, Tenaga Kependidikan) dan Dosen ASN**. Jejak Kinerja merupakan perangkat lunak sumber terbuka (**AGPL-3.0**) independen dan tidak berafiliasi dengan instansi pemerintah mana pun.

---

## 1. Tumpukan Teknologi (Tech Stack)

| Lapisan | Teknologi | Catatan Implementasi |
|---|---|---|
| **Framework Web & API** | Next.js `16.5` (App Router), React `19.2`, TypeScript `5` | 128 rute statis/dinamis, Server Components, Server-Sent Events (SSE) |
| **Gaya & UI** | Tailwind CSS `4`, `lucide-react` | Tema terang & gelap (`public/tema.js`), komponen Notion-style di `src/components/notion/` |
| **Basis Data & Auth** | Supabase (PostgreSQL, Auth OTP & Google OAuth, RLS) | `@supabase/ssr` & `@supabase/supabase-js`, 43 berkas migrasi di `supabase/migrations/` |
| **Validasi Skema** | Zod `4.6` | Validasi masukan HTTP, skema Structured Outputs AI, skema MCP tools |
| **Penyedia AI** | River AI (`openai` SDK), Anthropic (`@anthropic-ai/sdk`), OpenAI-kompatibel | Failover penyedia admin, BYOK terenkripsi AES-256-GCM, fallback STT (`/audio/transcriptions`) |
| **Ekosistem Agen (MCP)** | `@modelcontextprotocol/sdk` `1.32` | Streamable HTTP (`/api/mcp`), OAuth 2.1 + PKCE + RFC 7591, stdio bridge (`scripts/mcp-server.cjs`) |
| **Pemrosesan Dokumen** | `unpdf`, `pdf-lib` | Ekstraksi teks PDF, ekspor arsip laporan PDF/ZIP, kuitansi pembayaran PDF |
| **Ekstensi Browser** | Chrome Extension Manifest V3 | `ekstensi/src/`, autofill portal e-Kinerja & Quick Capture (AI) |
| **Pengujian** | Vitest `5.0`, Testing Library, Playwright `1.64`, `@axe-core/playwright` | 76 berkas uji unit/komponen (389 tes) & 28 skenario E2E lokal di `e2e/` (masuk `.gitignore`) |

---

## 2. Arsitektur Tingkat Tinggi

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                                 KANAL MASUK                                  │
│  Web App (/catat, /log, /realisasi)   Telegram Bot (teks & voice note)       │
│  Ekstensi Chrome (Autofill & Quick)   AI Harness Eksternal (MCP HTTP/Stdio) │
└───────────────┬──────────────────────────────────────────┬───────────────────┘
                │                                          │
                ▼                                          ▼
┌───────────────────────────────┐        ┌─────────────────────────────────────┐
│   Next.js App Router & API    │        │  OAuth 2.1 + PKCE & Token Statis    │
│   Guard Auth / Rate Limiter   │◄──────►│  (.well-known/*, /api/mcp, audit)   │
└───────────────┬───────────────┘        └─────────────────────────────────────┘
                │
                ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                    ORCHESTRATOR & GUARDRAIL AI (Server)                      │
│  prompts/SOUL.md + prompts/skills/*/SKILL.md + prompts/referensi/*.md        │
│  - Resolusi Rumpun Peran (src/lib/peran-pengguna.ts: dosen | asn_umum)       │
│  - Redaksi PII/Rahasia (src/lib/privasi.ts: NIP, NIK, No. HP, Token/Key)     │
│  - Kredit Atomik Pra-Eksekusi (tahan_kredit + trigger ai_usage_tagih)        │
│  - Failover Multi-Penyedia & BYOK + SSE Progress + AbortSignal               │
└───────────────┬──────────────────────────────────────────────────────────────┘
                │ (Human-in-the-loop: wajib persetujuan manusia)
                ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                 SUPABASE POSTGRESQL (RLS & Security Definer)                 │
│  profiles · rencana_skp · rhk · rhk_nonaktif · logs · realisasi · ingatan    │
│  ai_usage · tarif_model · ledger_penyedia · admin_penyedia_ai · mcp_*        │
│  webhook_endpoint · webhook_delivery · cron_riwayat · notifikasi             │
└───────────────┬──────────────────────────────────────────────────────────────┘
                │
       ┌────────┴──────────────────────────────┐
       ▼                                       ▼
┌───────────────────────────────┐    ┌─────────────────────────────────────────┐
│    EKSPOR & ARSIP KINERJA     │    │      OTOMASI & PEMELIHARAAN HARIAN      │
│  - Salin Berurutan / Ekstensi │    │  - Outbound Webhook HMAC (B1)           │
│  - CSV UTF-8, Arsip PDF/ZIP   │    │  - Cron Pemeliharaan & River Sync (B2)  │
│  - Kalender iCal (.ics)       │    │  - Peringatan Admin ke Telegram         │
└───────────────────────────────┘    └─────────────────────────────────────────┘
```

### Prinsip Desain Utama
1. **Manusia Memutuskan, AI Menyiapkan Draf (`prompts/SOUL.md`):** Tidak ada fitur AI (Web, Telegram, Ekstensi, maupun MCP) yang boleh menulis langsung ke `logs` atau `realisasi` tanpa persetujuan eksplisit pengguna.
2. **Tanpa Mengarang Fakta (`Zero Hallucination Guard`):** Validator deterministik memeriksa hasil AI (`periksaRhkBersumber`, `periksaNarasiRealisasi`, `porsiAsing`) agar angka, bukti, atau kegiatan fiktif tidak lolos ke draf.
3. **Kredit Atomik Tanpa Kebocoran:** Sebelum memanggil penyedia AI, saldo ditahan di `kredit_tahan` melalui `tahan_kredit`. Kegagalan skema, pembatalan pengguna (`AbortSignal`), atau gagal jaringan melepaskan reservasi tanpa menagih pengguna.
4. **Isolasi Multi-Tenant Berbasis RLS:** Seluruh tabel data pengguna dilindungi kebijakan `Row Level Security` (`auth.uid() = user_id`), sedangkan kolom rahasia (`secret_ciphertext`, `api_key_ciphertext`) ditutup dari peran `anon` dan `authenticated`.

---

## 3. Struktur Direktori Proyek

| Direktori / Berkas | Fungsi |
|---|---|
| `src/app/` | Rute App Router: halaman publik, grup `(app)` berautentikasi, `/admin/*`, dan `src/app/api/*` |
| `src/components/` | Komponen antarmuka bersama (`layout/app-sidebar.tsx`, `notion/`, `progres.tsx`, `onboarding.tsx`, `kredit-habis.tsx`, `halaman-publik.tsx`) |
| `src/lib/` | Logika bisnis murni (diuji Vitest) dan modul server (`*-server.ts`) |
| `src/lib/ai/` | Orkestrator AI (`klien.ts`), skema prompt (`impor.ts`, `log.ts`, `realisasi.ts`, `revisi.ts`, `skill.ts`, `konversi.ts`, `palsu.ts`) |
| `src/lib/__tests__/` | Pengujian unit modul inti & utilitas murni |
| `src/proxy.ts` | Penyegar sesi Supabase untuk rute non-statis; mengecualikan `/api/*`, `/.well-known/*`, `/llms.txt`, dan halaman publik |
| `prompts/` | `SOUL.md`, `skills/*/SKILL.md` (8 skill), dan `referensi/` (`aturan-permen.md`, `jf-dosen.md`, `peran-asn-umum.md`, `pola-narasi.md`, `struktur-rencana-skp.md`) |
| `konten/bantuan/` | 10 artikel Markdown Pusat Bantuan (`/bantuan/[slug]`) |
| `supabase/migrations/` | 43 berkas SQL migrasi skema, indeks, trigger, RLS, dan RPC `security definer` |
| `ekstensi/` | Kode sumber Ekstensi Chrome Manifest V3 (`ekstensi/src/`), skrip bangun (`scripts/bangun-ekstensi.cjs`), dan keluaran `ekstensi/dist/` |
| `scripts/` | Skrip CLI operasional: `uji-prod-live.cjs`, `cron-pemeliharaan.cjs`, `mcp-server.cjs`, `admin-kelola.cjs`, `admin-bayar.cjs`, `uji-alur.cjs`, `uji-keamanan.cjs`, `uji-ai.cjs`, `uji-e2e-prod.cjs`, `pantau/*` |
| `e2e/` | 28 skenario uji Playwright E2E (lokal, masuk daftar `.gitignore`) |
| `blog/` | Situs blog statis Astro 7 untuk `blog.jejakkinerja.id`: `konten/artikel/*.md`, `scripts/periksa-konten.mjs`, `scripts/dari-simer.mjs`, `src/`, `tests/`, `deploy/Caddyfile.example` (lihat [blog/README.md](../blog/README.md)) |
| `docs/` | Dokumentasi pengembangan, lokal, admin, deploy, arsitektur, API, dan uji manual |

---

## 4. Lapisan AI, Prompt, & Orkestrasi (`src/lib/ai/`)

### 4.1 Penyelesaian Penyedia & Failover (`src/lib/ai/klien.ts` & `src/lib/ai-penyedia-server.ts`)
Urutan pemilihan kredensial saat memanggil `panggilTerstruktur()`:
1. **BYOK Pengguna (`pengguna_kunci_ai`):** Jika pengguna mengaktifkan kunci API pribadinya (`anthropic`, `openai`, atau `openai_kompatibel`), sistem memakai kunci terenkripsi milik pengguna tersebut tanpa memotong kredit platform.
2. **Konfigurasi Penyedia Admin (`admin_penyedia_ai`):** Sistem mengambil daftar penyedia aktif yang diurutkan `peran = 'utama'` diikuti `cadangan` (berindeks cache memori 30 detik). Jika `failoverAktif` aktif dan penyedia utama gagal dengan error jaringan/timeout/`401`/`403`/`429`/`5xx` sebelum respons valid diterima, sistem otomatis mencoba entri cadangan (maksimal 2 cadangan) serta mengirim peringatan ke admin melalui `kirimAlertAdmin()`.
3. **Fallback Environment Variable:** Jika `admin_penyedia_ai` kosong, sistem membaca `AI_PROVIDER` (`river` / `anthropic` / `openai_kompatibel` / `palsu`). Mode `palsu` dilarang otomatis di lingkungan produksi (`sedangProduksi()`).

### 4.2 Redaksi Privasi & Rumpun Peran
- **`redaksiSensitif()` (`src/lib/privasi.ts`):** Sebelum teks dikirim ke penyedia AI eksternal (termasuk saat impor Rencana SKP PDF, impor log PDF, lampiran `/catat`, atau transkrip suara), sistem meredaksi pola angka NIP 18 digit, NIK 16 digit, nomor telepon/WhatsApp, token bearer/JWT, serta pola kunci API (`sk-*`, `rv_*`, `ghp_*`).
- **`deteksiRumpunPeran()` & `susunBlokProfilPeran()` (`src/lib/peran-pengguna.ts`):** Mendeteksi apakah akun berlatar `dosen`, `asn_umum`, atau `netral`, lalu menyuntikkan `<profil_peran>` dan memuat referensi tambahan [peran-asn-umum.md](../prompts/referensi/peran-asn-umum.md) agar AI tidak mengasumsikan perkuliahan atau SKS bagi pegawai non-dosen.

### 4.3 Streaming Progres SSE & `AbortSignal`
- **Helper Server (`src/lib/sse-server.ts`) & Klien (`src/lib/sse-klien.ts`):** Rute AI berdurasi panjang (`/api/catat`, `/api/realisasi`, `/api/impor`, `/api/log/impor/pdf`) mendukung header `Accept: text/event-stream` (atau `?stream=1`) untuk mengirim event `tahap`, `hasil`, dan `galat`.
- **Pembatalan Hulu-ke-Hilir:** Saat pengguna menekan tombol **Batalkan**, `AbortController` klien memutus koneksi HTTP dan `ReadableStream.cancel()` memicu `AbortSignal` yang membatalkan stream OpenAI/Anthropic upstream (`GalatDibatalkan`).

### 4.4 Speech-to-Text (`src/lib/transkrip.ts` & `src/lib/transkrip-server.ts`)
- Di browser `/catat`, dikte suara memakai Web Speech API (`id-ID`) terlebih dahulu.
- Untuk browser yang tidak mendukung Web Speech API (mis. Firefox) maupun pesan suara/audio Bot Telegram, server memproses audio maksimal 10 MB melalui `transkripAudioServer()` ke endpoint OpenAI-compatible (`/audio/transcriptions`), memakai `STT_API_KEY`, fallback `OPENAI_API_KEY`, atau kunci BYOK OpenAI pengguna.

---

## 5. Arsitektur Basis Data (`supabase/migrations/`)

Seluruh perubahan skema tercatat secara kronologis dalam 54 berkas migrasi (`20261101000000` sampai `20261230000053_fitur_ai_rencana_aksi.sql`).

### 5.1 Daftar Tabel Utama

| Kelompok | Tabel | Fungsi & Kontrol Akses |
|---|---|---|
| **Identitas & Pengaturan** | `profiles`, `pengaturan_aplikasi`, `kontak_dukungan`, `notifikasi` | Profil pegawai (NIP, jabatan, unit, folder Drive, onboarding, `profiles.portal_bawaan`), konfigurasi global, CS publik, dan lonceng aktivitas |
| **Kinerja SKP** | `rencana_skp`, `rhk`, `rhk_nonaktif`, `logs`, `realisasi`, `rencana_aksi`, `bukti_dukung`, `hari_libur` | Kontrak SKP multi-portal (`rencana_skp.portal`: `'osdm'`/`'bkn'`, status `aktif`/`arsip`), RHK, tanda nonaktif per TW, log harian (`menunggu_rhk`, `idempotency_key`), realisasi per `(rhk_id, indikator_kunci, periode, tahun)`, butir rencana aksi & bukti dukung BKN. Tabel `rencana_aksi` dan `bukti_dukung` mengaktifkan RLS milik sendiri (`user_id = auth.uid()` untuk `authenticated`) dan `revoke all` dari `anon` |
| **Percakapan & Ingatan** | `chat_messages`, `ingatan` | Riwayat chat `/catat` (termasuk draf JSON & status tersimpan per indeks) serta memori jangka panjang pengguna |
| **Kredit & Penagihan** | `kredit_mutasi`, `kredit_tahan`, `kredit_bonus_email`, `pembayaran`, `pembayaran_counter`, `tagihan_gateway` | Saldo kredit atomik (100 gratis per email unik), reservasi pra-eksekusi, paket kredit (`PAKET_KREDIT`), nomor kuitansi `JK/YYYY/XXXX` |
| **Pelacakan Token & Admin** | `ai_usage`, `tarif_model`, `ledger_penyedia`, `admin_users`, `admin_penyedia_ai` | Log token per panggilan (`saluran`, `provider_request_id`, `status_panggilan`, `biaya_usd`), tarif per 1M token, top-up & rekonsiliasi saldo River, daftar admin, kunci penyedia terenkripsi |
| **BYOK & Integrasi** | `pengguna_kunci_ai`, `drive_tautan`, `telegram_tautan`, `telegram_kode_tautan` | Kunci API pribadi AES-256-GCM, token OAuth Google Drive (`drive.file`), penautan chat Telegram |
| **MCP & OAuth 2.1** | `mcp_token`, `mcp_audit_log`, `mcp_oauth_client`, `mcp_oauth_code` | Token MCP SHA-256 (`baca`/`tulis`), log audit eksekusi tool, registrasi klien dinamis & kode PKCE `S256` |
| **Webhook & Cron** | `webhook_endpoint`, `webhook_delivery`, `cron_riwayat` | Endpoint webhook pengguna (`secret_ciphertext` tertutup dari klien), jejak pengiriman, riwayat pemeliharaan harian |

### 5.2 Mekanisme Penagihan Token & Tarif (`migrasi 0020`, `0034`, `0035`)
1. Aplikasi memanggil `tahan_kredit(fitur, permintaan_id)` untuk menahan kuota perkiraan (`PERKIRAAN_KREDIT`).
2. Setelah respons AI valid, aplikasi memasukkan baris ke `ai_usage` dengan `tagih = true`.
3. Trigger `ai_usage_isi_biaya_trg` (`before insert`) menghitung `biaya_usd` otomatis dari `public.tarif_model` untuk kombinasi `(penyedia, model)`.
4. Trigger `ai_usage_tagih` (`after insert`) menghitung kredit aktual dari `pengaturan_aplikasi['harga_layanan_kredit']` (`mode = 'tarif_plus_layanan'` atau fallback token), memotong saldo bersih di `kredit_mutasi`, dan melepaskan `kredit_tahan`.

---

## 6. Model Keamanan & Proteksi Produksi

1. **Header Keamanan & CSP (`next.config.ts`):** Menetapkan `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, menonaktifkan `X-Powered-By`, serta menegakkan Content Security Policy (`frame-ancestors 'none'`, `object-src 'none'`, origin Supabase & Google Picker yang terukur).
2. **Isolasi Rahasia Server:** Kolom sensitif (`admin_penyedia_ai`, `pengguna_kunci_ai.kunci_ciphertext`, `drive_tautan`, `mcp_oauth_client`, `mcp_oauth_code`, `cron_riwayat`, `webhook_endpoint.secret_ciphertext`) tidak dapat di-`SELECT` langsung oleh peran klien Supabase; dekripsi AES-256-GCM (`src/lib/kunci-ai-kripto.ts`) hanya berjalan di server via `BYOK_ENCRYPTION_KEY` + `SUPABASE_SERVICE_ROLE_KEY`.
3. **Proteksi Anti-SSRF (`src/lib/ai-penyedia.ts`, `src/lib/ai-penyedia-server.ts`, `src/lib/webhook.ts`, `src/lib/webhook-server.ts`):**
   - Menolak skema non-HTTPS di produksi, kredensial dalam URL, host `.internal`/`.local`/`metadata.google.internal`, dan rentang IP privat/link-local/loopback (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, IPv6 ULA/link-local).
   - Melakukan resolusi DNS (`dns.lookup(..., { all: true })`) sebelum penyimpanan maupun sebelum pengiriman untuk mencegah *DNS rebinding*, serta mengirim `fetch` dengan `redirect: "error"`.
4. **Rate Limiting & Concurrency (`src/lib/rate-limit.ts`):** Memproteksi `/api/mcp` (`BATAS_MCP_UMUM`: 60 req/menit, 5 konkuren), endpoint AI pengguna (`BATAS_AI_PENGGUNA`: 20 req/menit, 3 konkuren), uji kunci AI & webhook uji (10 req/menit, 2 konkuren), dan OAuth MCP (`BATAS_OAUTH_MCP`).
5. **Hardening MCP HTTP (`src/lib/mcp-http.ts`):** Validasi header `Origin` pada `POST`/`OPTIONS` terhadap allowlist (`APP_URL` + `MCP_ALLOWED_ORIGINS`), CORS non-wildcard, dan penolakan payload JSON-RPC > 512 KB (`HTTP 413`, kode JSON-RPC `-32013`).
6. **Validasi Tanda Tangan Kriptografis:** Outbound webhook memakai HMAC-SHA256 (`X-Jejak-Signature: t=...,v1=...`) dengan verifikasi `timingSafeEqual`; webhook Telegram memakai header rahasia `timingSafeEqual`; endpoint `/api/cron/pemeliharaan` mewajibkan `CRON_SECRET` `timingSafeEqual`.
7. **Pencegahan Formula Injection CSV:** Ekspor CSV (`src/lib/csv-log.ts`) menetralkan sel berawalan `=`, `+`, `-`, `@` dengan prefiks `'` yang dibersihkan lagi saat re-impor di `src/lib/impor-log.ts`.

---

## 7. Variabel Lingkungan Lengkap

### 7.1 Inti Supabase, Aplikasi, & Enkripsi
| Variabel | Wajib (Prod) | Keterangan |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Ya | URL proyek Supabase (`http://127.0.0.1:54321` di lokal) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Ya | Kunci publishable/anon Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Ya | Kunci service-role khusus server-to-server (Telegram webhook, Cron, Webhook outbound, OAuth MCP, `admin_penyedia_ai`) |
| `APP_URL` / `NEXT_PUBLIC_APP_URL` | Ya | URL kanonis produksi (mis. `https://jejakkinerja.id`) untuk OAuth redirect, CORS MCP, dan metadata |
| `BYOK_ENCRYPTION_KEY` | Ya | Frasa rahasia acak ≥ 32 karakter untuk enkripsi AES-256-GCM (BYOK, token Drive, kunci penyedia admin, secret webhook) |
| `BYOK_ALLOW_DEV_FALLBACK` | Tidak | Isi `"1"` hanya bila menjalankan server non-Vercel lokal dengan `NODE_ENV=production` tanpa kunci |

### 7.2 Penyedia AI, River Console, & Voice STT
| Variabel | Keterangan |
|---|---|
| `AI_PROVIDER` | Mode penyedia bawaan jika `admin_penyedia_ai` belum diisi: `river`, `anthropic`, `openai_kompatibel`, atau `palsu` (lokal saja) |
| `RIVER_API_KEY`, `RIVER_BASE_URL` | Kunci API & base URL River AI (`https://api.river.ai/v1`); juga dipakai `river-console-server.ts` untuk saldo & ekspor River Console |
| `RIVER_MODEL_LOG`, `RIVER_MODEL_BERAT`, `RIVER_REASONING_EFFORT` | Penyesuaian model dan tingkat penalaran River per fitur |
| `ANTHROPIC_API_KEY` | Kunci API Anthropic (bila memakai Claude langsung atau sebagai cadangan) |
| `STT_API_KEY`, `STT_BASE_URL`, `STT_MODEL` | Endpoint Speech-to-Text OpenAI-compatible (`/audio/transcriptions`) untuk fallback `/api/catat/transkrip` & voice note Telegram |
| `OPENAI_API_KEY` | Fallback bawaan bila `STT_API_KEY` tidak diatur |

### 7.3 Admin, Keamanan Tambahan, & Cron
| Variabel | Keterangan |
|---|---|
| `ADMIN_EMAILS` | Allowlist email admin dipisah koma (tambahan di atas tabel `public.admin_users`) |
| `ADMIN_TELEGRAM_CHAT_ID` | ID chat Telegram penerima alert failover AI & saldo River kritis |
| `CRON_SECRET` | Token rahasia Bearer untuk memicu `POST /api/cron/pemeliharaan` |
| `CRON_TARGET_URL` | Target URL lokal/eksternal untuk `scripts/cron-pemeliharaan.cjs` (bawaan `APP_URL` atau `http://127.0.0.1:3000`) |
| `MCP_ALLOWED_ORIGINS` | Origin tambahan (pisah koma) yang diizinkan pada `OPTIONS`/`POST` `/api/mcp` |

### 7.4 Integrasi Google Drive, Telegram, Pembayaran, & Sosial Publik
| Variabel | Keterangan |
|---|---|
| `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET`, `NEXT_PUBLIC_GOOGLE_PICKER_API_KEY` | Kredensial OAuth Google Drive (`drive.file`) dan Google Picker API key |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET` | Kredensial Bot Telegram & secret header `x-telegram-bot-api-secret-token` |
| `PAYMENT_GATEWAY_PROVIDER`, `PAYMENT_GATEWAY_SECRET` | Provider & secret verifikasi webhook pembayaran (`midtrans` / `xendit` atau kosong bila manual via CS) |
| `NEXT_PUBLIC_TELEGRAM_ADMIN`, `NEXT_PUBLIC_WA_ADMIN` | Fallback kontak CS jika belum diisi lewat panel `/admin/pengaturan` |
| `NEXT_PUBLIC_URL_PORTAL`, `NEXT_PUBLIC_URL_EKSTENSI`, `NEXT_PUBLIC_URL_BLOG` | Tautan portal e-Kinerja, halaman listing Ekstensi Chrome, dan blog statis (`https://blog.jejakkinerja.id`) |
| `NEXT_PUBLIC_URL_GITHUB`, `NEXT_PUBLIC_URL_INSTAGRAM`, `..._FACEBOOK`, `..._YOUTUBE`, `..._X`, `..._LINKEDIN`, `..._TIKTOK` | Tautan media sosial di halaman publik (isi `"off"` untuk menyembunyikan bawaan) |

### 7.5 Variabel Khusus Pengembangan, Pengujian, & Utilitas CLI
`AI_JEJAK`, `AI_JEJAK_DIR`, `PANTAU_PORT`, `JEJAK_HARI_INI`, `TARGET_URL`, `PORT_UJI`, `NEXT_DIST_DIR`, `JEJAK_MCP_URL`, `JEJAK_MCP_TOKEN`, `SKP_PDF_PATH`, `SKP_PDF_TEST_PATH`, `SKP2026_DIR`, `UJI_RHK`, `UJI_TANPA_CATAT`, `STRICT`, `KONTAINER_DB`, `KURS`, `HARGA_INPUT_PER_JUTA`, `HARGA_OUTPUT_PER_JUTA`, `HARGA_CACHE_PER_JUTA`.

---

## 8. Subsistem Pendukung

### 8.1 Ekstensi Chrome (`ekstensi/src/`)
- **Manifest V3 v0.8.0 (`ekstensi/src/manifest.json`):** Izin dibatasi hanya `storage` dan `identity` (serta `host_permissions` dinamis untuk portal OSDM, portal e-Kinerja BKN, app, dan Supabase). Memuat `popup.html`/`popup.js` untuk autentikasi akun, pemilihan log/realisasi, dan blok **Catat Cepat (AI)**, `background.js` sebagai service worker penyampai pesan ke `/api/ekstensi/*`, serta `panel-inti.js` + `dom-reaktif.js` + `lib.js` dan dua adaptor portal terpisah: `ekstensi/src/adaptor-osdm.js` (bersama `page-bridge-osdm.js`) dan `ekstensi/src/adaptor-bkn.js`. Ekstensi hanya mengisi kolom dan tetap menyerahkan klik Simpan/OK akhir ke pengguna.
- **Build Paket Multi-Portal:** `npm run ekstensi:bangun` (`scripts/bangun-ekstensi.cjs`) mendukung `--portal osdm|bkn|semua`, `--target lokal|produksi`, dan `--zip` untuk menghasilkan paket siap muat di `ekstensi/dist/<target>/` beserta arsip `.zip` distribusi.

### 8.2 Pemeliharaan Otomatis (`scripts/cron-pemeliharaan.cjs`)
- Dijalankan via `npm run cron:pemeliharaan` atau crontab VPS (`15 19 * * *` UTC / `02:15 WIB`).
- Membersihkan kode OAuth MCP kedaluwarsa, kode tautan Telegram lama, riwayat delivery webhook > 30 hari, serta riwayat cron > 90 hari; menyelisih estimasi saldo lokal vs saldo resmi `console.river.ai/api/billing/balance` (`cron-river-YYYY-MM-DD`); menyinkronkan tarif publik River; dan mengirim peringatan ke admin bila saldo kritis.

### 8.3 Blog Statis (`blog/`)
- Situs statis Astro 7 (output `static`, `trailingSlash: "always"`) di `blog/`, terpisah dari aplikasi Next.js dan tanpa proses systemd tambahan.
- Konten: `blog/konten/artikel/*.md` dibaca content collection `artikel` (`blog/src/content.config.ts`); artikel `draf: true` tidak terbit di halaman, RSS, `llms.txt`, maupun sitemap.
- Halaman: beranda, `/artikel/[slug]/`, `/kategori/[kategori]/`, `/tag/[tag]/`, `/tentang/`, `404`, `rss.xml`, `robots.txt`, `llms.txt`, sitemap via `@astrojs/sitemap`.
- Analitik: `public.posthog-js` dimuat dinamis hanya bila `PUBLIC_POSTHOG_KEY` terisi (`blog/src/scripts/analitik.ts`, opsi di `blog/src/lib/opsi-analitik.ts`); Google Search Console lewat `PUBLIC_GOOGLE_SITE_VERIFICATION`.
- Deploy: Caddy melayani `blog/dist` untuk `blog.jejakkinerja.id`; contoh konfigurasi di `blog/deploy/Caddyfile.example`; langkah lengkap di [blog/README.md](../blog/README.md) dan [docs/DEPLOY.md](DEPLOY.md) bagian 6.

### 8.4 Multi-Portal OSDM dan e-Kinerja BKN
- **Utilitas & Validasi Portal (`src/lib/portal.ts`):** Menyediakan `BATAS_KARAKTER_PORTAL_BKN` (realisasi maks 45 karakter, sumber data/rencana aksi/target/nama bukti maks 255 karakter, URL bukti dukung maks 600 karakter), `normalisasiUrlBkn()` untuk menormalkan tautan `http(s)://`, serta `kinerjaHarianAktif()` untuk membaca flag modul Progress Harian (`isKinerjaHarian`) pada dokumen rencana BKN.
- **Skema Multi-Portal (`supabase/migrations/`):**
  - `20261230000051_multi_portal_skp_dan_periode.sql`: Menambah `profiles.portal_bawaan`, `rencana_skp.portal`/`eksternal_id`/`periode_mulai`/`periode_akhir`/`label_periode`/`status_portal` (mengizinkan multi-SKP BKN aktif dalam satu tahun), kolom `rhk.eksternal_id` & `rhk_pimpinan`, serta granularitas `indikator_kunci`, `sumber_data`, `diinput_portal_at`, dan periode `B01`–`B12`/`Final` pada `realisasi`.
  - `20261230000052_rencana_aksi_dan_bukti_dukung.sql`: Membuat tabel `rencana_aksi` (termasuk kolom trajectory Progress Harian) dan `bukti_dukung` dengan RLS milik sendiri serta memperbarui RPC `pindahkan_ke_versi_baru`.
  - `20261230000053_fitur_ai_rencana_aksi.sql`: Mendaftarkan fitur AI `rencana_aksi` ke `ai_usage`, `perkiraan_kredit`, `tahan_kredit`, dan `telegram_tahan_kredit`.
- **Rute API & MCP:** Rute web dan ekstensi mencakup `/api/rencana-aksi` (dan `/api/rencana-aksi/susun`), `/api/bukti-dukung`, `/api/rencana/kinerja-harian`, serta `/api/ekstensi/*` (`/api/ekstensi/data`, `/api/ekstensi/tandai`, `/api/ekstensi/catat`, `/api/ekstensi/impor/rhk`, `/api/ekstensi/impor/log`, `/api/ekstensi/impor/realisasi`, `/api/ekstensi/impor/rencana-aksi`, `/api/ekstensi/impor/bukti-dukung`). Pada Server MCP ditambahkan 3 tool Rencana Aksi BKN (`ambil_rencana_aksi`, `susun_draf_rencana_aksi`, `simpan_rencana_aksi_terverifikasi`).
- **Panduan Pengguna (`konten/bantuan/`):** Dokumentasi pengguna tersedia pada artikel bantuan `07-ekstensi-portal` ([konten/bantuan/07-ekstensi-portal.md](../konten/bantuan/07-ekstensi-portal.md)) dan `22-panduan-ekinerja-bkn` ([konten/bantuan/22-panduan-ekinerja-bkn.md](../konten/bantuan/22-panduan-ekinerja-bkn.md)).
