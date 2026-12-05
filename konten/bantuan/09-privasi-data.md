---
judul: Privasi dan data Anda
ringkasan: Isolasi basis data, redaksi NIP sebelum dikirim ke AI, izin Drive terbatas, dan hapus akun.
---
Jejak Kinerja dirancang agar catatan kinerja harian, tautan dokumen, dan pengaturan pribadi tetap berada di bawah kendali pemilik akun.

## Perlindungan data dan isolasi akses

- **Isolasi baris per akun (RLS)**: seluruh tabel Rencana SKP, RHK, log harian, realisasi, ingatan, dan kunci API dilindungi Row Level Security pada basis data sehingga hanya pemilik akun yang bisa membaca maupun mengubahnya.
- **Berkas bukti tidak diunggah ke server aplikasi**: untuk bukti dukung, aplikasi hanya menyimpan teks nama berkas atau tautan Google Drive Anda. Saat memakai **Ambil dari Drive** atau unggah lampiran ke Drive, izin OAuth dibatasi ke cakupan `drive.file` (aplikasi hanya dapat mengakses berkas dan folder yang dipilih atau dibuat lewat Jejak Kinerja sendiri).
- **Ekstensi Chrome baca-saja di portal**: ekstensi hanya membaca dan mengisi kolom formulir atas perintah Anda, tidak pernah meminta kata sandi portal OSDM, dan tidak pernah menekan tombol Simpan secara otomatis.

## Yang dikirim ke penyedia AI

- Teks kegiatan yang relevan, daftar RHK aktif, dan konteks ingatan yang Anda simpan dikirim ke model AI hanya saat Anda memanggil fitur AI (`Catat`, `Baca Rencana SKP`, `Susun dengan AI`, atau `Petakan RHK`).
- Pola angka **NIP 18 digit** pada dokumen impor Rencana SKP maupun impor log PDF **diredaksi otomatis** sebelum dikirim ke penyedia AI. Anda dapat melengkapi NIP secara aman di [Pengaturan → Profil](/pengaturan).
- Hindari menuliskan informasi sensitif yang tidak diperlukan (seperti kata sandi atau data rahasia pribadi) ke dalam cerita harian maupun pesan `ingat:`.
- Jika ingin memakai kuota API langsung atas nama instansi atau akun pribadi tanpa kredit platform, pasang kunci API sendiri (BYOK) di [Pengaturan Asisten](/bantuan/17-pengaturan-asisten-dan-byok).

## Ekspor cadangan dan hapus akun

- Unduh cadangan lengkap kapan saja lewat **Ekspor CSV** di [Log Harian](/log) maupun **Arsip PDF / ZIP / JSON** di [Rencana SKP](/rencana).
- Jejak Kinerja bersifat sumber terbuka (`AGPL-3.0`) sehingga instansi atau tim TI dapat menjalankannya secara mandiri (*self-hosted*).
- Untuk menutup akun dan menghapus seluruh data secara permanen, buka [Pengaturan → Akun](/pengaturan/akun). Proses penghapusan tidak dapat dibatalkan.

Penjelasan hukum lengkap tersedia di [Kebijakan Privasi](/privasi) dan [Syarat Layanan](/syarat).
