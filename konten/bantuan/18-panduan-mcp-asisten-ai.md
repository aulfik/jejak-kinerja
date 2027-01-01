---
judul: Panduan Server MCP untuk Agen AI
ringkasan: Pasang dan gunakan Server MCP Jejak Kinerja di Antigravity, Claude Code, Cursor, Codex, Gemini CLI, Hermes Agent, Claude, dan ChatGPT lewat prompt siap tempel.
---
Server Model Context Protocol (MCP) menghubungkan akun Jejak Kinerja Anda langsung ke agen AI seperti Antigravity, Claude Code, Cursor, Codex CLI, Gemini CLI, Hermes Agent, Claude, dan ChatGPT melalui endpoint `https://jejakkinerja.id/api/mcp`.

> Aturan keselamatan `SOUL.md` berlaku penuh: agen AI hanya membaca data atau menyusun draf terlebih dahulu, lalu wajib meminta persetujuan Anda (`konfirmasiPengguna: true`) sebelum menyimpan atau mengubah log serta realisasi.

## Prasyarat dan pilihan autentikasi

Siapkan dua hal sebelum menghubungkan agen AI ke Jejak Kinerja:

1. **Akun aktif dan Rencana SKP**: pastikan Anda sudah masuk ke Jejak Kinerja dan memiliki Rencana SKP aktif pada tahun berjalan (lihat [Impor Rencana SKP](/bantuan/02-impor-rencana-skp)).
2. **URL endpoint yang tepat**: gunakan alamat `https://jejakkinerja.id/api/mcp` tanpa garis miring (`/`) di belakang agar penemuan metadata OAuth 2.1 berjalan mulus.

Tersedia dua cara autentikasi yang dapat Anda pilih sesuai klien AI:

- **OAuth 2.1 + PKCE + Dynamic Client Registration (disarankan)**: tidak perlu menyalin token mentah ke berkas konfigurasi lokal. Anda cukup masuk lewat browser saat klien meminta otorisasi dan memilih hak akses `baca` (hanya membaca dan ekspor CSV) atau `tulis` (membaca, menyusun draf AI, dan menyimpan setelah Anda setujui).
- **Bearer Token statis (`jk_mcp_...`)**: buat token di [Integrasi](/integrasi#mcp) dengan pilihan hak akses `Baca saja` atau `Baca & tulis` serta masa berlaku (30 hari, 90 hari, 1 tahun, atau tanpa batas), lalu kirimkan melalui header `Authorization: Bearer <TOKEN_MCP>`.

## Prompt pemasangan untuk tiap agen AI

Salin blok prompt di bawah sesuai agen yang Anda pakai, tempelkan ke jendela obrolan agen tersebut, lalu jalankan. Jika agen meminta persetujuan untuk menjalankan perintah pemasangan MCP, izinkan prosesnya.

### 1. Antigravity (CLI `agy`, App, dan IDE)

Antigravity mendukung pemasangan Streamable HTTP lewat perintah `agy mcp add` dengan OAuth 2.1 otomatis.

```prompt
Pasang server MCP Jejak Kinerja ke konfigurasi Antigravity saya dengan menjalankan perintah berikut di terminal:

agy mcp add jejak-kinerja https://jejakkinerja.id/api/mcp

Setelah itu, jalankan `agy mcp list` untuk memastikan server `jejak-kinerja` berstatus enabled dengan tipe `http` menuju `https://jejakkinerja.id/api/mcp` (tanpa garis miring di akhir). Jika sudah terdaftar, beri tahu saya langkah menjalankan `/mcp` di obrolan ini untuk menyelesaikan autentikasi OAuth, lalu uji koneksi dengan memanggil tool `cek_saldo_kredit` dan `ambil_rencana_skp`.
```

Setelah agen mendaftarkan server:

1. Jalankan `/mcp` di kolom input obrolan Antigravity.
2. Pilih `jejak-kinerja` (bertanda `[Auth Needed]`), tekan Enter, lalu pilih **Authenticate**.
3. Setujui izin akses di browser (pilih `baca` atau `tulis`), salin kode otorisasi, lalu tempelkan kembali ke prompt CLI.

Jika Anda memakai Bearer Token statis dari [Integrasi](/integrasi#mcp), ganti perintah pemasangan menjadi:

```bash
agy mcp add -H "Authorization: Bearer <TOKEN_MCP>" jejak-kinerja https://jejakkinerja.id/api/mcp
```

### 2. Claude Code (CLI)

Claude Code mendukung transport `http` secara bawaan beserta alur login OAuth 2.1 lewat `/mcp`.

```prompt
Daftarkan server MCP remote Jejak Kinerja ke Claude Code dengan menjalankan perintah berikut:

claude mcp add --transport http jejak-kinerja https://jejakkinerja.id/api/mcp

Verifikasi hasil pemasangan dengan `claude mcp list`, lalu pandu saya menjalankan `/mcp` untuk menyelesaikan login OAuth 2.1 Jejak Kinerja. Setelah autentikasi selesai, uji koneksi dengan memanggil `cek_saldo_kredit` dan `ambil_rencana_skp`.
```

Setelah perintah selesai, jalankan `/mcp` di sesi Claude Code, pilih `jejak-kinerja`, lalu pilih **Authenticate** untuk menyetujui akses di browser.

Jika lebih memilih Bearer Token statis, jalankan perintah berikut:

```bash
claude mcp add --transport http --header "Authorization: Bearer <TOKEN_MCP>" jejak-kinerja https://jejakkinerja.id/api/mcp
```

### 3. Cursor

Cursor menyimpan daftar server MCP pada berkas `~/.cursor/mcp.json` (global) atau `.cursor/mcp.json` (khusus proyek).

```prompt
Tambahkan server MCP Jejak Kinerja ke konfigurasi Cursor saya (`~/.cursor/mcp.json`, atau buat berkasnya jika belum ada) tanpa menghapus server MCP lain yang sudah terpasang. Gunakan konfigurasi Streamable HTTP berikut:

{
  "mcpServers": {
    "jejak-kinerja": {
      "url": "https://jejakkinerja.id/api/mcp"
    }
  }
}

Setelah menyimpan berkas, pandu saya membuka Cursor Settings > Tools & MCP untuk mengklik Connect / Authenticate pada `jejak-kinerja`, lalu uji dengan memanggil `cek_saldo_kredit` dan `ambil_rencana_skp`.
```

Jika ingin memakai Bearer Token statis alih-alih OAuth browser, tambahkan objek `headers` pada entri `jejak-kinerja`:

```json
{
  "mcpServers": {
    "jejak-kinerja": {
      "url": "https://jejakkinerja.id/api/mcp",
      "headers": {
        "Authorization": "Bearer <TOKEN_MCP>"
      }
    }
  }
}
```

### 4. Codex CLI (OpenAI)

Codex CLI mendukung Streamable HTTP remote melalui perintah `codex mcp add` dan autentikasi OAuth lewat `codex mcp login`.

```prompt
Daftarkan server MCP Jejak Kinerja ke Codex CLI dengan menjalankan perintah:

codex mcp add jejak-kinerja --url https://jejakkinerja.id/api/mcp

Periksa kembali konfigurasi melalui `codex mcp list` atau `~/.codex/config.toml` untuk memastikan URL endpoint tepat `https://jejakkinerja.id/api/mcp`. Setelah itu pandu saya menjalankan `codex mcp login jejak-kinerja` di terminal untuk login OAuth 2.1, lalu uji koneksi menggunakan `cek_saldo_kredit` dan `ambil_rencana_skp`.
```

Setelah login selesai di browser, mulai ulang sesi Codex bila daftar tool belum muncul, lalu minta agen memeriksa RHK aktif Anda.

### 5. Gemini CLI

Gemini CLI mendukung server MCP Streamable HTTP dan autentikasi OAuth 2.1 melalui perintah `gemini mcp add` serta `/mcp auth`.

```prompt
Pasang server MCP Jejak Kinerja ke Gemini CLI dengan menjalankan perintah berikut:

gemini mcp add --transport http jejak-kinerja https://jejakkinerja.id/api/mcp

Jalankan `gemini mcp list` untuk memastikan entri `jejak-kinerja` aktif, lalu pandu saya menjalankan `/mcp auth jejak-kinerja` di obrolan Gemini CLI untuk login OAuth 2.1. Setelah terautentikasi, panggil `cek_saldo_kredit` dan `ambil_rencana_skp` untuk memastikan koneksi berjalan baik.
```

Jika Anda ingin menggunakan Bearer Token statis, tambahkan flag header pada perintah `gemini mcp add`:

```bash
gemini mcp add --transport http -H "Authorization: Bearer <TOKEN_MCP>" jejak-kinerja https://jejakkinerja.id/api/mcp
```

### 6. Hermes Agent (Nous Research)

Hermes Agent mendukung server MCP Streamable HTTP lewat perintah CLI `hermes mcp` atau berkas konfigurasi `~/.hermes/config.yaml`. Gunakan OAuth 2.1 bila berjalan di komputer dengan browser, atau gunakan Bearer Token statis `jk_mcp_...` bila Hermes berjalan di VM/VPS headless maupun terhubung ke gateway Telegram atau WhatsApp.

**Opsi A (OAuth 2.1 di perangkat dengan browser):**

```prompt
Pasang server MCP Jejak Kinerja ke konfigurasi Hermes saya dengan menjalankan:

hermes mcp add jejak-kinerja --url https://jejakkinerja.id/api/mcp --auth oauth

Pastikan entri `jejak-kinerja` di `~/.hermes/config.yaml` memakai URL persis `https://jejakkinerja.id/api/mcp` tanpa garis miring di akhir, lalu pandu saya menjalankan `hermes mcp login jejak-kinerja` untuk menyelesaikan otorisasi di browser. Setelah login selesai, uji koneksi dengan memanggil `cek_saldo_kredit` dan `ambil_rencana_skp`.
```

**Opsi B (Bearer Token statis untuk VM/VPS headless atau gateway chat):**

Buat token terlebih dahulu di [Integrasi](/integrasi#mcp), lalu jalankan prompt berikut di Hermes:

```prompt
Tambahkan server MCP `jejak-kinerja` ke `~/.hermes/config.yaml` tanpa menghapus server MCP lain yang sudah ada:

mcp_servers:
  jejak-kinerja:
    url: "https://jejakkinerja.id/api/mcp"
    headers:
      Authorization: "Bearer <TEMPEL_TOKEN_JK_MCP_ANDA>"
    enabled: true
    timeout: 120
    connect_timeout: 60

Setelah konfigurasi tersimpan dan dimuat ulang, uji koneksi dengan memanggil `cek_saldo_kredit` dan `ambil_rencana_skp` tanpa menyimpan atau mengubah data apa pun.
```

Contoh entri lengkap pada `~/.hermes/config.yaml` untuk mode Bearer Token:

```yaml
mcp_servers:
  jejak-kinerja:
    url: "https://jejakkinerja.id/api/mcp"
    headers:
      Authorization: "Bearer <TEMPEL_TOKEN_JK_MCP_ANDA>"
    enabled: true
    timeout: 120
    connect_timeout: 60
```

> Jika Hermes dipakai lewat gateway Telegram atau WhatsApp, pastikan hanya akun Anda sendiri yang diizinkan mengirim pesan ke bot dan tetap minta Hermes menampilkan draf untuk Anda setujui sebelum menyimpan data.

### 7. Claude Desktop, claude.ai, dan ChatGPT (Custom Connector)

Pada aplikasi desktop dan web Claude maupun ChatGPT, pendaftaran dilakukan lewat menu pengaturan konektor menggunakan antarmuka aplikasi:

1. **Claude (`claude.ai` atau Claude Desktop)**: buka **Settings > Connectors > Add custom connector**, isi nama `Jejak Kinerja` dan URL `https://jejakkinerja.id/api/mcp`, lalu lanjutkan login OAuth 2.1.
2. **ChatGPT**: buka **Settings > Apps & Connectors > Create** (aktifkan Developer Mode jika diminta), isi nama `Jejak Kinerja`, tempel URL `https://jejakkinerja.id/api/mcp`, pilih autentikasi OAuth, lalu selesaikan persetujuan akses di browser.

Setelah konektor aktif di obrolan, tempel dan jalankan prompt berikut untuk menguji seluruh koneksi:

```prompt
Periksa koneksi MCP Jejak Kinerja pada akun saya sekarang. Panggil `cek_saldo_kredit` dan `ambil_rencana_skp`, lalu rangkum sisa kredit serta daftar kode RHK aktif beserta jumlah log masing-masing secara singkat. Jangan menyimpan atau mengubah data apa pun.
```

### 8. Klien MCP lain atau wrapper stdio lokal

Jika Anda memakai klien MCP lain (seperti VS Code, Windsurf, atau klien khusus) atau klien yang baru mendukung transport `stdio` lokal, gunakan prompt berikut.

```prompt
Baca spesifikasi MCP Jejak Kinerja di https://jejakkinerja.id/llms.txt, lalu pasang server MCP `jejak-kinerja` pada lingkungan kerja saya:
- Jika klien mendukung Streamable HTTP + OAuth 2.1, daftarkan URL `https://jejakkinerja.id/api/mcp` tanpa garis miring di akhir.
- Jika klien hanya mendukung transport `stdio`, pasang wrapper `node /path/ke/jejak-kinerja/scripts/mcp-server.cjs` dengan variabel lingkungan `JEJAK_MCP_URL=https://jejakkinerja.id/api/mcp` dan `JEJAK_MCP_TOKEN=<TEMPEL_TOKEN_JK_MCP_ANDA>`.

Setelah konfigurasi selesai, beri tahu langkah autentikasi atau restart yang perlu saya lakukan lalu uji dengan `cek_saldo_kredit` dan `ambil_rencana_skp`.
```

Contoh konfigurasi JSON siap tempel untuk mode `stdio` lokal juga tersedia langsung di halaman [Integrasi](/integrasi#mcp) pada panel **Contoh konfigurasi untuk AI harness**.

## Prompt penggunaan harian siap pakai

Setelah MCP terhubung dan terautentikasi, salin salah satu prompt di bawah untuk menjalankan alur kerja SKP langsung dari agen AI Anda.

### 1. Cek RHK aktif dan hari kerja yang masih kosong

```prompt
Baca Rencana SKP aktif saya dengan `ambil_rencana_skp` dan periksa tanggal hari kerja yang belum memiliki log pada bulan berjalan memakai `cek_hari_kosong`. Tampilkan daftar tanggal kosongnya (abaikan hari libur jika ada) dan ingatkan RHK mana yang progres lognya masih paling sedikit.
```

### 2. Catat kegiatan harian dari cerita singkat

```prompt
Saya ingin mencatat kegiatan hari ini ke Jejak Kinerja:
[Tulis cerita kegiatan Anda, misalnya: Rapat penyusunan RPS semester genap bersama tim dosen selama 2 jam, menghasilkan draf RPS untuk 3 mata kuliah.]

Ikuti panduan di resource `jejak://skill/log-harian` dan `jejak://ingatan`. Susun draf log dengan `susun_draf_log` terlebih dahulu dan tampilkan rincian RHK, tanggal, aktivitas, deskripsi, kuantitas, serta satuannya kepada saya. Jangan memanggil `simpan_log_terverifikasi` sebelum saya menjawab setuju.
```

### 3. Ubah catatan kerja atau riwayat commit proyek menjadi draf log

Prompt ini cocok untuk dosen, peneliti, atau pengelola sistem yang bekerja di terminal maupun IDE.

```prompt
Periksa riwayat commit git atau ringkasan catatan pekerjaan saya hari ini di workspace ini, lalu cocokkan dengan daftar RHK aktif dari `ambil_rencana_skp`. Gunakan prompt atau alur `ubah-commit-riset-ke-log` dan panggil `susun_draf_log` untuk membuatkan draf log kinerja yang relevan tanpa mengarang hasil. Tampilkan semua drafnya agar saya periksa sebelum disimpan ke Jejak Kinerja.
```

### 4. Cari dan revisi log tersimpan

```prompt
Cari log kegiatan saya pada [bulan/triwulan atau kata kunci] menggunakan `cari_log`. Saya ingin memperbaiki bagian berikut: [jelaskan perubahan, misalnya perbarui kuantitas atau sempurnakan deskripsi hasil]. Tampilkan perbandingan isian lama dan usulan isian baru sesuai `jejak://skill/revisi-log`, lalu tunggu konfirmasi saya sebelum memanggil `ubah_log_terverifikasi`.
```

### 5. Susun narasi realisasi triwulan per RHK

```prompt
Bantu saya menyusun narasi realisasi untuk periode [TW1/TW2/TW3/TW4] tahun [2026] pada RHK [kode RHK, misalnya U-1]. Panggil `ambil_rencana_skp`, `ambil_realisasi`, dan `cari_log` untuk periode tersebut, lalu susun draf narasi lewat `susun_realisasi_ai` mengikuti `jejak://skill/realisasi-periode` sehingga seluruh indikator dan bukti dukung terjawab. Tampilkan drafnya terlebih dahulu dan jangan simpan dengan `simpan_realisasi_terverifikasi` sebelum saya setujui.
```

### 6. Simpan kebiasaan kerja ke ingatan dan ekspor CSV

```prompt
Simpan kebiasaan kerja berikut ke ingatan Jejak Kinerja setelah saya konfirmasi: [misalnya: Mata kuliah yang saya ampu semester ini adalah Pemrograman Web dan Basis Data]. Setelah selesai, ekspor seluruh log triwulan berjalan dalam format CSV memakai `ekspor_csv`.
```

## Daftar lengkap tool, resource, dan prompt MCP

Server MCP Jejak Kinerja menyediakan 17 tool, 4 resource rujukan, dan 3 prompt bawaan:

### Tool baca dan ekspor (gratis, tidak memotong kredit)

- `ambil_rencana_skp`: membaca Rencana SKP aktif beserta daftar RHK, indikator, dan statistik log per tahun.
- `cari_log`: menyaring log kegiatan berdasarkan tahun, triwulan, RHK, kata kunci, atau status menunggu RHK.
- `ambil_realisasi`: membaca narasi realisasi yang sudah tersimpan per tahun, periode, dan RHK.
- `ambil_rencana_aksi`: membaca butir Rencana Aksi tersimpan milik akun (termasuk kolom Progress Harian bila aktif) berdasarkan tahun, rencana, portal, periode, atau kode RHK.
- `cek_hari_kosong`: memeriksa tanggal hari kerja dalam satu bulan yang belum memiliki catatan log.
- `cek_saldo_kredit`: melihat saldo kredit tersedia, kredit tertahan, dan status kunci API pribadi (BYOK).
- `daftar_ingatan`: membaca daftar ingatan serta kebiasaan kerja aktif Anda.
- `ekspor_csv`: menghasilkan teks CSV log kegiatan siap buka di spreadsheet dengan format portal e-SKP.

### Tool AI server (wajib scope `tulis`, memakai kredit kecuali BYOK aktif)

- `susun_draf_log`: menyusun draf log harian terstruktur dari cerita kegiatan tanpa langsung menulis ke tabel `logs`.
- `susun_realisasi_ai`: menyusun draf narasi realisasi satu RHK pada triwulan tertentu dari kumpulan log terkait.
- `susun_draf_rencana_aksi`: menyusun draf butir Rencana Aksi satu RHK pada suatu periode tanpa langsung menulis ke database.
- `usulkan_pemetaan_rhk`: mengusulkan RHK paling cocok untuk log yang sebelumnya dicatat sebelum Rencana SKP tahunnya tersedia.

### Tool mutasi terverifikasi (wajib scope `tulis` dan persetujuan Anda)

- `simpan_ingatan`: menyimpan fakta berulang atau kebiasaan kerja agar konsisten di draf berikutnya.
- `simpan_log_terverifikasi`: menyimpan draf log yang sudah Anda tinjau ke akun (wajib `konfirmasiPengguna: true`, mendukung `idempotencyKey` untuk mencegah duplikasi).
- `ubah_log_terverifikasi`: memperbarui log tersimpan milik Anda (wajib `konfirmasiPengguna: true`).
- `simpan_realisasi_terverifikasi`: menyimpan narasi realisasi yang sudah Anda setujui (wajib `konfirmasiPengguna: true`).
- `simpan_rencana_aksi_terverifikasi`: menyimpan atau memperbarui butir Rencana Aksi yang sudah Anda setujui (wajib `konfirmasiPengguna: true`).

### Resource dan prompt bawaan MCP

- `jejak://soul`: identitas asisten, aturan anti-fabrikasi, dan batas persetujuan manusia.
- `jejak://ingatan`: daftar fakta serta kebiasaan kerja aktif milik akun Anda.
- `jejak://skill/{nama}`: prosedur kerja terstandar (`log-harian`, `realisasi-periode`, `impor-rencana-skp`, `petakan-log`, `revisi-log`, `revisi-realisasi`, `revisi-rencana`, `impor-log`).
- `jejak://rencana/{tahun}`: daftar RHK aktif dan target indikator pada tahun tersebut.
- Prompt MCP bawaan: `catat-kegiatan-harian`, `evaluasi-triwulan`, dan `ubah-commit-riset-ke-log` (tersedia otomatis di klien MCP yang mendukung daftar prompt).

## Hak akses, kredit, keamanan, dan jejak audit

- **Pembatasan scope**: klien dengan scope `baca` hanya dapat memanggil 8 tool baca dan ekspor, sedangkan tool AI serta mutasi memerlukan scope `tulis`.
- **Tarif kredit dan BYOK**: tool baca dan ekspor selalu gratis. Pemanggilan `susun_draf_log`, `susun_realisasi_ai`, `susun_draf_rencana_aksi`, dan `usulkan_pemetaan_rhk` memotong kredit sesuai tarif fitur kecuali Anda mengaktifkan kunci API pribadi (BYOK); lihat [Kredit dan paket](/bantuan/06-kredit-dan-paket) dan [Pengaturan Asisten dan BYOK](/bantuan/17-pengaturan-asisten-dan-byok).
- **Isolasi data dan audit**: setiap token terikat ke satu akun dengan Row Level Security (RLS). Anda bisa memantau 25 pemanggilan tool terakhir beserta status serta durasinya, mencabut akses, atau menghapus token kapan saja di [Integrasi](/integrasi#mcp).
- **Batas laju**: server MCP membatasi 60 permintaan per 60 detik per token (maksimal 5 permintaan bersamaan), dan pemanggilan fitur AI dibatasi 20 permintaan per 60 detik per akun.

## Pemecahan masalah umum

- **Status `[Auth Needed]` atau HTTP `401`**: sesi OAuth belum selesai atau token dicabut/kedaluwarsa. Jalankan ulang autentikasi dari panel MCP klien, atau buat token baru di [Integrasi](/integrasi#mcp).
- **Galat `ditolak_scope`**: klien terhubung dengan izin `baca`, padahal Anda meminta agen menyusun draf AI atau menyimpan data. Lakukan autentikasi ulang dan pilih scope `tulis`.
- **Gagal penemuan OAuth (`/.well-known/oauth-protected-resource`)**: pastikan URL server yang didaftarkan persis `https://jejakkinerja.id/api/mcp` tanpa garis miring tambahan di belakang dan tanpa huruf besar.
- **Daftar tool tidak muncul setelah konfigurasi**: pilih **Restart** pada entri `jejak-kinerja` di panel MCP klien Anda atau mulai ulang sesi agen AI.
- **Tool AI gagal karena kredit tidak cukup**: periksa saldo lewat `cek_saldo_kredit` atau halaman [Kredit & Paket](/langganan), lalu isi ulang paket kredit atau aktifkan kunci API pribadi (BYOK) di halaman Pengaturan Asisten.
