import { describe, expect, it, vi } from "vitest";
import { PDFDocument } from "pdf-lib";
import {
  bersihkanTeksPdf,
  susunLampiranBkn,
  susunRingkasanArsip,
  type DataArsipTahunan,
} from "@/lib/arsip";

vi.mock("server-only", () => ({}));
const { buatArsipTahunanPdf } = await import("@/lib/arsip-pdf");

const CONTOH_DATA: DataArsipTahunan = {
  tahun: 2026,
  tanggalCetak: "2026-12-31",
  profil: {
    nama: "Budi Santoso, M.Si.",
    nip: "198501012010121001",
    jabatan: "Lektor",
    unit_kerja: "Jurusan Contoh",
    instansi: "Universitas Nusantara",
    folder_drive_utama: "https://drive.google.com/drive/folders/contoh",
  },
  rencana: {
    tahun: 2026,
    versi: 2,
    periode_evaluasi: "triwulanan",
    periode: "1 Januari - 31 Desember 2026",
    pejabat_penilai: "Dekan Contoh",
  },
  rhk: [
    {
      id: "r1",
      code: "U-1",
      jenis: "Utama",
      short_title: "Pembelajaran Mata Kuliah",
      title: "Terlaksananya pembelajaran mata kuliah Pengantar Statistika",
      default_satuan: "Pertemuan",
      link_bukti: null,
    },
    {
      id: "r2",
      code: "T-1",
      jenis: "Tambahan",
      short_title: "Panitia Seminar Nasional",
      title: "Terlaksananya tugas kepanitiaan seminar ilmiah",
      default_satuan: "Kegiatan",
      link_bukti: null,
    },
  ],
  logs: [
    {
      id: "l1",
      tanggal: "2026-02-10",
      rhk_id: "r1",
      nama_aktivitas: "Mengajar Pengantar Statistika kelas A",
      deskripsi: "Pertemuan ke-1 membahas konsep peluang dasar",
      kuantitas: 2,
      satuan: "Pertemuan",
      dokumen_pendukung: ["Presensi", "BAP"],
      is_holiday: false,
      menunggu_rhk: false,
    },
    {
      id: "l2",
      tanggal: "2026-08-17",
      rhk_id: null,
      nama_aktivitas: "Hari Kemerdekaan RI",
      deskripsi: null,
      kuantitas: null,
      satuan: null,
      is_holiday: true,
      menunggu_rhk: false,
    },
    {
      id: "l3",
      tanggal: "2026-09-05",
      rhk_id: null,
      nama_aktivitas: "Rapat persiapan akreditasi prodi",
      deskripsi: "Membahas borang evaluasi diri",
      kuantitas: 1,
      satuan: "Kegiatan",
      is_holiday: false,
      menunggu_rhk: true,
    },
  ],
  realisasi: [
    {
      rhk_id: "r1",
      periode: "TW1",
      teks: "Terlaksana 2 pertemuan perkuliahan Pengantar Statistika; Sumber data: Presensi dan BAP;",
    },
    {
      rhk_id: "r1",
      periode: "Tahunan",
      teks: "Terlaksana seluruh pertemuan perkuliahan tahun 2026 sesuai RPS; Sumber data: Presensi dan BAP;",
    },
  ],
};

describe("arsip & laporan tahunan", () => {
  it("membersihkan tanda baca Unicode agar aman untuk font PDF WinAnsi", () => {
    expect(bersihkanTeksPdf("TW1–TW4 • “Hasil” → ≥ 10…")).toBe('TW1-TW4 * "Hasil" -> >= 10...');
  });

  it("menyusun ringkasan per RHK, triwulan, hari libur, dan menunggu RHK", () => {
    const r = susunRingkasanArsip(CONTOH_DATA);
    expect(r.totalRhk).toBe(2);
    expect(r.totalUtama).toBe(1);
    expect(r.totalTambahan).toBe(1);
    expect(r.totalLogKerja).toBe(2);
    expect(r.totalHariLibur).toBe(1);
    expect(r.totalMenungguRhk).toBe(1);
    expect(r.totalRealisasi).toBe(2);
    expect(r.perRhk[0]).toMatchObject({
      jumlahLog: 1,
      totalKuantitas: 2,
      realisasiTerakhir: { periode: "Tahunan" },
    });
    expect(r.perRhk[0].perTw.TW1).toEqual({ jumlahLog: 1, kuantitas: 2 });
  });

  it("mengecualikan log terjadwal dan memakai default kuantitas 1 bila null (REAUDIT-28)", () => {
    const r = susunRingkasanArsip(
      {
        ...CONTOH_DATA,
        logs: [
          {
            id: "l-null",
            tanggal: "2026-02-01",
            rhk_id: "r1",
            nama_aktivitas: "Log tanpa kuantitas",
            deskripsi: "Kegiatan kerja valid tanpa kolom kuantitas.",
            kuantitas: null,
            satuan: "Kegiatan",
            dokumen_pendukung: [],
            is_holiday: false,
            menunggu_rhk: false,
          },
          {
            id: "l-jadwal",
            tanggal: "2026-12-30",
            rhk_id: "r1",
            nama_aktivitas: "Log terjadwal masa depan",
            deskripsi: "Rencana kegiatan di masa depan.",
            kuantitas: 5,
            satuan: "Kegiatan",
            dokumen_pendukung: [],
            is_holiday: false,
            menunggu_rhk: false,
          },
        ],
      },
      "2026-12-25",
    );
    expect(r.totalLogKerja).toBe(1);
    expect(r.perRhk[0].jumlahLog).toBe(1);
    expect(r.perRhk[0].totalKuantitas).toBe(1);
  });

  it("menghasilkan PDF valid meski profil kosong dan mendukung multi-halaman untuk banyak log", async () => {
    const pdfSingkat = await buatArsipTahunanPdf({
      ...CONTOH_DATA,
      profil: { nama: null, nip: null, jabatan: null, unit_kerja: null, instansi: null },
    });
    expect(Buffer.from(pdfSingkat.slice(0, 5)).toString("ascii")).toBe("%PDF-");

    const banyakLog = Array.from({ length: 45 }, (_, idx) => ({
      id: `log-${idx}`,
      tanggal: `2026-04-${String((idx % 28) + 1).padStart(2, "0")}`,
      rhk_id: "r1",
      nama_aktivitas: `Perkuliahan Pengantar Statistika sesi ke-${idx + 1}`,
      deskripsi: "Tersampaikan materi dan evaluasi latihan terstruktur bersama mahasiswa kelas reguler sepanjang pertemuan.",
      kuantitas: 1,
      satuan: "Pertemuan",
      dokumen_pendukung: ["Presensi kelas", "Berita Acara Perkuliahan"],
      is_holiday: false,
      menunggu_rhk: false,
    }));

    const pdfPanjang = await buatArsipTahunanPdf({ ...CONTOH_DATA, logs: banyakLog });
    expect(Buffer.from(pdfPanjang.slice(0, 5)).toString("ascii")).toBe("%PDF-");
    // Muat ulang lewat pdf-lib untuk memverifikasi struktur PDF valid & multi-halaman.
    const dokumen = await PDFDocument.load(pdfPanjang);
    expect(dokumen.getPageCount()).toBeGreaterThan(1);
  });

  it("mengabaikan realisasi yatim dari versi RHK lama dalam ringkasan arsip", () => {
    const r = susunRingkasanArsip({
      ...CONTOH_DATA,
      realisasi: [
        ...CONTOH_DATA.realisasi,
        {
          rhk_id: "rhk-lama-arsip",
          periode: "TW1",
          teks: "Realisasi lama yang tidak boleh ikut dihitung.",
          updated_at: "2026-03-31T00:00:00Z",
        },
      ],
    });
    expect(r.totalRealisasi).toBe(
      CONTOH_DATA.realisasi.filter((x) => x.teks.trim().length > 0).length,
    );
  });

  it("menyusun lampiran e-Kinerja BKN terurut dan mencetak PDF BKN yang valid", async () => {
    const dataBkn: DataArsipTahunan = {
      ...CONTOH_DATA,
      rencana: { ...CONTOH_DATA.rencana!, portal: "bkn", periode_evaluasi: "bulanan" },
      realisasi: [
        {
          rhk_id: "r1",
          indikator_kunci: "ind-1",
          periode: "B07",
          teks: "12 laporan Juli",
          sumber_data: "SIMPEG",
        },
        {
          rhk_id: "r1",
          indikator_kunci: "",
          periode: "B01",
          teks: "1 laporan Januari",
          sumber_data: "Presensi",
        },
      ],
      rencanaAksi: [
        {
          rhk_id: "r1",
          indikator_kunci: "ind-1",
          periode: "B07",
          tahun: 2026,
          urutan: 2,
          deskripsi: "Verifikasi rekap",
          target: "1 Rekap",
          is_trajectory: true,
          target_angka: 100,
          target_satuan: "%",
        },
        {
          rhk_id: "r1",
          indikator_kunci: "ind-1",
          periode: "B07",
          tahun: 2026,
          urutan: 1,
          deskripsi: "Kumpulkan data",
          target: "1 Dataset",
          is_trajectory: false,
          target_angka: null,
          target_satuan: null,
        },
      ],
      buktiDukung: [
        {
          rhk_id: "r1",
          indikator_kunci: "ind-1",
          periode: "B07",
          tahun: 2026,
          nama: "Rekap Juli",
          url: "https://drive.google.com/file/d/juli",
        },
      ],
    };

    const kelompok = susunLampiranBkn(dataBkn);
    expect(kelompok).toHaveLength(2);
    expect(kelompok[0]).toMatchObject({ indikatorKunci: "", periode: "B01" });
    expect(kelompok[1]).toMatchObject({ indikatorKunci: "ind-1", periode: "B07" });
    expect(kelompok[1].rencanaAksi.map((x) => x.urutan)).toEqual([1, 2]);
    expect(kelompok[1].buktiDukung).toHaveLength(1);
    expect(kelompok[1].realisasi[0].sumber_data).toBe("SIMPEG");

    const pdfBytes = await buatArsipTahunanPdf(dataBkn);
    expect(Buffer.from(pdfBytes.slice(0, 5)).toString("ascii")).toBe("%PDF-");
    const doc = await PDFDocument.load(pdfBytes);
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(1);
  });
});
