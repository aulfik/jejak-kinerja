# Jejak Kinerja

Asisten AI untuk dosen ASN: ceritakan kegiatan lewat chat, dapatkan log harian dan narasi realisasi SKP
yang terikat ke RHK dan siap disalin ke e-SKP. Mengikuti PermenPANRB 6/2022 dan panduan e-SKP.

Jejak Kinerja tidak berafiliasi dengan BKN, KemenPANRB, atau Kemdiktisaintek.

## Status Rilis

- **Fase Saat Ini:** Produksi Aktif di Cloud & VPS (`jejakkinerja.id`, Supabase Cloud 32 migrasi, Google OAuth/Drive, & Bot Telegram aktif). Tersisa unggah/publikasi ekstensi Chrome ke Chrome Web Store, penyambungan penuh checkout/pelunasan Payment Gateway otomatis (saat ini pembelian kredit via CS Telegram/WhatsApp), serta pengiriman pengingat keluar via email/Telegram.
- **Hasil Pengujian Lokal (Pra-Rilis):**
  - **Uji Unit (`npm test`):** 43 berkas uji (228 tes) lolos 100%.
  - **Uji Alur (`npm run uji:alur`):** 48 pemeriksaan lolos 100% (multi-tenant, isolasi RLS, batas kredit, cascade delete PDP).
  - **Uji Keamanan (`npm run uji:keamanan`):** 73 pemeriksaan keamanan lolos (zero high/critical vulnerabilities, mitigasi formula injection, anti-TOCTOU atomik, hardening CSP/XFO, proteksi role anon, panel admin, notifikasi, BYOK, & tabel T3).
  - **Build Produksi (`npm run build`):** Berhasil dikompilasi (75 entri rute statis & dinamis / 84 halaman statis), zero secret leaks di bundel klien.
  - **Validasi AI Asli (`npm run uji:ai`):** Sukses memproses seluruh 19 RHK triwulanan menggunakan penyedia River AI (DeepSeek V4.1 Flash).

---

## Alur Aplikasi

Masuk → masukkan Rencana SKP (PDF atau teks) → periksa RHK → ceritakan kegiatan → setujui draf log →
susun realisasi per periode → salin per kolom ke e-SKP.

---

## Menjalankan di Komputer Lokal

Panduan lengkap instalasi dari nol untuk komputer baru tersedia di [docs/LOKAL.md](docs/LOKAL.md).

Ringkasan cepat:
Butuh Node.js 22 dan Docker (mis. OrbStack atau Docker Desktop) yang sedang berjalan.

```bash
npm install
npm run db:start            # Supabase lokal; catat API URL dan Publishable key
cp .env.example .env.local  # Isi konfigurasi kunci lingkungan
npm run dev                 # Buka http://localhost:3000
```

Masuk dengan kode email: kode 6-digit OTP terkirim ke kotak surat lokal Mailpit di http://127.0.0.1:54324.

---

## Daftar Perintah Pengujian & Operasional

| Perintah | Fungsi & Keterangan |
|---|---|
| `npm run dev` | Menjalankan dev server Next.js lokal (port 3000) |
| `npm run build` | Membuat build produksi teroptimasi |
| `npm start` | Menjalankan server produksi lokal |
| `npm test` | Menjalankan pengujian unit berbasis Vitest (228 tes) |
| `npm run lint` | Pemeriksaan linting ESLint (0 errors, 0 warnings) |
| `npm run uji:alur` | Pengujian alur fungsional multi-tenant dan logika bisnis (tanpa kredit AI) |
| `npm run uji:keamanan` | Audit keamanan otomatis: RLS, IDOR, security definer, CSV injection, dan headers |
| `npm run uji:ai` | Validasi fitur AI end-to-end dengan dokumen SKP riil (menggunakan kredit AI) |
| `npm run pantau` | Pemantau keluaran AI untuk uji manual di http://127.0.0.1:3100 (butuh `AI_JEJAK=1`) |
| `npm run pantau:laporan` | Laporan kasus bermasalah dari uji manual untuk perbaikan prompt |
| `npm run pantau:ulang` | Uji ulang rekaman dengan prompt terkini (menggunakan kredit AI) |
| `npm run skill:uji -- <skill>` | Uji satu skill terhadap rekaman yang sudah dinilai, dinilai juri AI (menggunakan kredit AI) |
| `npm run skill:usul -- <skill>` | Usulan perbaikan SKILL.md dari kasus kurang/salah; tidak mengubah `prompts/` (menggunakan kredit AI) |
| `npm run biaya` | Analisis estimasi biaya token dan pemakaian AI per dosen |
| `npm run admin:tambah -- <email>` | Mendaftarkan atau mengelola akun pengelola pada tabel `public.admin_users` |
| `npm run db:start` | Menyalakan stack Supabase lokal |
| `npm run db:stop` | Menghentikan stack Supabase lokal |
| `npm run db:reset` | Reset database lokal dari nol menerapkan seluruh migrasi |

---

## Penyedia AI

| `AI_PROVIDER` | Variabel Kunci | Model Bawaan |
|---|---|---|
| `river` (aktif) | `RIVER_API_KEY` | DeepSeek V4.1 Flash (`deepseek-ai/DeepSeek-V4.1-Flash`) |
| `anthropic` | `ANTHROPIC_API_KEY` | Haiku 5.5 (draf log) dan Sonnet 5.5 (impor & realisasi) |
| `palsu` | *(tanpa kunci)* | Penyedia AI tiruan lokal untuk pengujian E2E bebas biaya |

---

## Dokumentasi Terkait

- Panduan Komputer Lokal Baru: [docs/LOKAL.md](docs/LOKAL.md)
- Panduan Operasional Admin & SQL: [docs/ADMIN.md](docs/ADMIN.md)
- Panduan Penerapan Cloud & VPS: [docs/DEPLOY.md](docs/DEPLOY.md)
- Glosarium & Pusat Bantuan di Aplikasi: `/bantuan` dan `/bantuan/istilah`

---

## Lisensi

AGPL-3.0 — proyek open-source independen yang dapat dipasang sendiri (*self-hosted*) menggunakan kunci API AI Anda sendiri (River AI atau Anthropic). Paket kredit hanya berlaku untuk layanan cloud terkelola beserta biaya pemrosesan AI dan ekstensi portal.
