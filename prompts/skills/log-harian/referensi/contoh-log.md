# Contoh log harian

Ilustrasi bentuk keluaran (hipotetis; tidak mengacu ke isi database): dosen fakultas, Rencana SKP
2026 (10 RHK Utama, 9 Tambahan). Hari ini: Rabu, 16 September 2026; belum ada log untuk hari ini.

Tabel dan daftar di bawah menggambarkan ISI field JSON (entri, pertanyaan, jejak), bukan teks balasan.
Aplikasi menampilkan setiap field sebagai kartu sendiri; balasan cukup 1–2 kalimat.

## 1. Chat harian

> tadi pagi ngajar statistika kelas B, terus siang rapat tim akreditasi bahas perbaikan LED kriteria 4

Draf:

| # | Tanggal | RHK | Aktivitas | Deskripsi | Output | Bukti |
|---|---|---|---|---|---|---|
| 1 | 2026-09-16 (Rabu) | U-1 Pembelajaran Mata Kuliah | Melaksanakan perkuliahan tatap muka mata kuliah Statistika (PR) (Kelas B) (Pertemuan ke-6) | Terlaksana perkuliahan tatap muka Statistika (PR) Kelas B pertemuan ke-6 sesuai jadwal di ruang D.23. | 1 Pertemuan | ⚠ belum disebut (lazim: presensi, BAP) |
| 2 | 2026-09-16 (Rabu) | T-1 Tim Task Force Akreditasi | Rapat Tim Task Force Akreditasi: perbaikan LED Kriteria 4 | ⚠ Termutakhirkan bagian LED Kriteria 4 hasil rapat Tim Task Force Akreditasi berdasarkan SK Dekan No. 15/UN00.1/AK.00.00/2026. | 1 Dokumen Draf | ⚠ belum ada bukti hasil (notula/draf LED) |

Pertanyaan:
1. Pertemuan Statistika kelas B hari ini pertemuan ke-6 (log terakhir: ke-5 pada 9 Sep)? (ya / nomor lain)
2. Bukti perkuliahan hari ini: (a) presensi + BAP di sistem akademik · (b) presensi saja · (c) belum ada
3. Apakah ada notula rapat atau draf LED yang diperbarui? (notula / draf LED / belum ada)

Jejak:
| Frasa chat | Entri |
|---|---|
| "ngajar statistika kelas B" | #1 (jadwal Rabu 10:00 Statistika (PR) Kelas B) |
| "rapat tim akreditasi bahas perbaikan LED kriteria 4" | #2 (SK Dekan Tim Task Force Akreditasi → T-1) |

## 2. Rekap mingguan

> rekap minggu ini: ngajar semua jadwal kecuali kamis karena libur, senin bimbing 2 mahasiswa TA, jumat
> ikut webinar AI untuk penulisan ilmiah dapat sertifikat

Langkah yang benar:
- "ngajar semua jadwal kecuali kamis" → satu entri per slot `weeklySchedule` Senin–Jumat minggu itu
  selain Kamis; tanggal *diturunkan dari jadwal* (⚠), nomor pertemuan dilanjutkan per kelas.
- "kamis karena libur" → cek apakah sudah ada log `isHoliday` di tanggal itu; bila belum, tanyakan nama
  hari liburnya, jangan mengarang.
- "bimbing 2 mahasiswa TA" → U-4, kuantitas 2, satuan Mahasiswa; tanyakan nama mahasiswa (dari
  `mahasiswaBimbingan`) dan bukti (kartu/log bimbingan).
- "webinar AI … dapat sertifikat" → T-9 Peningkatan Kapasitas; bukti hasil: sertifikat ✔; tanyakan judul
  dan penyelenggara bila tidak disebut.

## 3. Kegiatan di luar RHK

> kemarin diminta Kaprodi jadi reviewer proposal PKM mahasiswa

Tidak ada RHK yang memuat penugasan reviewer PKM mahasiswa. Draf log tidak dibuat; tawarkan:
"Kegiatan ini belum ada di Rencana SKP. Catat sebagai penugasan baru dari Ketua Program Studi
(RHK tambahan sementara) lewat `impor-rencana-skp`? Penugasan baru perlu diajukan ke atasan sebagai
pengembangan SKP."
