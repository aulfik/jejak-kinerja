# Blog Jejak Kinerja (`blog.jejakkinerja.id`)

Situs blog statis untuk artikel pendukung [Jejak Kinerja](https://jejakkinerja.id) dan konten **Si Mer** (`@simer_id`) dari Instagram, Telegram, dan YouTube. Dibangun dengan **Astro 7** (output statis), konten berbentuk berkas Markdown di `konten/artikel/`, lalu di-deploy sebagai berkas statis lewat Caddy di subdomain `blog.jejakkinerja.id`.

## Struktur folder

```
blog/
├── astro.config.mjs        # site: https://blog.jejakkinerja.id, trailingSlash: always, sitemap
├── package.json            # skrip dev/periksa/test/build
├── tsconfig.json
├── .env.example             # PUBLIC_POSTHOG_KEY, PUBLIC_POSTHOG_HOST, PUBLIC_GOOGLE_SITE_VERIFICATION
├── konten/artikel/         # sumber artikel Markdown (frontmatter + isi)
├── scripts/
│   ├── periksa-konten.mjs  # validator konten (dipakai sebelum build & tes)
│   └── dari-simer.mjs      # konversi korsel SiMerKorsel/out/<slug>/ → Markdown draf
├── src/
│   ├── content.config.ts   # skema Zod content collection "artikel"
│   ├── konstanta.ts        # KATEGORI, LABEL_KATEGORI, WARNA_KATEGORI, KANAL
│   ├── lib/
│   │   ├── format.ts        # formatTanggal, waktuBaca
│   │   ├── seo.ts           # serialisasiJsonLd
│   │   └── opsi-analitik.ts # buatOpsiPostHog (dites node:test)
│   ├── scripts/analitik.ts # memuat posthog-js hanya bila PUBLIC_POSTHOG_KEY terisi
│   ├── layouts/BaseLayout.astro
│   ├── components/          # Kepala, Kaki, KartuArtikel, LencanaKategori, LogoJejakKinerja
│   ├── pages/               # index, artikel/[...slug], kategori/[kategori], tag/[tag], tentang, 404
│   │                          # rss.xml.ts, robots.txt.ts, llms.txt.ts
│   └── styles/global.css
├── tests/                   # node:test: analitik, konten, build, dari-simer (+ fixtures)
├── public/                  # favicon.svg, og-bawaan.png
└── deploy/Caddyfile.example
```

## Tampilan editorial

- `src/components/LogoJejakKinerja.astro` — ikon logo resmi (kotak `#2563eb` dengan ikon clipboard dan centang putih) yang mengikuti `src/components/logo.tsx` di aplikasi utama; `public/favicon.svg` adalah salinan `src/app/icon.svg`.
- `src/components/Kepala.astro` — masthead global (`<header class="masthead">`) dengan `LogoJejakKinerja` serta nav berlabel `Navigasi publikasi`: Latest, Produk, Si Mer, Dosen, Pengumuman, Tentang, dan CTA ke aplikasi utama (UTM `blog/nav`).
- `src/components/KartuArtikel.astro` — baris cerita untuk feed; prop `unggulan` dipakai cerita utama beranda. Metadata menampilkan kategori, penulis, tanggal, dan estimasi waktu baca. Thumbnail hanya dirender bila frontmatter punya `gambar`; bila tidak ada, teks memakai lebar penuh (cerita unggulan menampilkan ikon `LogoJejakKinerja`).
- `src/pages/index.astro` — susunan publikasi: intro + navigasi topik, cerita "Pilihan" (artikel `unggulan: true` terbaru; fallback artikel terbaru), lalu feed "Latest" tanpa menduplikasi cerita unggulan.
- `src/pages/artikel/[...slug].astro` — kolom baca 700 px, byline + tanggal + waktu baca, hero opsional, prosa, sumber, CTA demo, dan artikel terkait.
- `src/pages/{kategori,tag,tentang,404}.astro` — memakai pola daftar editorial yang sama; empty state tidak kosong.
- `src/styles/global.css` — token warna/typography/radius, breakpoint `760px` dan `480px`, serta mode gelap `prefers-color-scheme: dark`. Warna kategori selalu berasal dari `WARNA_KATEGORI` (`src/konstanta.ts`).
- Kontrak SEO dan routing tidak berubah: canonical, OpenGraph/Twitter, JSON-LD (`WebSite`, `Organization`, `BlogPosting`, `BreadcrumbList`), RSS, sitemap, `robots.txt`, `llms.txt`, dan pengecualian `draf: true` tetap sama. `tests/build.test.mjs` mengunci masthead, ikon logo dan favicon resmi, nonduplikasi cerita unggulan, dan metadata editorial.

## Format frontmatter artikel

Setiap berkas `konten/artikel/<slug>.md` wajib memiliki frontmatter YAML:

```yaml
---
judul: "Judul artikel 5-90 karakter"
ringkasan: "Ringkasan 20-160 karakter untuk meta description, kartu, dan RSS."
tanggal: "2026-12-30"            # YYYY-MM-DD
diperbarui: "2026-12-31"         # opsional, YYYY-MM-DD
kategori: "jejak-kinerja"       # salah satu: jejak-kinerja | simer | dosen | pengumuman
tag: ["SKP", "e-Kinerja"]        # array string, tanpa duplikat
penulis: "Tim Jejak Kinerja"     # jejak-kinerja → "Tim Jejak Kinerja"
sumber:                           # opsional; WAJIB untuk kategori simer/pengumuman yang terbit
  kanal: "instagram"             # langsung | jejak-kinerja | instagram | telegram | youtube
  url: "https://www.instagram.com/simer_id/p/Dhfc9jGE-si/"
  akun: "@simer_id"
  label: "Instagram @simer_id"
gambar: "/og-bawaan.png"          # opsional
unggulan: false                   # opsional, tampil di bagian "Pilihan"
draf: false                        # true → tidak terbit di halaman, RSS, llms.txt, sitemap
---
```

Aturan yang divalidasi `scripts/periksa-konten.mjs`:

- `judul` 5–90 karakter, `ringkasan` 20–160 karakter, `tanggal`/`diperbarui` berformat `YYYY-MM-DD`.
- `kategori` harus salah satu dari `jejak-kinerja`, `simer`, `dosen`, `pengumuman`.
- `penulis`: kategori `jejak-kinerja` wajib `"Tim Jejak Kinerja"`; kategori `simer` wajib `"Si Mer"`; `dosen`/`pengumuman` boleh `"Si Mer"` atau `"Tim Jejak Kinerja"`.
- `sumber`: bila ada, `kanal` harus dikenal dan `url` wajib `https://`; kategori `simer`/`pengumuman` yang `draf: false` wajib memiliki `sumber.url`.
- Tidak boleh ada judul atau ringkasan kembar antar artikel.
- Tautan internal `/artikel/<slug>` harus menunjuk artikel yang terbit (bukan draf).
- Tidak boleh mengandung pola token/rahasia (`phc_...`, `sk-...`, `eyJ...`) di dalam berkas artikel.

## Aturan penulis & inklusi topik Si Mer

- **Kategori `jejak-kinerja`** → penulis **Tim Jejak Kinerja** (artikel produk & panduan SKP/e-Kinerja).
- **Kategori `simer`** → penulis **Si Mer** (konten dari Instagram/Telegram/YouTube).
- **Semua konten Si Mer masuk blog**, termasuk topik non-SKP seperti jurnal Sinta, SISTER, JAD, NUPTK, buku ilmiah, integritas akademik, dan beasiswa. Topik dipilah lewat `kategori` (`simer`, `dosen`, `pengumuman`) dan `tag`; tidak ada konten yang dibuang hanya karena tidak berkaitan dengan SKP.
- Semua artikel memakai satu tema Jejak Kinerja; perbedaan kategori ditandai lewat lencana warna (`WARNA_KATEGORI` di `src/konstanta.ts`).

## Variabel lingkungan (`blog/.env.example`)

| Variabel | Wajib? | Keterangan |
| --- | --- | --- |
| `PUBLIC_POSTHOG_KEY` | Opsional | Project API Key PostHog (`phc_...`). Kosong → analytics no-op, `posthog-js` tidak diinisialisasi (modul analitik kosong). |
| `PUBLIC_POSTHOG_HOST` | Opsional | Bawaan `https://us.i.posthog.com`. Bila memakai region EU: `https://eu.i.posthog.com` (sesuaikan CSP Caddy). |
| `PUBLIC_GOOGLE_SITE_VERIFICATION` | Opsional | Token meta verifikasi Google Search Console. |

Salin `.env.example` menjadi `.env` di server dan beri hak akses ketat (`chmod 600 .env`). Jangan pernah meng-commit `.env`.

## Perintah

Semua perintah dijalankan dari folder `blog/` (Node.js ≥ 22):

```bash
cd blog
npm ci                 # pasang dependensi sesuai package-lock.json
npm run dev           # server pengembangan Astro (http://localhost:4321)
npm run periksa       # validasi seluruh artikel (exit 1 bila ada galat)
npm test                # node --test tests/*.test.mjs (periksa konten, opsi PostHog, build, dari-simer)
npm run build         # periksa → astro build → dist/ (+ sitemap)
npm run preview       # pratinjau hasil build
```

Catatan: `tests/build.test.mjs` memeriksa isi `dist/`, jadi jalankan `npm run build` sebelum `npm test` (atau pakai `npm run build && npm test`).

Uji no-op PostHog tanpa kunci:

```bash
PUBLIC_POSTHOG_KEY="" npm run build; echo "BUILD_EXIT=$?"
```

## Menambah artikel baru

1. Buat berkas `blog/konten/artikel/<slug>.md` dengan frontmatter sesuai format di atas.
2. Isi mengikuti gaya bahasa hasil: gunakan angka & satuan yang nyata, sebutkan bukti dukung, hindari klaim yang tidak dapat diverifikasi.
3. Untuk artikel Jejak Kinerja, sertakan minimal satu tautan ke `https://jejakkinerja.id/bantuan/...` atau `https://jejakkinerja.id/fitur/...` dan satu CTA `https://jejakkinerja.id/demo?utm_source=blog&utm_medium=artikel&utm_campaign=<slug>`.
4. Jalankan `npm run periksa`, lalu `npm run build && npm test`.
5. Commit berkas artikel; `dist/` tidak di-commit (sudah masuk `.gitignore`).

## Konversi konten Si Mer dari korsel Instagram

Skrip `scripts/dari-simer.mjs` membaca folder `~/Documents/_projects/SiMerKorsel/out/<slug>/` (berisi `copy.json` dan opsional `upload-result.json`) dan menghasilkan artikel Markdown berstatus `draf: true`.

```bash
cd blog
# pratinjau ke stdout
node scripts/dari-simer.mjs <slug-folder>
# tulis ke konten/artikel/<slug-folder>.md (tidak menimpa tanpa --timpa)
node scripts/dari-simer.mjs <slug-folder> --tulis
# timpa berkas yang sudah ada
node scripts/dari-simer.mjs <slug-folder> --tulis --timpa
```

Lokasi sumber dapat diubah lewat env `SIMER_DIR`. Setelah konversi:
1. Buka berkas hasil, periksa bagian yang terpotong (ringkasan, tabel, catatan), tambahlah link resmi instansi.
2. Ubah `draf: true` menjadi `false` setelah disunting.
3. Jalankan `npm run periksa && npm run build && npm test`.

## Alur deploy (`blog.jejakkinerja.id`)

1. **DNS (Cloudflare):** tambahkan record `A` nama `blog`, IPv4 `43.128.101.74`, Proxy **DNS only** (awan abu-abu), TTL Auto. Verifikasi:
   ```bash
   dig +short A blog.jejakkinerja.id   # harus 43.128.101.74 (sama dengan sop./skp.jejakkinerja.id)
   ```
2. **Build di VPS:**
   ```bash
   ssh lighthouse
   cd /opt/jejak-kinerja && git pull --ff-only origin main
   cd blog && cp -n .env.example .env && chmod 600 .env    # isi PUBLIC_POSTHOG_KEY dkk.
   npm ci && npm run build && npm test
   ```
3. **Caddy:** tambahkan blok `blog.jejakkinerja.id` (lihat `deploy/Caddyfile.example`) ke `/etc/caddy/Caddyfile`, lalu:
   ```bash
   sudo caddy validate --config /etc/caddy/Caddyfile
   sudo systemctl reload caddy
   ```
4. **Verifikasi:**
   ```bash
   curl -sI https://blog.jejakkinerja.id/ | head -15
   curl -sI https://blog.jejakkinerja.id/ | grep -i content-security-policy
   curl -s https://blog.jejakkinerja.id/robots.txt
   curl -s https://blog.jejakkinerja.id/artikel/<slug>/ | grep -o '"@type":"BlogPosting"'
   curl -s https://blog.jejakkinerja.id/ | grep -c 'posthog'
   ```
5. **Google Search Console:** daftarkan `https://blog.jejakkinerja.id/`, verifikasi lewat `PUBLIC_GOOGLE_SITE_VERIFICATION`, lalu kirim `https://blog.jejakkinerja.id/sitemap-index.xml`.

## Verifikasi PostHog & CSP

- Saat `PUBLIC_POSTHOG_KEY` terisi, Astro membundel `posthog-js` ke `/_astro/*.js` dan `src/scripts/analitik.ts` memanggil `posthog.init()` dengan opsi yang sama seperti aplikasi utama (`capture_pageview: true`, `person_profiles: "identified_only"`, `autocapture: false`, `disable_session_recording: true`).
- Uji di browser: buka `https://blog.jejakkinerja.id/`, buka DevTools → Network, pastikan permintaan ke `us.i.posthog.com` tidak diblokir CSP; Console harus bersih dari galat CSP.
- CSP Caddy wajib memuat: `connect-src 'self' https://us.i.posthog.com https://us-assets.i.posthog.com`, dengan `script-src 'self'` (tidak ada inline script).
- Tanpa kunci, build tetap berhasil dan tidak ada permintaan jaringan ke PostHog.
