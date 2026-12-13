---
judul: Integrasi Telegram, Google Drive, MCP, dan Webhook
ringkasan: Hubungkan Google Drive, iCal (.ics), Bot Telegram, Server MCP OAuth, dan Outbound Webhook.
---
Halaman **Integrasi** (`/integrasi`) menghubungkan Jejak Kinerja dengan layanan yang sudah Anda pakai sehari-hari agar pencatatan kegiatan, penyimpanan bukti, dan penjadwalan berjalan dari satu akun yang sama.

![Pusat Integrasi Jejak Kinerja](/bantuan/integrasi.webp "Halaman Integrasi menampilkan kartu Google Drive, Kalender iCal, Ekstensi Chrome, Bot Telegram, Server MCP, dan Webhook.")

## Google Drive (Folder Bukti Utama)

Menghubungkan akun Google Drive memudahkan pencatatan bukti dukung tanpa mengunggah berkas ke server Jejak Kinerja:

1. Buka [Integrasi](/integrasi), lalu pada kartu **Google Drive (Folder Bukti)** klik **Hubungkan Google Drive** (hanya meminta izin `drive.file`, bukan akses penuh ke seluruh Drive Anda).
2. Tempel tautan folder utama atau klik **Pilih dari Drive** untuk membuka Google Drive Picker dan menyimpan **Tautan folder Google Drive utama**.
3. Setelah terhubung, tombol **Ambil dari Drive** langsung muncul di dialog **Ubah Log Kegiatan** dan lampiran di halaman [Catat](/catat) dapat langsung diunggah ke Drive Anda.

## Kalender iCal (`.ics`): Ekspor dan Saran Log

- **Unduh berkas `.ics`**: pilih tahun dan periode (`Satu tahun penuh` atau `TW1` sampai `TW4`), centang opsi hari libur nasional/cuti bersama bila perlu, lalu klik **Unduh berkas .ics** untuk diimpor ke Google Calendar, Apple Calendar, atau Outlook.
- **Impor jadwal `.ics` menjadi saran draf**: klik **Pilih berkas .ics** untuk membaca kalender agenda Anda langsung di browser (tidak diunggah ke server), pilih hingga 10 agenda yang sudah lewat, lalu klik **Susun draf di Catat**.

## Bot Telegram Pencatat Log

1. Pada kartu **Bot Telegram Pencatat Log**, klik buat kode tautan satu kali.
2. Buka bot Telegram resmi Jejak Kinerja lalu kirim perintah `/start KODE_ANDA` dalam 15 menit.
3. Setelah status berubah menjadi **Terhubung**, kirim cerita kegiatan atau foto/pesan suara langsung dari Telegram seperti memakai halaman [Catat](/catat).

## Server MCP dan Outbound Webhook (Untuk Asisten AI dan Otomasi)

Bagi pengguna yang memakai asisten AI eksternal (seperti Claude Desktop, Cursor, Antigravity, atau ChatGPT MCP) maupun skrip otomasi:

- **Server MCP (`/api/mcp`)**: mendukung **OAuth 2.1 + PKCE + Dynamic Client Registration** (`scope` `baca` atau `tulis`) serta **Bearer Token** statis berawalan `jk_mcp_` yang bisa dibuat dan dicabut di kartu MCP, lengkap dengan jejak log audit MCP dan konfirmasi `SOUL.md` (`konfirmasiPengguna: true`). Lihat langkah pemasangan dan prompt siap pakai per agen AI di [Panduan Server MCP untuk Agen AI](/bantuan/18-panduan-mcp-asisten-ai).
- **Outbound Webhook**: daftarkan URL HTTPS tujuan di kartu Webhook untuk menerima notifikasi peristiwa `log.tersimpan`, `log.diperbarui`, atau `realisasi.tersimpan` secara waktu nyata, diverifikasi menggunakan header HMAC-SHA256 `X-Jejak-Signature`.

Baca juga panduan [Ekstensi pengisi portal e-Kinerja](/bantuan/07-ekstensi-portal) untuk sinkronisasi langsung dengan portal OSDM.
