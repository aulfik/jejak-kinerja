# Struktur dokumen Rencana SKP (cetakan e-SKP, pendekatan kualitatif)

Sumber: cetakan Rencana SKP e-SKP 2026 dan Panduan e-SKP 2023 hlm. 19–20 (format cetak identik).

## Tata letak

```
SASARAN KINERJA PEGAWAI
PENDEKATAN HASIL KERJA KUALITATIF            ← pendekatan
BAGI PEJABAT ADMINISTRASI / FUNGSIONAL
<Instansi>                         Periode: 01 Januari 2026 s/d 31 Desember 2026

No  Pegawai yang Dinilai          No  Pejabat Penilai Kinerja
1.  Nama  …                       1.  Nama  …         ← dua kolom berdampingan; nama panjang bisa
2.  NIP   …                       2.  NIP   …            terpotong ke baris berikutnya
3.  Pangkat / Gol. …              3.  Pangkat / Gol. …
4.  Jabatan …                     4.  Jabatan …
5.  Unit Kerja …                  5.  Unit Kerja …

HASIL KERJA
A. Utama
 1. <teks RHK, bisa beberapa baris> (Penugasan dari <jabatan>)
    Ukuran keberhasilan / Indikator Kinerja Individu, dan Target:
    • <indikator 1>
    • <indikator 2>
 2. …
B. Tambahan
 1. …

PERILAKU KERJA
 1. Berorientasi Pelayanan
    - <butir 1> - <butir 2> - <butir 3>        Ekspektasi Khusus Pimpinan: <boleh kosong>
 … (7 aspek BerAKHLAK: Berorientasi Pelayanan, Akuntabel, Kompeten, Harmonis, Loyal, Adaptif, Kolaboratif)
<Tempat>, <tanggal>   Pegawai yang Dinilai   Pejabat Penilai Kinerja

LAMPIRAN SASARAN KINERJA PEGAWAI
DUKUNGAN SUMBER DAYA       1. … 2. …
SKEMA PERTANGGUNGJAWABAN   1. Kinerja akan direview oleh atasan langsung setiap triwulan …
KONSEKUENSI                1. … 2. …

Dokumen milik <nama> (NIP …)  Hal. n                ← footer tiap halaman: buang
```

## Dokumen lain dalam satu berkas

Berkas unduhan atau gabungan bisa memuat beberapa dokumen. Setiap dokumen diawali kopnya sendiri, dan
nomor "Hal." mulai lagi dari 1.

| Kop | Diimpor |
|---|---|
| SASARAN KINERJA PEGAWAI | ya: Rencana SKP |
| LAMPIRAN SASARAN KINERJA PEGAWAI | ya: lampiran Rencana SKP |
| EVALUASI KINERJA PEGAWAI | tidak: realisasi, umpan balik, rating per periode |
| DOKUMEN EVALUASI KINERJA PEGAWAI | tidak: lembar evaluasi dan predikat |

Dokumen evaluasi mengulang judul RHK dan indikator. Bila isinya berbeda dengan Rencana SKP, tanyakan
apakah ada versi Rencana SKP lain (cabang B).

Catatan:
- Pada pdftotext, kedua kolom identitas berada di baris yang sama; pisahkan berdasarkan posisi kolom.
  Nama panjang bisa terpecah di atas **dan** di bawah baris label "Nama"; cocokkan dengan nama di blok
  tanda tangan.
- Baris pertama tiap halaman diawali karakter form-feed (`\f`); buang sebelum mencocokkan nomor RHK.
- Judul RHK bisa memuat kurung sendiri (mis. "PKKMB (Pengenalan Kehidupan Kampus …)") atau tanda kutip
  yang tidak ditutup. Karakter "•" di awal judul adalah sisa cetak; buang dari `title`. `penugasanDari` diisi dari kurung "(Penugasan dari …)" di **akhir** judul; bila ada
  beberapa berturut-turut, semuanya masuk sesuai urutan dokumen.
- "Hasil Kerja yang Diintervensi" (RHK atasan) dan "Peran" **tidak tercetak**; jangan dicari di dokumen.
- Judul RHK bisa berupa IKU organisasi lengkap dengan angkanya ("… sebesar 38%", "… sebesar Rp
  50.000.000"). Angka itu target unit kerja; target pegawai hanya diambil dari indikator. `rhkAtasan` tetap
  `null` sampai pengguna mengonfirmasi; IKU itu boleh disebut sebagai petunjuk untuk `pohon-kinerja`.
- RHK Tambahan bisa tanpa "(Penugasan dari …)" → `penugasanDari: []`.
- Pendekatan kuantitatif (Format A.1.7) memisahkan kolom RHK atasan, aspek, IKI, dan target; bila
  ditemui, isi `rhkAtasan` dan `target` langsung dari kolomnya.

## Memecah target dari kalimat indikator

| Kalimat indikator | indikatorTerstruktur |
|---|---|
| "Persentase nilai mata kuliah yang diserahkan tepat waktu dengan target terlaksana 100%" | aspek [kuantitas, waktu]; target {"=", 100, "%"} |
| "Jumlah kegiatan penelitian yang dilaksanakan atau diikuti dengan target Minimal 1 kegiatan/tahun atau sesuai BKD/SKP" | aspek [kuantitas]; target {">=", 1, "kegiatan", per "tahun", catatan "atau sesuai BKD/SKP"} |
| "Jumlah luaran penelitian yang dihasilkan Minimal 1 luaran/tahun atau sesuai target prodi/jurusan" | target {">=", 1, "luaran", per "tahun", catatan "atau sesuai target prodi/jurusan"} |
| "Persentase perkuliahan yang terlaksana sesuai RPS target telaksana 100% atau minimal sesuai ketentuan akademik" | target {"=", 100, "%", catatan "atau minimal sesuai ketentuan akademik"}; salah ketik "telaksana" dibiarkan di `teks` |
| "SK Penugasan" / "Laporan Kegiatan" / "Hasil Akreditasi" | jenisBukti ["SK Penugasan"] dst.; target null |
| "Standar mutu pembelajaran dengan target terlaksana 100% …" | aspek [kualitas]; target {"=", 100, "%"} |
| "Bimbingan akademik mahasiswa S1 sebanyak 3 orang" | aspek [kuantitas]; target {"=", 3, "orang"} |
| "… Pendidikan dan Pengajaran sebanyak 8,25 SKS" | target {"=", 8.25, "SKS"}; koma desimal jadi titik di `nilai`, `teks` tetap |
| "Publikasi bereputasi internasional berupa Jurnal Q1 … sebanyak 0 publikasi" | aspek [kuantitas, kualitas]; target {"=", 0, "publikasi"}; `⚠ target 0` |
| "Mahasiswa … pembelajaran di luar kampus : < = 5 SKS sebanyak 2 orang" | target {"=", 2, "orang", catatan "kategori ≤ 5 SKS"} |
| "1 Publikasi dan 1 PKM" | dua target dalam satu butir → target null, `catatan` "1 publikasi; 1 PKM", `⚠` dan tanyakan (juga arti "PKM", lihat jf-dosen) |
| "Melaksanakan Tridarma Perguruan Tinggi: Pendidikan, Penelitian, …" | indikator aktivitas: aspek [kuantitas]; target null |

Aspek: kata "tepat waktu", "jadwal", "batas waktu" → waktu; "standar mutu", "objektif", "sesuai SOP",
"prinsip/integritas", "etika", "bereputasi", "terindeks", "Q1–Q4", "Sinta" → kualitas; "jumlah",
"persentase", "sebanyak N", "N <satuan>" → kuantitas; "anggaran", "biaya" → biaya. Satu indikator boleh
lebih dari satu aspek (PermenPANRB 6/2022 hlm. 51). Kata kunci tidak ada → pilih aspek yang paling dekat
dan beri `⚠`.

Operator: "sebanyak N", "sebesar N", "terlaksana N", atau angka tanpa kata pembanding → `=`; "minimal",
"paling sedikit" → `>=`; "maksimal", "paling banyak" → `<=`. Target adalah angka sesudah kata "sebanyak",
"sebesar", "target", atau "minimal". Pembanding yang menerangkan kategori di tengah kalimat ("< = 5 SKS",
"> 10 SKS") dan angka lain masuk `catatan`.

Target 0 diberi `⚠ target 0` dan ditanyakan maksudnya. Indikator aktivitas tanpa angka ("Melaksanakan …")
ditanyakan sekali untuk semua indikator sejenis: bukti apa yang dipakai untuk menjawabnya (mis. laporan
BKD). Jangan menurunkan angka target dari jumlah lokasi, nama, atau mata kuliah yang disebut.

Teks asli indikator selalu disimpan apa adanya di `indikator[]` dan `indikatorTerstruktur[].teks`,
termasuk salah ketiknya: ini dokumen yang sudah disetujui.
