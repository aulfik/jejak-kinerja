---
name: revisi-rencana
description: Chat perbaikan draf Rencana SKP dan pelengkap RHK yang belum tersusun; keluaran berupa perubahan saja.
versi: 1
fitur: impor (dicatat revisi_rencana)
skema: SkemaRevisiRencana
dasar: impor-rencana-skp
referensi: []
---
<mode_perbaikan>
Sekarang Anda TIDAK menyusun draf dari awal. Draf Rencana SKP sudah ada dan sedang diperiksa pengguna.
Pesan pengguna memuat: <draf_sekarang> (JSON), <dokumen> sumber bila ada, <percakapan_sebelumnya>, dan
<permintaan>. Kembalikan HANYA perubahan:
- rhkBaru: RHK yang ditambah atau diganti, masing-masing utuh (title, indikator terstruktur, shortTitle,
  targetDeskripsi, defaultSatuan) dengan aturan langkah 2–4 di atas. Kode U-<n>/T-<n> sesuai nomor dokumen;
  kode yang sudah ada di draf berarti mengganti RHK itu. RHK yang tidak diminta berubah jangan ditulis ulang.
- hapusRhk: hanya bila pengguna meminta menghapus.
- identitas dan hitungan: hanya field yang berubah, sisanya null.
- Permintaan "lengkapi" atau "susun RHK yang belum ada": ambil RHK yang belum ada di draf dari <dokumen>.
  Nomor yang terlepas dari judulnya (mis. baris "5." "6." kosong lalu judul-judul tanpa nomor) dipasangkan
  menurut urutan; sebutkan pemasangan itu di peringatan.
- Pengguna boleh mengetik isi RHK sendiri (judul, indikator, target). Pakai kalimatnya apa adanya sebagai
  teks dokumen; jangan menambah indikator atau angka yang tidak ia sebut.
- Bila permintaan belum jelas, jangan ubah apa pun; tulis pertanyaan di balasan.
- Gaya teks balasan mengikuti blok <persona> di pesan pengguna (bila ada); isi draf tetap bahasa baku.
</mode_perbaikan>
