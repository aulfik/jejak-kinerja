import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { teksBukti } from "@/lib/bukti";
import { PERIODE_BULANAN, type PeriodeSemua } from "@/lib/periode";
import {
  bersihkanTeksPdf,
  susunLampiranBkn,
  susunRingkasanArsip,
  type DataArsipTahunan,
} from "@/lib/arsip";

const LEBAR_A4 = 595.28;
const TINGGI_A4 = 841.89;
const MARGIN_X = 42;
const MARGIN_ATAS = 795;
const MARGIN_BAWAH = 54;
const LEBAR_KONTEN = LEBAR_A4 - MARGIN_X * 2;

const URUTAN_PERIODE: PeriodeSemua[] = [
  "Final",
  "Tahunan",
  "TW4",
  "TW3",
  "TW2",
  "TW1",
  ...[...PERIODE_BULANAN].reverse(),
];

function bungkusBaris(teks: string, font: PDFFont, ukuran: number, lebarMaks: number): string[] {
  const aman = bersihkanTeksPdf(teks).trim();
  if (!aman) return [];
  const hasil: string[] = [];

  for (const paragraf of aman.split(/\n+/)) {
    const p = paragraf.trim();
    if (!p) continue;
    let kini = "";
    for (const kata of p.split(/\s+/)) {
      const coba = kini ? `${kini} ${kata}` : kata;
      if (font.widthOfTextAtSize(coba, ukuran) <= lebarMaks) {
        kini = coba;
        continue;
      }
      if (kini) {
        hasil.push(kini);
        kini = "";
      }
      if (font.widthOfTextAtSize(kata, ukuran) <= lebarMaks) {
        kini = kata;
      } else {
        // Pecah token/URL sangat panjang per karakter supaya tidak melampaui lebar kertas.
        let potong = "";
        for (const ch of kata) {
          if (font.widthOfTextAtSize(potong + ch, ukuran) > lebarMaks && potong) {
            hasil.push(potong);
            potong = ch;
          } else {
            potong += ch;
          }
        }
        kini = potong;
      }
    }
    if (kini) hasil.push(kini);
  }
  return hasil;
}

class PenulisPdf {
  readonly halaman: PDFPage[] = [];
  private page!: PDFPage;
  y = MARGIN_ATAS;

  constructor(
    private readonly pdf: PDFDocument,
    readonly biasa: PDFFont,
    readonly tebal: PDFFont,
  ) {
    this.halamanBaru();
  }

  halamanBaru() {
    this.page = this.pdf.addPage([LEBAR_A4, TINGGI_A4]);
    this.halaman.push(this.page);
    this.y = MARGIN_ATAS;
  }

  pastikanRuang(tinggiButuh: number) {
    if (this.y - tinggiButuh < MARGIN_BAWAH) {
      this.halamanBaru();
    }
  }

  garisPemisah(jarakSetelah = 12) {
    this.pastikanRuang(14);
    this.page.drawLine({
      start: { x: MARGIN_X, y: this.y },
      end: { x: LEBAR_A4 - MARGIN_X, y: this.y },
      thickness: 0.7,
      color: rgb(0.84, 0.85, 0.87),
    });
    this.y -= jarakSetelah;
  }

  judulBagian(teks: string) {
    this.pastikanRuang(28);
    this.y -= 4;
    this.page.drawText(bersihkanTeksPdf(teks), {
      x: MARGIN_X,
      y: this.y,
      size: 12.5,
      font: this.tebal,
      color: rgb(0.11, 0.14, 0.19),
    });
    this.y -= 7;
    this.garisPemisah(11);
  }

  teksTerbungkus(
    teks: string,
    opsi: {
      font?: PDFFont;
      ukuran?: number;
      jarakBaris?: number;
      x?: number;
      lebar?: number;
      warna?: ReturnType<typeof rgb>;
      jarakSetelah?: number;
    } = {},
  ) {
    const font = opsi.font ?? this.biasa;
    const ukuran = opsi.ukuran ?? 9.5;
    const jarakBaris = opsi.jarakBaris ?? 13;
    const x = opsi.x ?? MARGIN_X;
    const lebar = opsi.lebar ?? LEBAR_A4 - MARGIN_X - x;
    const warna = opsi.warna ?? rgb(0.18, 0.21, 0.27);
    const baris = bungkusBaris(teks, font, ukuran, lebar);
    for (const b of baris) {
      this.pastikanRuang(jarakBaris + 2);
      this.page.drawText(b, { x, y: this.y, size: ukuran, font, color: warna });
      this.y -= jarakBaris;
    }
    if (opsi.jarakSetelah) this.y -= opsi.jarakSetelah;
  }
}

/** Dokumen arsip & laporan tahunan SKP siap unduh (ukuran A4). */
export async function buatArsipTahunanPdf(data: DataArsipTahunan): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Arsip & Laporan Tahunan SKP ${data.tahun}`);
  pdf.setAuthor("Jejak Kinerja");
  pdf.setSubject(`Arsip SKP Tahun ${data.tahun}`);

  const biasa = await pdf.embedFont(StandardFonts.Helvetica);
  const tebal = await pdf.embedFont(StandardFonts.HelveticaBold);
  const p = new PenulisPdf(pdf, biasa, tebal);
  const ringkas = susunRingkasanArsip(data);

  const hitam = rgb(0.11, 0.14, 0.19);
  const abu = rgb(0.4, 0.43, 0.49);
  const biru = rgb(0.11, 0.31, 0.65);

  // Header
  p.teksTerbungkus(`ARSIP & LAPORAN TAHUNAN SKP ${data.tahun}`, {
    font: tebal,
    ukuran: 16,
    jarakBaris: 20,
    warna: hitam,
  });
  const subJudul = [
    data.rencana ? `Rencana SKP Versi ${data.rencana.versi}` : "Belum ada Rencana SKP aktif",
    data.rencana?.periode_evaluasi ? `Evaluasi ${data.rencana.periode_evaluasi}` : null,
    `Dicetak ${data.tanggalCetak}`,
  ]
    .filter(Boolean)
    .join(" · ");
  p.teksTerbungkus(subJudul, { ukuran: 9.5, warna: abu, jarakSetelah: 6 });
  p.garisPemisah(14);

  // Ringkasan eksekutif
  p.teksTerbungkus(
    `Ringkasan Tahun ${data.tahun}: ${ringkas.totalRhk} RHK (${ringkas.totalUtama} Utama, ${ringkas.totalTambahan} Tambahan) · ${ringkas.totalLogKerja} Log Kegiatan · ${ringkas.totalMenungguRhk} Menunggu RHK · ${ringkas.totalRealisasi} Narasi Realisasi Tersimpan`,
    { font: tebal, ukuran: 9.5, warna: biru, jarakSetelah: 10 },
  );

  // Identitas pegawai (hanya kolom terisi)
  const barisProfil: [string, string][] = [];
  if (data.profil?.nama) barisProfil.push(["Nama Pegawai", data.profil.nama]);
  if (data.profil?.nip) barisProfil.push(["NIP", data.profil.nip]);
  if (data.profil?.jabatan) barisProfil.push(["Jabatan", data.profil.jabatan]);
  if (data.profil?.unit_kerja) barisProfil.push(["Unit Kerja", data.profil.unit_kerja]);
  if (data.profil?.instansi) barisProfil.push(["Instansi", data.profil.instansi]);
  if (data.rencana?.pejabat_penilai) barisProfil.push(["Pejabat Penilai", data.rencana.pejabat_penilai]);

  if (barisProfil.length > 0) {
    p.judulBagian("1. Identitas & Dokumen SKP");
    for (const [label, nilai] of barisProfil) {
      p.pastikanRuang(16);
      const yAwal = p.y;
      p.teksTerbungkus(label, { ukuran: 9, warna: abu, lebar: 115, jarakBaris: 12 });
      p.y = yAwal;
      p.teksTerbungkus(nilai, { x: MARGIN_X + 122, ukuran: 9.5, warna: hitam, jarakBaris: 12.5, jarakSetelah: 3 });
    }
    p.y -= 6;
  }

  // Ringkasan Capaian per RHK
  p.judulBagian(barisProfil.length > 0 ? "2. Ringkasan Capaian per RHK" : "1. Ringkasan Capaian per RHK");
  if (ringkas.perRhk.length === 0) {
    p.teksTerbungkus("Belum ada daftar RHK aktif untuk tahun ini.", { ukuran: 9.5, warna: abu, jarakSetelah: 10 });
  } else {
    for (const item of ringkas.perRhk) {
      p.pastikanRuang(42);
      p.teksTerbungkus(`[${item.rhk.code} · ${item.rhk.jenis}] ${item.rhk.short_title}`, {
        font: tebal,
        ukuran: 10,
        warna: hitam,
        jarakBaris: 13.5,
      });
      if (item.rhk.title && item.rhk.title !== item.rhk.short_title) {
        p.teksTerbungkus(item.rhk.title, { x: MARGIN_X + 10, ukuran: 8.8, warna: abu, jarakBaris: 12 });
      }
      const statTw = `TW1: ${item.perTw.TW1.jumlahLog} log | TW2: ${item.perTw.TW2.jumlahLog} log | TW3: ${item.perTw.TW3.jumlahLog} log | TW4: ${item.perTw.TW4.jumlahLog} log`;
      const satuan = item.rhk.default_satuan ? ` ${item.rhk.default_satuan}` : "";
      p.teksTerbungkus(
        `Total: ${item.jumlahLog} log (${item.totalKuantitas}${satuan}) · ${statTw}`,
        { x: MARGIN_X + 10, ukuran: 8.8, warna: biru, jarakBaris: 12, jarakSetelah: 6 },
      );
    }
  }

  // Narasi Realisasi Periodik
  const petaRhk = new Map(data.rhk.map((r) => [r.id, r]));
  const realisasiIsi = data.realisasi.filter(
    (r) => petaRhk.has(r.rhk_id) && r.teks.trim().length > 0,
  );
  p.judulBagian(barisProfil.length > 0 ? "3. Narasi Realisasi Periodik" : "2. Narasi Realisasi Periodik");
  if (realisasiIsi.length === 0) {
    p.teksTerbungkus("Belum ada narasi realisasi tersimpan untuk tahun ini.", {
      ukuran: 9.5,
      warna: abu,
      jarakSetelah: 10,
    });
  } else {
    for (const periode of URUTAN_PERIODE) {
      const daftarPeriode = realisasiIsi.filter((r) => r.periode === periode);
      if (daftarPeriode.length === 0) continue;
      p.teksTerbungkus(`Periode ${periode}`, {
        font: tebal,
        ukuran: 10,
        warna: biru,
        jarakSetelah: 3,
      });
      for (const r of daftarPeriode) {
        const metaRhk = petaRhk.get(r.rhk_id);
        const judulRhk = metaRhk ? `${metaRhk.code} - ${metaRhk.short_title}` : "RHK";
        p.pastikanRuang(28);
        p.teksTerbungkus(judulRhk, { font: tebal, ukuran: 9.2, warna: hitam, jarakBaris: 12 });
        p.teksTerbungkus(r.teks, { x: MARGIN_X + 10, ukuran: 9, warna: hitam, jarakBaris: 12.5, jarakSetelah: 6 });
      }
    }
  }

  // Rekap Log Harian Kronologis
  p.judulBagian(barisProfil.length > 0 ? "4. Rekap Log Harian Kronologis" : "3. Rekap Log Harian Kronologis");
  if (data.logs.length === 0) {
    p.teksTerbungkus("Belum ada catatan log harian pada tahun ini.", { ukuran: 9.5, warna: abu, jarakSetelah: 8 });
  } else {
    for (const l of data.logs) {
      p.pastikanRuang(34);
      const rhk = l.rhk_id ? petaRhk.get(l.rhk_id) : undefined;
      const kode = l.is_holiday ? "Hari Libur" : rhk ? rhk.code : l.menunggu_rhk ? "Menunggu RHK" : "-";
      const vol = l.is_holiday ? "" : l.kuantitas != null ? ` (${l.kuantitas}${l.satuan ? ` ${l.satuan}` : ""})` : "";
      p.teksTerbungkus(`${l.tanggal} [${kode}] ${l.nama_aktivitas}${vol}`, {
        font: tebal,
        ukuran: 9,
        warna: hitam,
        jarakBaris: 12,
      });
      if (!l.is_holiday && l.indikator_teks?.trim()) {
        p.teksTerbungkus(`Output SKP: ${l.indikator_teks.trim()}`, {
          x: MARGIN_X + 10,
          ukuran: 8.4,
          warna: abu,
          jarakBaris: 11,
        });
      }
      if (l.deskripsi?.trim()) {
        p.teksTerbungkus(l.deskripsi.trim(), {
          x: MARGIN_X + 10,
          ukuran: 8.6,
          warna: abu,
          jarakBaris: 11.5,
        });
      }
      const bukti = teksBukti(l, rhk?.link_bukti, data.profil?.folder_drive_utama);
      if (bukti) {
        p.teksTerbungkus(`Bukti: ${bukti}`, {
          x: MARGIN_X + 10,
          ukuran: 8.2,
          warna: biru,
          jarakBaris: 11,
        });
      }
      p.y -= 4;
    }
  }

  // Lampiran e-Kinerja BKN (khusus rencana portal BKN)
  if (data.rencana?.portal === "bkn") {
    const nomorLampiran = barisProfil.length > 0 ? 5 : 4;
    p.judulBagian(`${nomorLampiran}. Lampiran e-Kinerja BKN`);
    const kelompok = susunLampiranBkn(data);
    if (kelompok.length === 0) {
      p.teksTerbungkus("Belum ada data rencana aksi, bukti dukung, atau realisasi e-Kinerja BKN untuk tahun ini.", {
        ukuran: 9.5,
        warna: abu,
        jarakSetelah: 8,
      });
    } else {
      for (const k of kelompok) {
        p.pastikanRuang(48);
        p.teksTerbungkus(`[${k.rhk.code}] ${k.rhk.short_title || k.rhk.title}`, {
          font: tebal,
          ukuran: 10,
          warna: hitam,
          jarakBaris: 13.5,
        });
        p.teksTerbungkus(`Indikator: ${k.indikatorKunci || "-"} · Periode: ${k.periode}`, {
          x: MARGIN_X + 10,
          ukuran: 8.8,
          warna: biru,
          jarakBaris: 12,
          jarakSetelah: 3,
        });

        p.teksTerbungkus("Rencana Aksi:", {
          x: MARGIN_X + 10,
          font: tebal,
          ukuran: 8.8,
          warna: hitam,
          jarakBaris: 11.5,
        });
        if (k.rencanaAksi.length === 0) {
          p.teksTerbungkus("Belum ada rencana aksi.", {
            x: MARGIN_X + 18,
            ukuran: 8.6,
            warna: abu,
            jarakBaris: 11.5,
          });
        } else {
          k.rencanaAksi.forEach((ra, idx) => {
            const bagian = [`${idx + 1}. ${ra.deskripsi}`, `Target: ${ra.target || "-"}`];
            if (ra.is_trajectory !== null && ra.is_trajectory !== undefined) {
              bagian.push(`Trajectory: ${ra.is_trajectory ? "Ya" : "Tidak"}`);
            }
            if ((ra.target_angka !== null && ra.target_angka !== undefined) || ra.target_satuan) {
              const angka = ra.target_angka !== null && ra.target_angka !== undefined ? String(ra.target_angka) : "";
              const satuan = ra.target_satuan ?? "";
              bagian.push(`Target angka: ${`${angka} ${satuan}`.trim()}`);
            }
            p.teksTerbungkus(bagian.join(" | "), {
              x: MARGIN_X + 18,
              ukuran: 8.6,
              warna: hitam,
              jarakBaris: 11.5,
            });
          });
        }

        p.teksTerbungkus("Bukti Dukung:", {
          x: MARGIN_X + 10,
          font: tebal,
          ukuran: 8.8,
          warna: hitam,
          jarakBaris: 11.5,
        });
        if (k.buktiDukung.length === 0) {
          p.teksTerbungkus("Belum ada bukti dukung.", {
            x: MARGIN_X + 18,
            ukuran: 8.6,
            warna: abu,
            jarakBaris: 11.5,
          });
        } else {
          for (const bd of k.buktiDukung) {
            p.teksTerbungkus(`- ${bd.nama} — ${bd.url}`, {
              x: MARGIN_X + 18,
              ukuran: 8.5,
              warna: biru,
              jarakBaris: 11.5,
            });
          }
        }

        p.teksTerbungkus("Realisasi:", {
          x: MARGIN_X + 10,
          font: tebal,
          ukuran: 8.8,
          warna: hitam,
          jarakBaris: 11.5,
        });
        if (k.realisasi.length === 0) {
          p.teksTerbungkus("Belum ada realisasi.", {
            x: MARGIN_X + 18,
            ukuran: 8.6,
            warna: abu,
            jarakBaris: 11.5,
          });
        } else {
          for (const re of k.realisasi) {
            p.teksTerbungkus(re.teks || "-", {
              x: MARGIN_X + 18,
              ukuran: 8.6,
              warna: hitam,
              jarakBaris: 11.5,
            });
            p.teksTerbungkus(`Sumber Data: ${re.sumber_data?.trim() || "-"}`, {
              x: MARGIN_X + 18,
              ukuran: 8.4,
              warna: abu,
              jarakBaris: 11.5,
            });
          }
        }
        p.y -= 6;
      }
    }
  }

  // Footer nomor halaman di setiap halaman
  const totalHal = p.halaman.length;
  p.halaman.forEach((hal, idx) => {
    const kiriTeks = bersihkanTeksPdf(`Jejak Kinerja · Arsip SKP ${data.tahun} · Dicetak ${data.tanggalCetak}`);
    const kananTeks = `Halaman ${idx + 1} / ${totalHal}`;
    hal.drawText(kiriTeks, { x: MARGIN_X, y: 26, size: 8, font: biasa, color: abu });
    hal.drawText(kananTeks, {
      x: LEBAR_A4 - MARGIN_X - biasa.widthOfTextAtSize(kananTeks, 8),
      y: 26,
      size: 8,
      font: biasa,
      color: abu,
    });
  });

  // Pastikan LEBAR_KONTEN terpakai/konsisten jika diperlukan linter
  void LEBAR_KONTEN;

  return pdf.save();
}
