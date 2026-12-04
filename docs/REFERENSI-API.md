# Referensi API, Rute Halaman, Server MCP, & Outbound Webhook

Dokumen ini merinci seluruh rute App Router, endpoint REST/SSE, permukaan Model Context Protocol (MCP) + OAuth 2.1, serta kontrak payload **Outbound Webhook** di **Jejak Kinerja**.

---

## 1. Peta Halaman Web App Router

### 1.1 Halaman Publik (Tanpa Login)
| Rute | Keterangan |
|---|---|
| `/selamat-datang` (juga ditampilkan `/` bagi tamu) | Halaman depan publik dengan perbandingan interaktif ASN Fungsional/Pelaksana vs Dosen, alur 4 langkah, harga kredit, dan FAQ |
| `/masuk` | Halaman masuk via Google OAuth maupun OTP 6-digit email |
| `/fitur`, `/fitur/[slug]` | Pratinjau produk per fitur (`catat`, `realisasi`, `ekstensi`) |
| `/bantuan`, `/bantuan/[slug]`, `/bantuan/istilah` | Pusat bantuan (10 artikel Markdown) dan glosarium istilah SKP |
| `/tentang`, `/kontak`, `/privasi`, `/syarat` | Informasi proyek AGPL-3.0, kanal CS/bug, Kebijakan Privasi (UU PDP), dan Syarat Layanan |
| `/mcp/oauth/authorize` | Layar persetujuan pengguna untuk alur OAuth 2.1 + PKCE konektor MCP |
| `/llms.txt` | Dokumen Markdown terstruktur untuk penemuan layanan oleh AI harness & LLM |

### 1.2 Halaman Aplikasi Pengguna (Wajib Login)
| Rute | Keterangan |
|---|---|
| `/` | Beranda dashboard (ringkasan profil, checklist onboarding, transisi tahun SKP, pengingat) |
| `/catat` | Chat penyusun draf log harian (streaming SSE + **Batalkan**, dikte/rekam suara, lampiran PDF/gambar, `?tanggal=` & `?isian=`) |
| `/log` | Daftar & kalender Log Harian (audit kualitas Duplikat & Tanpa Bukti, Salin Berurutan, Ekspor CSV, Chat Revisi) |
| `/log/impor` | Impor massal log dari CSV (gratis) dan PDF e-Kinerja (SSE progres + **Batalkan**, pratinjau anti-duplikat) |
| `/log/petakan` | Pemetaan massal log berstatus `menunggu_rhk` ke RHK aktif (manual atau usulan AI) |
| `/realisasi` | Penyusunan narasi realisasi per RHK (TW1–TW4 & Tahunan), audit kualitas data pra-AI, streaming SSE + **Batalkan** |
| `/rencana` | Daftar RHK aktif, target indikator, arsip tahun, dan chat revisi rencana |
| `/rencana/impor` | Impor Rencana SKP dari PDF atau teks (SSE progres + **Batalkan**, pemulihan draf lokal) |
| `/pohon` | Pohon Kinerja & ringkasan ketercapaian statistik RHK |
| `/integrasi` | Pusat Google Drive, Ekspor & Impor Kalender `.ics`, Ekstensi Chrome, Bot Telegram, Token/Audit MCP, & Outbound Webhook HMAC |
| `/aktivitas` | Lonceng & log riwayat aktivitas pengguna (impor, pembayaran, perubahan sistem) |
| `/langganan` | Saldo kredit, rincian transparansi konversi token-ke-kredit, pembelian paket, dan unduh kuitansi PDF |
| `/pengaturan`, `/pengaturan/akun`, `/pengaturan/asisten` | Profil ASN (`jabatan`, `unit_kerja`, `NIP`), penghapusan akun PDP, persona asisten, kunci AI pribadi (BYOK), dan `ingatan` |

### 1.3 Halaman Panel Admin (Wajib `public.admin_users`)
| Rute | Keterangan |
|---|---|
| `/admin` | Ringkasan platform: pengguna, pendapatan, pemakaian token AI, 5 pembayaran terbaru |
| `/admin/pengguna` | Pencarian akun & koreksi kredit manual (+/- dengan catatan audit) |
| `/admin/pembayaran` | Pencatatan transaksi paket kredit + penerbitan kuitansi `JK/YYYY/XXXX` |
| `/admin/pengaturan` | Manajemen Penyedia AI Utama & Cadangan (API key terenkripsi, Base URL anti-SSRF, Failover, Uji Koneksi), `persona_bawaan`, & Kontak CS publik |
| `/admin/token` | Integrasi River Console API (`console.river.ai`), tarif model, ledger top-up/rekonsiliasi, rumus harga layanan kredit, & kontrol Cron pemeliharaan |

---

## 2. Referensi API HTTP (`src/app/api/`)

> **Konvensi Auth & Error:** Endpoint privat mengembalikan `401` bila sesi tidak valid, `403` untuk bukan admin di `/api/admin/*`, `402` (`kreditHabis: true`) bila saldo kredit tidak cukup, `429` (`Retry-After`) saat rate limit terpicu, dan `499` (`dibatalkan: true`) bila permintaan dibatalkan lewat `AbortSignal`.

### 2.1 Kesehatan, Auth, & Metadata Publik
| Metode & Rute | Auth | Keterangan |
|---|---|---|
| `GET /api/health` | Publik | Pemeriksaan kesehatan aplikasi & konektivitas database (`ok: true`, `db: "ok"`) |
| `POST /api/auth/google` | Publik | Memulai alur login OAuth Google |
| `POST /api/auth/otp` | Publik | Mengirim kode OTP 6 digit ke email pengguna |
| `POST /api/auth/verifikasi` | Publik | Memverifikasi kode OTP dan membentuk sesi |
| `GET /auth/callback` | Publik | Callback pertukaran kode OAuth Supabase |
| `POST /auth/keluar` | Sesi | Keluar dari sesi saat ini |
| `POST /tahun` | Sesi | Menyimpan tahun SKP terpilih pada cookie |

### 2.2 Inti Pencatatan, Log, Rencana, Realisasi, & Arsip
| Metode & Rute | Auth | Tipe Respons | Keterangan |
|---|---|---|---|
| `POST /api/catat` | Sesi | JSON / SSE | Menyusun draf log dari cerita + maks 3 lampiran PDF/gambar (`BATAS_AI_PENGGUNA`, `?stream=1` / `Accept: text/event-stream`) |
| `POST /api/catat/transkrip` | Sesi | JSON | Mentranskrip berkas audio (`multipart/form-data`, maks 10 MB) menjadi teks Bahasa Indonesia (`BATAS_AI_PENGGUNA`) |
| `POST /api/log` | Sesi | JSON | Menyimpan 1 entri log disetujui; memicu webhook `log.tersimpan` |
| `PUT`, `DELETE /api/log/[id]` | Sesi | JSON | Memperbarui (memicu webhook `log.diperbarui`) atau menghapus 1 log milik pengguna |
| `POST /api/log/revisi` | Sesi | JSON | Chat revisi terstruktur log harian (`BATAS_AI_PENGGUNA`) |
| `GET`, `POST /api/log/impor` | Sesi | JSON | `GET`: ambil log rentang tanggal untuk cek duplikat; `POST`: simpan massal hingga 500 log |
| `POST /api/log/impor/pdf` | Sesi | JSON / SSE | Ekstrak draf log dari PDF e-Kinerja dengan validator antipalsu + SSE progres (`BATAS_AI_PENGGUNA`) |
| `POST /api/log/petakan` | Sesi | JSON | Meminta usulan pemetaan AI atau menerapkan pemetaan massal `menunggu_rhk` (`BATAS_AI_PENGGUNA`) |
| `GET /api/log/ekspor` | Sesi | CSV UTF-8 | Ekspor log per TW/tahun dengan netralisasi formula CSV |
| `POST /api/impor` | Sesi | JSON / SSE | Ekstrak draf Rencana SKP dari PDF/teks (termasuk iterasi lengkapi RHK, SSE progres, `BATAS_AI_PENGGUNA`) |
| `POST /api/impor/simpan` | Sesi | JSON | Menyimpan draf Rencana SKP yang disetujui ke `rencana_skp` & `rhk` |
| `POST /api/rencana/revisi` | Sesi | JSON | Chat revisi draf atau Rencana SKP aktif |
| `GET`, `POST /api/realisasi` | Sesi | JSON / SSE | Menyusun draf narasi realisasi satu RHK pada satu periode (`BATAS_AI_PENGGUNA`, SSE progres + `AbortSignal`) |
| `POST /api/realisasi/revisi` | Sesi | JSON | Chat perbaikan narasi realisasi satu RHK |
| `POST /api/realisasi/simpan` | Sesi | JSON | Upsert narasi realisasi yang disetujui; memicu webhook `realisasi.tersimpan` |
| `POST`, `DELETE /api/rhk/[id]`, `/api/rhk/[id]/nonaktif`, `GET /api/rhk/statistik` | Sesi | JSON | Kelola detail RHK, tanda nonaktif per TW, dan statistik capaian RHK |
| `GET`, `POST /api/ingatan`, `PATCH`, `DELETE /api/ingatan/[id]`, `POST /api/ingatan/usulan` | Sesi | JSON | CRUD ingatan jangka panjang asisten (`POST /api/ingatan/usulan` menerima usulan dari balasan AI) |
| `GET /api/arsip` | Sesi | PDF / ZIP | Mengunduh arsip tahunan SKP (`?tahun=YYYY&format=pdf|zip`) bebas kredit |

### 2.3 Pengguna, Ekstensi Chrome, Pembayaran, & Notifikasi
| Metode & Rute | Auth | Keterangan |
|---|---|---|
| `GET`, `PATCH /api/pengguna/profil` | Sesi | Memuat dan memperbarui nama, NIP, jabatan, unit kerja, instansi |
| `PATCH /api/pengguna/folder` | Sesi | Menyimpan tautan HTTPS folder Google Drive utama |
| `GET`, `PATCH /api/pengguna/persona` | Sesi | Mengatur nama asisten, gaya sapaan, bahasa, dan instruksi tambahan |
| `GET`, `POST`, `DELETE /api/pengguna/kunci-ai`, `POST /api/pengguna/kunci-ai/uji` | Sesi | Simpan/hapus/uji koneksi kunci AI pribadi BYOK (`anthropic`, `openai`, `openai_kompatibel`) |
| `PATCH /api/pengguna/onboarding` | Sesi | Menandai langkah tur & kiat onboarding selesai |
| `POST /api/pengguna/hapus` | Sesi | Penghapusan akun & seluruh data permanen (`hapus_akun_saya` sesuai hak penghapusan UU PDP) |
| `GET /api/kuitansi/[id]` | Sesi | Mengunduh kuitansi PDF pembayaran paket kredit (`JK/YYYY/XXXX`) |
| `GET`, `PATCH /api/notifikasi` | Sesi | Membaca dan menandai notifikasi pengguna sudah dibaca |
| `GET /api/ekstensi/data` | Bearer Ekstensi | Mengambil RHK & log/realisasi siap tempel oleh Ekstensi Chrome |
| `POST /api/ekstensi/catat` | Bearer Ekstensi | **Catat Cepat (AI)** dari popup Ekstensi (`saluran: "ekstensi"`, `BATAS_AI_PENGGUNA`) |
| `POST /api/ekstensi/catat/setujui` | Bearer Ekstensi | Menyetujui & menyimpan entri draf dari popup Ekstensi; memicu webhook `log.tersimpan` |
| `POST /api/ekstensi/tandai` | Bearer Ekstensi | Menandai `diinput_portal_at` setelah diisi di portal e-Kinerja |
| `POST /api/ekstensi/impor/rhk`, `/log`, `/realisasi` | Bearer Ekstensi | Sinkronisasi impor data balik dari portal oleh Ekstensi Chrome |
| `POST /api/pembayaran/webhook` | Secret Gateway | Webhook notifikasi pelunasan payment gateway (`midtrans` / `xendit`) |

### 2.4 Integrasi, Telegram, Outbound Webhook, & Cron
| Metode & Rute | Auth | Keterangan |
|---|---|---|
| `GET`, `DELETE /api/integrasi/drive`, `/hubungkan`, `/callback`, `/picker`, `POST /unggah` | Sesi | Alur OAuth Google Drive (`drive.file`), Google Picker token, dan unggah bukti |
| `GET /api/integrasi/ical` | Sesi | Ekspor jadwal & log kegiatan format iCalendar RFC 5545 (`.ics`) |
| `GET`, `POST`, `DELETE /api/integrasi/telegram` | Sesi | Membuat kode tautan `/start` 15 menit & memutus tautan Telegram |
| `POST /api/telegram/webhook` | Header Secret Bot | Menerima pesan teks, `voice`/`audio`, dan tombol callback `setujui`/`buang` |
| `GET`, `POST`, `PATCH`, `DELETE /api/integrasi/webhook` | Sesi | CRUD endpoint outbound webhook pengguna (maks 5 endpoint/akun, `secret_ciphertext` terenkripsi) |
| `POST /api/integrasi/webhook/uji` | Sesi | Mengirim payload uji event `webhook.uji` bertanda tangan HMAC (`BATAS_WEBHOOK_UJI`) |
| `GET`, `POST`, `DELETE /api/integrasi/mcp` | Sesi | Membuat/mencabut token statis `jk_mcp_...` & memuat 25 log audit MCP terakhir |
| `GET`, `POST /api/cron/pemeliharaan` | Bearer `CRON_SECRET` | Menjalankan pembersihan OAuth/Telegram/delivery lama & rekonsiliasi saldo River Console |

### 2.5 API Khusus Admin (`/api/admin/*`, Wajib `public.admin_users`)
- `POST /api/admin/kredit` — Penyesuaian kredit pengguna (+/-).
- `POST /api/admin/pembayaran` — Pencatatan pembelian paket kredit & kuitansi.
- `POST`, `DELETE /api/admin/persona-bawaan` — Kelola persona bawaan sistem.
- `GET`, `POST`, `PATCH`, `DELETE /api/admin/penyedia-ai`, `POST /api/admin/penyedia-ai/uji` — Manajemen penyedia AI utama & cadangan, konfigurasi failover global, serta uji koneksi langsung ke penyedia.
- `PATCH /api/admin/kontak-cs` — Edit handle CS Telegram & nomor WhatsApp Bisnis CS publik.
- `GET /api/admin/token`, `POST/DELETE /api/admin/token/tarif`, `/ledger`, `/river`, `/harga-layanan` — Dashboard biaya & token, tarif model per 1M token, ledger top-up/rekonsiliasi, sinkronisasi River Console API, & konfigurasi rumus harga layanan kredit.
- `GET`, `POST /api/admin/cron` — Status `CRON_SECRET`, daftar riwayat `cron_riwayat`, & eksekusi pemeliharaan manual.

---

## 3. Server MCP (`/api/mcp`) & OAuth 2.1

### 3.1 Discovery & Autentikasi
- **Endpoint Streamable HTTP:** `POST /api/mcp` (`OPTIONS` mendukung CORS origin resmi; `GET` untuk probe/method check).
- **Protected Resource Metadata (RFC 9728):** `GET /.well-known/oauth-protected-resource` dan `GET /.well-known/oauth-protected-resource/api/mcp`.
- **Authorization Server Metadata (RFC 8414):** `GET /.well-known/oauth-authorization-server`.
- **Dynamic Client Registration (RFC 7591):** `POST /api/mcp/oauth/register` (wajib HTTPS, atau HTTP localhost untuk harness lokal).
- **Authorize, Approve & Token Exchange (OAuth 2.1 + PKCE `S256`):** `/mcp/oauth/authorize`, `POST /api/mcp/oauth/approve`, dan `POST /api/mcp/oauth/token` menerbitkan token `jk_mcp_...` ber-scope `baca` atau `tulis`.

### 3.2 Permukaan MCP (`src/lib/mcp-server.ts`)

**4 Resources (Konteks Siap Baca):**
- `jejak://soul` — Aturan perilaku asisten (`prompts/SOUL.md`).
- `jejak://skill/{nama}` — Prosedur 8 *skill* di `prompts/skills/*/SKILL.md` (`log-harian`, `realisasi-periode`, `impor-rencana-skp`, `impor-log`, `petakan-log`, `revisi-log`, `revisi-realisasi`, `revisi-rencana`).
- `jejak://rencana/{tahun}` — Daftar RHK aktif & indikator target tahun terpilih.
- `jejak://ingatan` — Daftar fakta & kebiasaan kerja aktif milik pengguna.

**14 Tools Tervalidasi Zod:**
| Kelompok | Nama Tool | Scope Min. | Kredit AI | Catatan Penting |
|---|---|---|---|---|
| **Baca Data** | `ambil_rencana_skp` | `baca` | Gratis | Memuat kontrak SKP & RHK aktif tahun tertentu |
| | `cari_log` | `baca` | Gratis | Mencari log berdasarkan rentang tanggal, RHK, status `menunggu_rhk`, atau kata kunci |
| | `ambil_realisasi` | `baca` | Gratis | Mengambil narasi realisasi tersimpan beserta statistik log pendukung periode itu |
| | `cek_hari_kosong` | `baca` | Gratis | Mendeteksi hari kerja dalam sebulan yang belum terisi log atau libur |
| | `cek_saldo_kredit` | `baca` | Gratis | Memeriksa saldo kredit pengguna terkini |
| | `daftar_ingatan` | `baca` | Gratis | Membaca daftar memori aktif |
| | `ekspor_csv` | `baca` | Gratis | Menghasilkan isi CSV UTF-8 aman-formula untuk TW atau tahun tertentu |
| **Tulis Memori** | `simpan_ingatan` | `tulis` | Gratis | Menambahkan atau memperbarui fakta kerja pada tabel `ingatan` |
| **AI Server** | `susun_draf_log` | `tulis` | Berbayar | Menjalankan `jalankanCatat` (membuat draf di `chat_messages`, tidak langsung masuk `logs`) |
| | `susun_realisasi_ai` | `tulis` | Berbayar | Menyusun draf narasi realisasi satu RHK pada satu periode (tidak langsung menyimpan) |
| | `usulkan_pemetaan_rhk` | `tulis` | Berbayar | Mengusulkan RHK untuk log berstatus `menunggu_rhk` |
| **Simpan Terverifikasi** | `simpan_log_terverifikasi` | `tulis` | Gratis | Mewajibkan `konfirmasiPengguna: true`; mendukung `idempotencyKey` anti-ganda |
| | `ubah_log_terverifikasi` | `tulis` | Gratis | Mewajibkan `konfirmasiPengguna: true`; memperbarui log eksisting |
| | `simpan_realisasi_terverifikasi` | `tulis` | Gratis | Mewajibkan `konfirmasiPengguna: true`; upsert narasi realisasi RHK |

**3 Prompts:**
- `catat-kegiatan-harian` (`cerita`, `tanggal?`)
- `evaluasi-triwulan` (`periode`, `tahun?`)
- `ubah-commit-riset-ke-log` (`ringkasanCommit`, `tanggal?`)

---

## 4. Kontrak Outbound Webhook (B1)

Setiap event penyimpanan sah dari **Web**, **Ekstensi Chrome**, **Bot Telegram**, maupun **Server MCP** memicu HTTP `POST` ke seluruh endpoint aktif pengguna yang berlangganan event tersebut.

### 4.1 Event & Header HTTP
- **Event pemicu:** `log.tersimpan`, `log.diperbarui`, `realisasi.tersimpan`, dan `webhook.uji`.
- **Header permintaan:**
  - `Content-Type: application/json`
  - `User-Agent: JejakKinerja-Webhook/1.0`
  - `X-Jejak-Event`: nama event
  - `X-Jejak-Delivery`: UUID unik tiap percobaan pengiriman
  - `X-Jejak-Timestamp`: epoch detik UTC saat ditandatangani
  - `X-Jejak-Signature`: format `t=<timestampDetik>,v1=<hex_hmac_sha256>` dari string `"<timestampDetik>.<rawBody>"` menggunakan secret endpoint (`whsec_...`).

### 4.2 Format Payload JSON
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "event": "log.tersimpan",
  "timestamp": "2026-12-03T00:00:00.000Z",
  "data": {
    "logId": "...",
    "tanggal": "2026-12-03",
    "rhkId": "...",
    "menungguRhk": false,
    "namaAktivitas": "...",
    "kuantitas": 2,
    "satuan": "Dokumen",
    "isHoliday": false,
    "saluran": "web"
  }
}
```

### 4.3 Keandalan, Retensi, & Keamanan Pengiriman
- **Timeout & Redirect:** Batas timeout 8 detik per percobaan dan `redirect: "error"`.
- **Retry:** Maksimal 2 percobaan (jeda 400 ms) hanya pada galat jaringan atau status HTTP `429` / `5xx`.
- **Circuit Breaker:** Endpoint dinonaktifkan otomatis (`aktif = false`) setelah 10 kegagalan beruntun; dapat diaktifkan ulang melalui `/integrasi`.
- **Retensi Log:** Riwayat pengiriman di `webhook_delivery` disimpan 30 hari sebelum dibersihkan cron harian.
