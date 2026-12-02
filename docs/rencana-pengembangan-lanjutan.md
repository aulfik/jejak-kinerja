# Rencana Pengembangan Lanjutan: Ikon, MCP Harness, Dashboard Token River AI, Riset Fitur, dan Pengaturan Dinamis `/admin`

Dokumen ini merangkum perencanaan teknis lima inisiatif pengembangan lanjutan untuk **Jejak Kinerja** berdasarkan kondisi kode per 2 Desember 2026.

---

## 1. Penyelarasan Ikon Website & Judul Tab Browser

### Kondisi Saat Ini
- Logo aplikasi di [src/components/logo.tsx](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/components/logo.tsx) memakai kotak biru (`#2563eb`) bersudut membulat dengan SVG papan klip dan tanda centang putih.
- Tab browser saat ini masih memakai [src/app/favicon.ico](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/app/favicon.ico) lama (`16×16` dan `32×32`, 4 ikon bawaan), belum memiliki `src/app/icon.svg` maupun `src/app/apple-icon.png`.
- Ikon pada [src/app/selamat-datang/opengraph-image.tsx](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/app/selamat-datang/opengraph-image.tsx#L39-L44) memakai papan klip tanpa tanda centang, dan [ekstensi/src/icons/](file:///Users/aulfik/Documents/_projects/jejak-kinerja/ekstensi/src/icons/) menyimpan `icon16.png`, `icon48.png`, serta `icon128.png` terpisah.

### Rencana Implementasi
1. **Satu Sumber SVG Kanonis (`32×32` viewBox):**
   - Ekstrak bentuk ikon dari `LogoJejakKinerja` menjadi SVG kanonis berlatar `#2563eb`, sudut membulat `rx="7"`, papan klip putih + tanda centang dengan ketebalan garis disesuaikan agar tetap terbaca pada ukuran `16×16` px.
2. **Metadata Ikon Next.js App Router (`src/app/`):**
   - Tambahkan `src/app/icon.svg` untuk browser modern (tajam di layar Retina/HiDPI dan konsisten pada tab mode terang maupun gelap).
   - Regenerasi `src/app/favicon.ico` (multi-ukuran `16×16`, `32×32`, `48×48`) dari SVG kanonis untuk kompatibilitas browser lama dan bookmark.
   - Tambahkan `src/app/apple-icon.png` (`180×180`) untuk Safari/iOS homescreen dan `src/app/manifest.ts` (opsional, ikon `192×192` & `512×512`).
3. **Sinkronisasi Aset Sekunder:**
   - Samakan SVG ikon di [opengraph-image.tsx](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/app/selamat-datang/opengraph-image.tsx) dan hasilkan ulang `ekstensi/src/icons/icon{16,48,128}.png` dari sumber kanonis yang sama via skrip generator (mis. `scripts/buat-ikon.cjs`).

---

## 2. Rencana MCP Server untuk AI Harness (Terhubung ke Pemrosesan, Skill, & Database)

### Tujuan
Menghubungkan Jejak Kinerja ke AI harness eksternal (Claude Code, Cursor, Antigravity, Codex, atau agen lokal seperti Hermes/OpenClaw) melalui standar **Model Context Protocol (MCP)** agar dosen bisa mencatat log, memeriksa RHK, dan menyusun realisasi langsung dari terminal/IDE sambil tetap mematuhi `SOUL.md`, `SKILL.md`, RLS Supabase, dan sistem kredit.

### Arsitektur & Keterhubungan dengan Kode yang Ada

```
AI Harness (Claude Code / Cursor / Antigravity)
   │  Authorization: Bearer jk_mcp_<token>
   ▼
Endpoint MCP (/api/mcp — Streamable HTTP)  atau  CLI Lokal (stdio → API/Supabase)
   ├── Autentikasi: hash token → tabel public.mcp_token (user_id, scope)
   ├── Skill & Aturan: src/lib/ai/skill.ts (prompts/SOUL.md + prompts/skills/*/SKILL.md)
   ├── Pemrosesan AI: src/lib/catat-server.ts & src/lib/ai/klien.ts (panggilTerstruktur)
   ├── Kredit & Audit: src/lib/kredit-server.ts (tahan_kredit + ai_usage_tagih)
   └── Database: Supabase ber-RLS (profiles, rencana_skp, rhk, logs, realisasi, ingatan)
```

### Komponen yang Direncanakan
1. **Autentikasi & Keamanan Token (`mcp_token`):**
   - Migrasi tabel `public.mcp_token(id, user_id, nama, token_hash, prefix, scope, berlaku_sampai, terakhir_dipakai_at, revoked_at, created_at)` ber-RLS (`auth.uid() = user_id`).
   - Token mentah (`jk_mcp_...`) hanya ditampilkan satu kali saat dibuat di halaman `/integrasi`; database hanya menyimpan hash SHA-256.
   - Mendukung cakupan izin (*scope*): `baca` (hanya baca RHK/log/statistik) dan `tulis` (catat draf, simpan log disetujui, tambah ingatan).
2. **Dua Mode Transport:**
   - **Mode 1 — Remote Streamable HTTP (`/api/mcp`):** memakai `@modelcontextprotocol/sdk` di Next.js App Router (`jejakkinerja.id/api/mcp`). Tidak perlu instalasi lokal di komputer dosen.
   - **Mode 2 — Local Stdio Wrapper (`scripts/mcp-server.cjs` / paket terpisah):** memanggil `/api/mcp` atau menjalankan logika lokal bagi pengembang/self-hosted yang butuh akses berkas lokal (mis. membaca draf laporan atau log git proyek riset lalu mencatat ke SKP).
3. **Permukaan MCP (Resources, Tools, & Prompts):**
   - **Resources (konteks siap baca):**
     - `jejak://soul` → isi [prompts/SOUL.md](file:///Users/aulfik/Documents/_projects/jejak-kinerja/prompts/SOUL.md)
     - `jejak://skill/{nama}` → prosedur [prompts/skills/*/SKILL.md](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/lib/ai/skill.ts) (`log-harian`, `realisasi-periode`, `impor-rencana-skp`, dll.)
     - `jejak://rencana/{tahun}` → daftar RHK aktif & target indikator
     - `jejak://ingatan` → daftar `ingatan` aktif pengguna
   - **Tools (aksi tervalidasi Zod):**
     - *Tanpa kredit (baca & manajemen data):* `ambil_rencana_skp`, `cari_log`, `cek_hari_kosong` (memakai [src/lib/kalender.ts](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/lib/kalender.ts)), `cek_saldo_kredit`, `daftar_ingatan`, `simpan_ingatan`, `ekspor_csv`.
     - *Memakai AI Jejak (memotong kredit via `tahan_kredit` + `ai_usage_tagih`):* `susun_draf_log` (memanggil `jalankanCatat` di [src/lib/catat-server.ts](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/lib/catat-server.ts)), `susun_realisasi_ai`, `usulkan_pemetaan_rhk`.
     - *Simpan terpisah (patuh `SOUL.md` "AI membuat draf, manusia menyetujui"):* `simpan_log_terverifikasi` dan `simpan_realisasi_terverifikasi` mewajibkan parameter eksplisit atau flag konfirmasi pengguna pada sisi klien MCP agar agen tidak diam-diam menulis ke database tanpa persetujuan dosen.
   - **Prompts (template cepat di harness):** `catat-kegiatan-harian`, `evaluasi-triwulan`, `ubah-commit-riset-ke-log`.
4. **Mode "Harness-Native" vs "Server-AI":**
   - Dalam mode **Server-AI**, `susun_draf_log` memakai AI server Jejak (memotong kredit).
   - Dalam mode **Harness-Native**, agen host (mis. Claude Code) membaca `jejak://soul`, `jejak://skill/log-harian`, `jejak://rencana/{tahun}`, dan `jejak://ingatan`, menyusun JSON draf dengan model milik pengguna di harness, lalu memanggil tool validasi/simpan MCP (gratis kredit, hanya penulisan tervalidasi Zod).

---

## 3. Dashboard Perhitungan Token & Transparansi Pemakaian River AI

### Dasar Teknis yang Diverifikasi
- Aplikasi sudah mencatat setiap panggilan model ke `public.ai_usage` (`fitur`, `model`, `input_tokens`, `output_tokens`, `cache_read_tokens`, `permintaan_id`, `tagih`, `created_at`) melalui `catatPemakaianAi` di [src/lib/ai/klien.ts](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/lib/ai/klien.ts#L109-L138), dan ringkasannya tampil di [src/app/(app)/admin/page.tsx](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/app/(app)/admin/page.tsx).
- Berdasarkan dokumentasi River AI (`docs.river.ai` / `api.river.ai/v1`), API kompatibel OpenAI mengembalikan pemakaian token per request (`prompt_tokens`, `completion_tokens`, `cached_tokens`), menyediakan katalog model pada `GET /v1/models`, dan menyertakan header pelacakan `x-river-request-id` yang berkorelasi dengan log di `console.river.ai`. Adapun saldo akun dan tagihan resmi berada di **River Console (`console.river.ai` → Overview & Billing)** (tidak ada endpoint publik saldo akun yang terdokumentasi di `docs.river.ai`).

### Rencana Implementasi (Dua Lapisan: Pelacakan Real-Time + Rekonsiliasi River Console)

1. **Perluasan Skema Database (Migrasi Baru):**
   - **Perluas `public.ai_usage`:**
     - `penyedia text` (`river` | `anthropic` | `openai` | `palsu`)
     - `konfig_penyedia_id uuid` (nullable, menunjuk key utama atau cadangan di `admin_penyedia_ai`)
     - `provider_request_id text` (menyimpan `x-river-request-id` / response `id` untuk audit ke River Console)
     - `status_panggilan text` (`sukses` | `gagal_skema` | `macet` | `gagal_api`)
     - `durasi_ms int`
     - `biaya_usd numeric(12, 8)` (dihitung saat pencatatan berdasarkan tarif model saat itu)
   - **Tabel `public.tarif_model`:**
     - Menyimpan tarif per 1 juta token (`harga_input_1m`, `harga_cache_1m`, `harga_output_1m`) per `(penyedia, model)` yang bisa diperbarui admin dari `console.river.ai → Billing → Pricing`.
   - **Tabel `public.ledger_penyedia`:**
     - Mencatat transaksi isi ulang saldo River (`topup` USD + kurs IDR), penyesuaian (`rekonsiliasi`), dan impor rekapan CSV dari River Console agar sisa saldo terhitung secara transparan.

2. **Penangkapan Header `x-river-request-id` di `src/lib/ai/klien.ts`:**
   - Pada `bacaRiver` dan panggilan klien OpenAI-kompatibel, gunakan `.withResponse()` pada SDK OpenAI agar header `x-river-request-id` tertangkap bersama stream/respons lalu disimpan ke `ai_usage.provider_request_id`.
   - Untuk panggilan yang gagal/macet/diulang, tetap catat `status_panggilan` dan perkiraan/angka token aktual agar admin melihat **biaya terbuang (overhead retry)** vs **biaya tertagih ke pengguna**.

3. **Halaman Dashboard Baru `/admin/token` (dan Kartu Ringkas di `/admin`):**
   - **Panel Kesehatan Saldo River AI:**
     - *Total Top-Up River ($)* − *Total Biaya Terhitung (`ai_usage.biaya_usd`)* = **Estimasi Sisa Saldo River ($ & Rp)**, rata-rata pemakaian harian (7 & 30 hari), proyeksi hari habis (*runway*), dan indikator ambang peringatan.
   - **Grafik & Tabel Rincian:**
     - Tren harian token (Input Baru, Cache Hit %, Output/Reasoning) dan biaya IDR.
     - Persentase **Cache Hit Efficiency** (mengukur efektivitas caching prompt `SOUL.md` + `SKILL.md`).
     - Perbandingan **Pendapatan Kredit vs Biaya Aktual Token AI** (margin kotor per fitur & per model, termasuk perbandingan biaya key Utama vs Cadangan).
   - **Log Audit Request & Rekonsiliasi River Console:**
     - Daftar panggilan terbaru (tanpa mengekspos isi teks pribadi pengguna): `waktu`, `fitur`, `model`, `penyedia/konfig`, `x-river-request-id`, `token`, `biaya_usd`, `kredit_tertagih`, `status`.
     - Fitur **Impor CSV Usage / Rekonsiliasi Saldo** dari `console.river.ai` untuk mencocokkan total pemakaian server vs tagihan resmi River AI dan mencatat penyesuaian selisih.
   - **Transparansi Sisi Pengguna (`/langganan`):**
     - Opsi menampilkan rincian token (`input / cache / output`) dan rumus konversi kredit pada riwayat mutasi pengguna di [src/app/(app)/langganan/page.tsx](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/app/(app)/langganan/page.tsx).

---

## 4. Riset Layanan Berbasis AI & MCP Umum (Non-Dosen) serta Kesenjangan Layanan

Pemetaan tidak lagi dibatasi pada aplikasi kinerja dosen, melainkan dibandingkan dengan standar produksi layanan *AI-native SaaS* dan Remote MCP modern (ekosistem Linear MCP, Supabase MCP, Stripe MCP, serta spesifikasi Streamable HTTP MCP 2025 sampai 2026).

### Fondasi yang Sudah Tersedia
1. **Persetujuan manusia (*human-in-the-loop*):** [prompts/SOUL.md](file:///Users/aulfik/Documents/_projects/jejak-kinerja/prompts/SOUL.md), tool `simpan_log_terverifikasi` di [src/lib/mcp-server.ts](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/lib/mcp-server.ts#L695-L774), dan tombol konfirmasi pada Bot Telegram mencegah AI menulis data diam-diam.
2. **Reservasi kredit pra-eksekusi dan pelacakan biaya:** mekanisme `tahan_kredit`, pencatatan token di [src/lib/ai/klien.ts](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/lib/ai/klien.ts#L154-L188), serta sinkronisasi River Console di `/admin/token`.
3. **Failover penyedia & BYOK terenkripsi:** konfigurasi penyedia utama/cadangan di admin dan enkripsi AES-256-GCM pada kunci pribadi pengguna.
4. **Uji regresi prompt:** skrip [scripts/pantau/skill-uji.cjs](file:///Users/aulfik/Documents/_projects/jejak-kinerja/scripts/pantau/skill-uji.cjs) (`npm run skill:uji`).

### Kesenjangan yang Ditemukan & Prioritas Penanganan

| Kelompok | Celah yang Ditemukan | Solusi Konkret |
|---|---|---|
| **5A. Keamanan & Audit MCP** | Belum ada *rate limiter* dan batas konkurensi pada `/api/mcp` maupun endpoint AI web; belum ada *audit log* pemanggilan tool MCP; belum ada *idempotency guard* pada tool tulis; serta belum ada validasi `Origin`, header CORS `OPTIONS` non-wildcard, dan batas ukuran payload JSON-RPC. | `src/lib/rate-limit.ts`, `src/lib/mcp-http.ts`, tabel `public.mcp_audit_log`, kolom `logs.idempotency_key`, proteksi di `/api/mcp`, `/api/catat`, `/api/realisasi`, `/api/impor`, `/api/log/petakan`, dan panel riwayat aktivitas MCP di `/integrasi`. |
| **5B. Observabilitas, Privasi & BYOK** | `ai_usage` belum memisahkan saluran (`web`/`telegram`/`mcp`); belum ada `/api/health`; failover penyedia atau saldo River kritis belum mengirim peringatan ke admin; redaksi privasi baru mencakup NIP 18 digit; BYOK pengguna belum mendukung tombol uji koneksi dan penyedia OpenAI-kompatibel (Base URL kustom). | Kolom `ai_usage.saluran` + breakdown di `/admin/token`, endpoint `/api/health`, `src/lib/alert-admin.ts` ber-cooldown ke Telegram admin, `redaksiSensitif()` (NIP, NIK, HP/WA, token/key) di `src/lib/privasi.ts`, serta `openai_kompatibel` + `/api/pengguna/kunci-ai/uji` di BYOK. |
| **5C. Ekosistem & UX AI (Lanjutan)** | Autentikasi MCP belum mendukung OAuth 2.1 + PKCE (`/.well-known/oauth-protected-resource`); endpoint `/catat` belum mengirim *streaming* progres maupun `AbortSignal`; tool MCP belum simetris (`ambil_realisasi`, `ubah_log_terverifikasi`) dan belum memakai `outputSchema`; belum ada `/llms.txt` dan modularisasi peran non-dosen pada `SOUL.md`. | Dijadwalkan setelah 5A dan 5B stabil di produksi. |

---

## 5. Perencanaan `/admin`: Pengelolaan Penyedia AI (Utama & Cadangan), Base URL, API Key, serta CS Telegram & WhatsApp Bisnis

### Kondisi Saat Ini & Celah Keamanan yang Harus Dihindari
- [src/app/(app)/admin/pengaturan/page.tsx](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/app/(app)/admin/pengaturan/page.tsx) saat ini hanya membaca `process.env.AI_PROVIDER` dan `bacaKontakAdmin()` (`NEXT_PUBLIC_TELEGRAM_ADMIN`, `NEXT_PUBLIC_WA_ADMIN`) secara **read-only**.
- [src/lib/ai/klien.ts](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/lib/ai/klien.ts#L54-L76) menyimpan singleton `klienAnthropic` dan `klienRiver` di memori proses berdasarkan env.
- **Peringatan Keamanan Penting:** Tabel `public.pengaturan_aplikasi` ([migrasi 0014](file:///Users/aulfik/Documents/_projects/jejak-kinerja/supabase/migrations/20261109000014_persona.sql)) memiliki policy `SELECT` untuk seluruh user `authenticated`. Oleh karena itu, **API key penyedia AI milik admin tidak boleh disimpan di `pengaturan_aplikasi`**.

### Rancangan Database & Keamanan

1. **Tabel Baru `public.admin_penyedia_ai` (Terkunci Penuh dari Klien):**
   - `alter table public.admin_penyedia_ai enable row level security;`
   - **Tanpa policy `SELECT`/`INSERT`/`UPDATE`/`DELETE` untuk `anon` maupun `authenticated`** (`revoke all from public, anon, authenticated`).
   - Kolom:
     - `id uuid primary key default gen_random_uuid()`
     - `urutan int not null` (0 = utama, ≥1 = cadangan berurutan)
     - `peran text not null check (peran in ('utama', 'cadangan'))`
     - `label text not null` (mis. `"River Utama"`, `"Anthropic Cadangan"`, `"OpenRouter Cadangan"`)
     - `penyedia text not null check (penyedia in ('river', 'anthropic', 'openai_kompatibel'))`
     - `base_url text` (wajib HTTPS di produksi; contoh `https://api.river.ai/v1`, `https://api.anthropic.com`, `https://openrouter.ai/api/v1`)
     - `api_key_ciphertext text not null` (dienkripsi AES-256-GCM memakai `enkripsiKunci` dari [src/lib/kunci-ai-kripto.ts](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/lib/kunci-ai-kripto.ts))
     - `api_key_hint text not null` (hanya menampilkan ujung kunci, mis. `rv_live_••••9a2f`)
     - `model_log text`, `model_berat text`, `reasoning_effort text` (`low` | `high` | `null`)
     - `aktif boolean not null default true`
     - `status_terakhir text`, `galat_terakhir text`, `terakhir_diuji_at timestamptz`
     - `updated_by text`, `updated_at timestamptz not null default now()`
   - Pembacaan kunci plaintext **hanya** dilakukan di server melalui `serviceSupabase()` (`SUPABASE_SERVICE_ROLE_KEY`) oleh `src/lib/ai/klien.ts`, sedangkan UI `/admin/pengaturan` hanya menerima `api_key_hint` dan metadata non-rahasia melalui `/api/admin/penyedia-ai` (dilindungi `wajibAdminApi()`).

2. **Tabel Baru `public.kontak_dukungan` (Publik Read-Only, Admin-Only Write):**
   - Menyimpan `{ id: 'utama', telegram_admin text, wa_admin text, updated_by text, updated_at timestamptz }`.
   - Policy `SELECT` terbuka untuk `anon, authenticated` (aman karena memang nomor/handle CS publik yang tampil di `/selamat-datang` dan `/kontak`).
   - Mutasi hanya via RPC `panel_admin_simpan_kontak_cs` yang memanggil `public.wajib_admin()`.

3. **Pengaturan Mode Penyedia di `pengaturan_aplikasi` (Non-Rahasia):**
   - Kunci `'ai_konfig_global'`: `{ penyediaAktif: 'river' | 'anthropic' | 'openai_kompatibel' | 'palsu', failoverAktif: boolean }`.
   - Aturan produksi tetap berlaku: mode `'palsu'` ditolak di server produksi (`VERCEL` / `NODE_ENV === 'production'`).

### Rancangan Eksekusi AI, Cache, & Failover di `src/lib/ai/klien.ts`
1. **Pengganti Singleton Statis:**
   - Hapus singleton permanen `klienAnthropic` / `klienRiver`. Gunakan cache klien berindeks `(penyedia, baseUrl, hashKey)` dengan TTL singkat (mis. 30 detik) dan fungsi `resetCachePenyediaAdmin()` yang dipanggil otomatis saat admin mengubah konfigurasi.
2. **Urutan Resolusi Penyedia:**
   - Jika pengguna memakai **BYOK pribadi** (`ambilKunciAiAktif`), tetap gunakan kunci pribadi pengguna.
   - Jika memakai AI sistem: ambil daftar konfigurasi aktif dari `admin_penyedia_ai` (diurutkan `peran = 'utama'` dulu, lalu `urutan asc` untuk `cadangan`).
   - **Fallback ke Env:** bila `admin_penyedia_ai` kosong, sistem otomatis membaca `process.env.AI_PROVIDER`, `RIVER_API_KEY`, `RIVER_BASE_URL`, `ANTHROPIC_API_KEY` seperti sekarang (menjaga kompatibilitas deploy awal & lokal).
3. **Failover Otomatis ke Cadangan (Bila `failoverAktif = true`):**
   - Jika panggilan ke penyedia/key aktif gagal karena error jaringan, timeout, `401/403`, `429` (rate limit), atau `5xx` **sebelum** respons valid diterima, sistem mencoba entri `cadangan` berikutnya (maksimal 2 cadangan agar masih dalam `maxDuration`).
   - Catat `konfig_penyedia_id` yang berhasil ke `ai_usage` dan simpan kegagalan ke `status_terakhir`/`galat_terakhir` agar terlihat di dashboard `/admin`.
   - **Jaminan Penagihan Kredit:** percobaan yang gagal ke penyedia utama **tidak** menagih kredit pengguna; kredit hanya ditagih sekali untuk panggilan yang berhasil dan lolos validasi skema.
4. **Dukungan Base URL Kustom & Proteksi SSRF:**
   - Validasi `base_url` dengan whitelist protokol (`https:` di produksi, `http:` hanya di lokal untuk `localhost`/`127.0.0.1`), serta tolak IP privat/metadata (`169.254.169.254`, `10.0.0.0/8`, `192.168.0.0/16`, `127.0.0.1` di produksi) agar fitur edit Base URL aman dari SSRF.

### Rancangan Pembaruan `kontak.ts` & SSR Halaman Publik
- Ubah `bacaKontakAdmin()` di [src/lib/kontak.ts](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/lib/kontak.ts) dengan helper async `ambilKontakAdmin()` ber-`unstable_cache` (tag `'kontak-cs'`) yang membaca `public.kontak_dukungan` terlebih dahulu lalu fallback ke `NEXT_PUBLIC_TELEGRAM_ADMIN` & `NEXT_PUBLIC_WA_ADMIN`.
- Pastikan rute publik yang menampilkan kontak ([/selamat-datang](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/app/selamat-datang/page.tsx) dan [/kontak](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/app/kontak/page.tsx)) tidak terkunci sebagai statis permanen saat build: jalankan `revalidateTag('kontak-cs')` dan `revalidatePath` saat admin menyimpan perubahan, atau gunakan `dynamic = "force-dynamic"` / ISR ringan.

### Antarmuka Web Baru di `/admin/pengaturan` & API Admin
1. **Kartu "Penyedia AI, API Key & Base URL (Utama & Cadangan)":**
   - Pemilih **Penyedia AI Aktif** + toggle **Failover Otomatis ke Cadangan**.
   - Daftar entri penyedia (`Utama` + `Cadangan 1, 2, ...`) dengan aksi: **Tambah Cadangan**, **Ubah**, **Naik/Turunkan Prioritas**, **Jadikan Utama**, **Aktif/Nonaktifkan**, **Hapus**, dan **Uji Koneksi**.
   - Form tambah/ubah menampilkan `Label`, `Jenis Penyedia` (`river` / `anthropic` / `openai_kompatibel`), `Base URL`, `API Key` (input password, boleh dikosongkan saat edit bila hanya mengubah URL/model), `Model Log`, `Model Berat`, serta `Reasoning Effort`.
   - API routes baru (semua wajib `wajibAdminApi()`):
     - `GET / POST / PATCH / DELETE /api/admin/penyedia-ai`
     - `POST /api/admin/penyedia-ai/uji` (menguji koneksi & mengambil daftar model tersedia tanpa menagih kredit pengguna)
2. **Kartu "Kontak CS (Telegram & WhatsApp Bisnis CS)":**
   - Mengganti bagian read-only "Status Konfigurasi" di [admin/pengaturan/page.tsx](file:///Users/aulfik/Documents/_projects/jejak-kinerja/src/app/(app)/admin/pengaturan/page.tsx#L38-L66) menjadi form interaktif:
     - Input `Username CS Telegram` (dibersihkan via `bersihkanHandleTelegram`) + pratinjau link `https://t.me/...`.
     - Input `Nomor WhatsApp Bisnis CS` (dibersihkan via `bersihkanNomorWa`) + pratinjau link `https://wa.me/...`.
     - Tombol **Simpan Kontak CS** & **Kosongkan / Ikuti Env**.
   - API route baru: `PATCH /api/admin/kontak-cs`.

---

## 6. Urutan Eksekusi yang Disarankan

1. **Tahap 1 — Quick Win Branding:** Perbaiki ikon website (`src/app/icon.svg`, `favicon.ico`, `apple-icon.png`, `opengraph-image.tsx`, `ekstensi/src/icons/`).
2. **Tahap 2 — Kontrol Operasional `/admin`:** Implementasi konfigurasi Penyedia AI + API Key & Base URL (Utama + Cadangan + Uji Koneksi + Failover) serta edit CS Telegram & WhatsApp Bisnis CS di `/admin/pengaturan`.
3. **Tahap 3 — Dashboard Token River AI:** Perluas `ai_usage` (`x-river-request-id`, `biaya_usd`), tambah `tarif_model` & `ledger_penyedia`, dan bangun `/admin/token`.
4. **Tahap 4 — Server MCP (`/api/mcp`):** Bangun autentikasi `mcp_token`, resources (`SOUL.md` + `SKILL.md`), dan tools ber-RLS untuk AI harness.
5. **Tahap 5: Pengerasan Layanan AI & MCP (Selesai)**
   - **5A (Keamanan & Audit MCP):** *rate limiter* + batas konkurensi per user/token, validasi `Origin` + CORS `OPTIONS` + batas payload `/api/mcp`, tabel & UI `mcp_audit_log`, dan *idempotency key* pada `simpan_log_terverifikasi`.
   - **5B (Observabilitas, Privasi & BYOK):** kolom `ai_usage.saluran` + breakdown di `/admin/token`, endpoint `/api/health`, peringatan Telegram admin ber-cooldown, `redaksiSensitif()` (NIP, NIK, nomor HP, token/API key), serta tombol Uji Koneksi dan dukungan penyedia `openai_kompatibel` (Base URL kustom) pada BYOK.
   - **5C (Ekosistem & UX AI):** OAuth 2.1 + PKCE untuk konektor MCP, `/llms.txt`, perluasan tool MCP simetris dengan `outputSchema`, *streaming* progres `/catat` dengan pembatalan `AbortSignal`, serta pemisahan profil peran non-dosen di `SOUL.md`.
6. **Tahap 6 Jalur A: Kecepatan Input & Retensi Pengguna (Selesai)**
   - **A1 (Voice-to-Log):** tombol dikte suara (`SpeechRecognition` `id-ID` + fallback rekam audio `MediaRecorder` ke `/api/catat/transkrip`) pada `/catat`, modul transkripsi OpenAI-kompatibel `transkripAudioServer`, dan dukungan *voice note*/audio di webhook Bot Telegram.
   - **A2 (Impor Kalender `.ics` → Saran Draf Log):** parser RFC 5545 lokal di browser (`src/lib/ical-impor.ts`), checklist agenda di `/integrasi`, dan penerusan saran cerita ke `/catat?isian=...`.
   - **A3 (Quick Capture Ekstensi Chrome):** endpoint `/api/ekstensi/catat` (`saluran: "ekstensi"`) & `/api/ekstensi/catat/setujui`, serta blok **Catat Cepat (AI)** di popup ekstensi Chrome dengan persetujuan pengguna per entri.
7. **Tahap 6 Jalur B: Otomasi & Ekosistem Agen AI (Selesai)**
   - **B1 (Outbound Webhook bertanda tangan HMAC-SHA256):** tabel `webhook_endpoint` (`secret_ciphertext` AES-256-GCM terkunci dari klien) & `webhook_delivery`, proteksi SSRF/DNS rebinding + `redirect: "error"`, circuit breaker 10 kegagalan, pemicu otomatis untuk `log.tersimpan`, `log.diperbarui`, dan `realisasi.tersimpan` dari Web/Telegram/Ekstensi/MCP, serta panel manajemen & log di `/integrasi`.
   - **B2 (Cron Pemeliharaan & Rekonsiliasi Saldo River Harian):** endpoint `/api/cron/pemeliharaan` ber-`CRON_SECRET`, pembersihan `mcp_oauth_code` kedaluwarsa, `telegram_kode_tautan` lama, dan retensi log, rekonsiliasi saldo River Console harian + sinkronisasi tarif otomatis, skrip `scripts/cron-pemeliharaan.cjs`, serta panel admin di `/admin/token`.
8. **Tahap 6 Jalur C: Perluasan UX AI & Kualitas Data (Selesai)**
   - **C1 (Streaming Progres SSE & `AbortSignal`):** helper bersama `src/lib/sse-server.ts` & `src/lib/sse-klien.ts`, streaming tahap langsung dari server dan pembatalan proses AI pada `/api/realisasi` (`/realisasi`), `/api/impor` (`/rencana/impor`), dan `/api/log/impor/pdf` (`/log/impor`), serta tombol **Batalkan** pada komponen `<Progres />` dan header `/realisasi`.
   - **C2 (Deteksi Log Duplikat & Tanpa Bukti Dukung):** modul murni `src/lib/audit-log.ts` (`auditKualitasLog` + `statusEvaluasiTriwulan`), saringan **Duplikat** & **Tanpa Bukti** beserta penanda kartu di `/log`, serta peringatan kualitas data menjelang evaluasi triwulan di `/realisasi` sebelum memanggil AI.
9. **Tahap 6 Jalur D: Perluasan Pasar ke ASN Non-Dosen (Selesai)**
   - **Halaman Publik & Metadata Inklusif:** penyelarasan `/selamat-datang` (beserta komponen interaktif `ContohPeranPublik` untuk ASN Fungsional/Pelaksana dan Dosen ASN), `/fitur/[slug]`, `/tentang`, `/privasi`, `/syarat`, `/masuk`, `opengraph-image`, `manifest.ts`, footer publik, dan kuitansi PDF agar relevan bagi ASN umum maupun dosen.
   - **Bantuan, Istilah & UX Adaptif:** perluasan artikel bantuan (`01-memulai.md`, `05-realisasi.md`), glosarium `src/lib/istilah.ts`, onboarding `src/lib/onboarding.ts`, serta pemilihan contoh cerita adaptif per rumpun peran (`src/lib/contoh-catat.ts`) di `/catat` beserta label netral pada sidebar dan beranda.
