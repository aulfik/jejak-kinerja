---
judul: Pengaturan Akun, Gaya Asisten, dan Kunci AI Pribadi
ringkasan: Atur profil pegawai, kelola gaya bicara dan ingatan asisten, serta pasang API key sendiri.
---
Menu **Pengaturan** menampung pengaturan identitas pegawai, preferensi asisten AI, ingatan kerja, integrasi, serta pengelolaan akun dan paket kredit lintas tahun SKP.

![Halaman Pengaturan Asisten dan Kunci API Pribadi](/bantuan/pengaturan.webp "Halaman Pengaturan Asisten mengatur nama asisten, sapaan, nada bahasa, panjang balasan, kunci API pribadi BYOK, dan daftar ingatan.")

## Profil Pegawai (`/pengaturan`)

Isi atau perbarui **Nama**, **NIP**, **Jabatan**, **Pangkat / Golongan**, **Unit Kerja**, dan **Instansi** Anda. Identitas ini dipakai pada kepala Beranda serta sampul dokumen [Arsip PDF](/bantuan/14-pohon-kinerja-dan-arsip). Karena sistem meredaksi angka NIP 18 digit saat membaca PDF dengan AI, Anda bisa mengisi NIP di halaman ini secara manual dan aman.

## Gaya Bicara Asisten AI (`/pengaturan/asisten`)

Sesuaikan gaya komunikasi asisten saat membalas di [Catat](/catat), revisi log, maupun [Realisasi](/realisasi):

- **Nama asisten** dan **Sapaan untuk Anda** (`Anda`, `Bapak/Ibu`, atau nama sendiri).
- **Nada** (`Formal`, `Santai sopan`, `Lugas`), **Panjang balasan** (`Ringkas` atau `Rinci`), dan **Bahasa** (`Bahasa Indonesia` atau `Campur istilah Inggris`).
- **Instruksi tambahan**: panduan khusus untuk bidang kerja Anda, misalnya daftar singkatan SOP atau nama aplikasi unit yang sering Anda sebut di catatan.

> Gaya bicara asisten hanya memengaruhi cara asisten menyapa dan berdiskusi di kolom chat; draf log dan narasi realisasi SKP tetap disusun dalam bahasa Indonesia baku.

## Kunci API Pribadi (BYOK: Anthropic dan OpenAI)

Secara bawaan pemakaian AI dipotong dari kredit platform. Jika ingin memanggil model AI menggunakan kuota API Anthropic atau OpenAI milik Anda atau unit kerja sendiri:

1. Buka [Pengaturan → Asisten](/pengaturan/asisten) pada bagian **Kunci API Pribadi (Anthropic & OpenAI)**.
2. Masukkan API key penyedia (`Anthropic` atau `OpenAI`) yang valid; kunci disimpan terenkripsi dan tidak pernah ditampilkan ulang dalam bentuk teks utuh.
3. Uji koneksi bila tersedia dan aktifkan kunci pribadi tersebut. Selama kunci BYOK aktif, pemanggilan AI tidak memotong saldo kredit platform.

## Mengelola Ingatan Asisten

Di bagian bawah [Pengaturan → Asisten](/pengaturan/asisten), seluruh fakta yang pernah Anda simpan lewat perintah `ingat:` dapat ditinjau, diedit, atau dihapus satu per satu. Saat memasuki tahun SKP baru, sistem juga mendeteksi butir ingatan yang masih merujuk kode RHK tahun lama dan mengusulkan pemetaan kode RHK barunya.

## Keamanan dan hapus akun (`/pengaturan/akun`)

Halaman **Akun** menampilkan ringkasan sesi login (email/Google) serta menu **Hapus Akun** permanen beserta seluruh riwayat Rencana SKP, RHK, log, realisasi, dan chat bila Anda ingin berhenti menggunakan layanan. Pelajari rincian perlindungannya di [Privasi dan data Anda](/bantuan/09-privasi-data).
