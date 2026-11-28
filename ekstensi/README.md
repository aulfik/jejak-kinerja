# Ekstensi Jejak Kinerja – Pengisi Formulir (tidak resmi)

Ekstensi Chrome (Manifest V3) yang mengisi formulir **log harian** dan **realisasi** di portal SKP
kementerian dari catatan Jejak Kinerja.

## Aturan yang tidak boleh dilanggar

- Hanya **mengisi** formulir yang sedang dibuka. Tidak pernah menekan Simpan, mengirim formulir, atau
  menjalankan perintah dari luar (tidak ada kanal perintah seperti `/api/browser/command` di SKP2026).
- Tidak meminta atau menyimpan kata sandi portal. Login mendukung **Masuk dengan Google (PKCE)** dan **OTP kode email** ke akun Jejak Kinerja.
- Chrome Web Store: tambahkan pola `https://*.chromiumapp.org/**` pada Redirect URLs di Supabase Authentication sebelum menerbitkan ekstensi.
- Khusus paket berbayar: server memeriksa langganan di setiap permintaan `/api/ekstensi/*`.
- Nama, deskripsi, dan ikon tidak memakai nama instansi (P19). Domain portal hanya muncul di izin host.
- Diedarkan lewat tautan (unlisted) sampai ada jawaban tertulis ULT 126.

## Susunan

| Berkas | Peran |
|---|---|
| `src/manifest.json` | Templat; `__PORTAL__`, `__APP__`, `__SUPABASE__` diganti saat dibangun |
| `src/background.js` | Login OTP (Supabase Auth REST), segarkan token, panggil API Jejak Kinerja, cache 5 menit |
| `src/popup.*` | Masuk, status langganan, Sinkronkan, Keluar (menghapus semua data ekstensi) |
| `src/content.js` | Panel di portal (Shadow DOM): log berurutan, isi formulir, konfirmasi "sudah masuk portal", realisasi, pintasan Alt |
| `src/page-bridge.js` | Dunia MAIN: Summernote/Select2/`tambah_log()` milik portal |
| `src/lib.js` | Logika murni (pencocokan dropdown RHK dari teks indikator, dll.); diuji `src/lib/__tests__/ekstensi-lib.test.ts` |

Dropdown RHK portal berisi teks indikator RHK, sama dengan teks dokumen Rencana SKP yang disimpan
Jejak Kinerja, jadi tidak perlu daftar ID per pengguna. Bila tidak ada yang cukup mirip, ekstensi
membiarkannya kosong, meminta pengguna memilih, lalu mengingat pilihan itu per kode RHK.

## Membangun dan memasang

```bash
npm run ekstensi:bangun                                    # lokal → ekstensi/dist/lokal (Jejak Kinerja di http://localhost:3000)
JK_APP_URL=https://<domain> node scripts/bangun-ekstensi.cjs --target produksi   # → ekstensi/dist/produksi
```

Alamat Supabase dan publishable key (memang publik) dibaca dari env atau `.env.local`.

Pasang: buka `chrome://extensions` → nyalakan **Mode pengembang** → **Muat yang belum dibongkar** →
pilih folder `ekstensi/dist/lokal`. Setelah mengubah kode, bangun ulang lalu klik ikon muat ulang pada
kartu ekstensi.

## Uji & Paket

- Uji logika pencocokan: `npm test` (`src/lib/__tests__/ekstensi-lib.test.ts`).
- Bangun paket `.zip` siap muat: `npm run ekstensi:bangun -- --zip` (atau `--target produksi --zip`), lalu muat via `chrome://extensions` (*Mode pengembang*).
