import { describe, expect, it } from "vitest";
import {
  ekstrakAngkaDanSatuanNarasi,
  ekstrakSumberDataNarasi,
  periksaAturanNarasi,
  periksaNarasiRealisasi,
  rapikanItem,
  ringkasHitungan,
} from "../narasi";

describe("ringkasHitungan", () => {
  it("menjumlah kuantitas dan log per satuan", () => {
    const teks = ringkasHitungan([
      { kuantitas: 1, satuan: "Sesi" },
      { kuantitas: 2, satuan: "Sesi" },
      { kuantitas: 1, satuan: "Sertifikat" },
      { kuantitas: null, satuan: null },
    ]);
    expect(teks).toBe("4 log; per satuan: 3 Sesi (2 log), 1 Sertifikat (1 log), 1 tanpa satuan (1 log)");
  });

  it("tanpa log", () => {
    expect(ringkasHitungan([])).toBe("0 log; per satuan: -");
  });
});

describe("rapikanItem", () => {
  const dasar = { narasi: "", peringatan: [] as string[], kekurangan: [] as string[] };

  it("memindah bagian 'belum jatuh tempo' dari narasi ke peringatan", () => {
    const hasil = rapikanItem({
      ...dasar,
      narasi:
        "Termutakhirkan LKPS melalui 1 rapat; SK Penugasan tersedia; Laporan Kegiatan informatif: belum jatuh tempo; Sumber data: SK Dekan, Notula Rapat;",
    });
    expect(hasil.narasi).toBe(
      "Termutakhirkan LKPS melalui 1 rapat; SK Penugasan tersedia; Sumber data: SK Dekan, Notula Rapat;",
    );
    expect(hasil.peringatan).toEqual([
      "informatif: belum jatuh tempo — Laporan Kegiatan informatif: belum jatuh tempo",
    ]);
  });

  it("tidak menggandakan peringatan yang sudah ada", () => {
    const hasil = rapikanItem({
      ...dasar,
      narasi: "Hasil A; Laporan Kegiatan belum jatuh tempo; Sumber data: X;",
      peringatan: ["informatif: belum jatuh tempo — Laporan Kegiatan"],
    });
    expect(hasil.narasi).toBe("Hasil A; Sumber data: X;");
    expect(hasil.peringatan).toHaveLength(1);
  });

  it("membuang kalimat 'tidak ada kekurangan'", () => {
    const hasil = rapikanItem({
      ...dasar,
      narasi: "Hasil A; Sumber data: X;",
      kekurangan: ["Tidak ada kekurangan kinerja pada RHK ini.", "RPS belum ada bukti"],
    });
    expect(hasil.kekurangan).toEqual(["RPS belum ada bukti"]);
  });

  it("menghapus simbol pembuka di peringatan dan kekurangan", () => {
    const hasil = rapikanItem({
      ...dasar,
      narasi: "Hasil A; Sumber data: X;",
      peringatan: [">>> informatif: periode sudah berakhir", "⚠ cek nomor SK"],
      kekurangan: [">>> Sertifikat baru 3 dari 24 kegiatan"],
    });
    expect(hasil.peringatan).toEqual(["informatif: periode sudah berakhir", "cek nomor SK"]);
    expect(hasil.kekurangan).toEqual(["Sertifikat baru 3 dari 24 kegiatan"]);
  });

  it("narasi tanpa masalah tidak berubah", () => {
    const item = { ...dasar, narasi: "Terlaksana 54 pertemuan; Sumber data: Presensi;" };
    expect(rapikanItem(item)).toEqual(item);
  });

  it("memaksa kondisi perlu bukti saat narasi memuat ⚠ dan menyelaraskan rhkCode", () => {
    const hasil = rapikanItem(
      { ...dasar, rhkCode: "U-99", kondisi: "terisi" as const, narasi: "Terlaksana 1 kegiatan; Sumber data: ⚠ menunggu konfirmasi bukti;" },
      "U-1",
    );
    expect(hasil.rhkCode).toBe("U-1");
    expect(hasil.kondisi).toBe("perlu bukti");
  });
});

describe("periksaNarasiRealisasi", () => {
  it("mendeteksi narasi kosong, istilah penilaian, boilerplate, dan URL", () => {
    expect(periksaNarasiRealisasi({ narasi: "" }, { rhkCode: "U-1", jumlahLog: 2 })).toContain("narasi kosong");
    expect(periksaNarasiRealisasi({ narasi: "Capaian Sangat Baik sekali" }, { rhkCode: "U-1", jumlahLog: 1 })).toContain("penilaian");
    expect(periksaNarasiRealisasi({ narasi: "Kuliah sesuai RPS dan kalender akademik." }, { rhkCode: "U-1", jumlahLog: 1 })).toContain("template");
    expect(periksaNarasiRealisasi({ narasi: "Bukti di https://drive.google.com/abc" }, { rhkCode: "U-1", jumlahLog: 1 })).toContain("tautan URL");
    expect(periksaNarasiRealisasi({ narasi: "Terlaksana 12 pertemuan kuliah; Sumber data: Presensi;" }, { rhkCode: "U-1", jumlahLog: 12 })).toBeNull();
  });
});

describe("ekstrakSumberDataNarasi", () => {
  it("mengekstrak daftar bukti dari segmen Sumber data dan membuang placeholder", () => {
    expect(
      ekstrakSumberDataNarasi("Terlaksana 12 SKS perkuliahan; Sumber data: BAP Perkuliahan, Presensi.xlsx, BAP Perkuliahan;"),
    ).toEqual(["BAP Perkuliahan", "Presensi.xlsx"]);
    expect(
      ekstrakSumberDataNarasi("Terlaksana 1 kegiatan; Sumber data: ⚠ menunggu konfirmasi bukti;"),
    ).toEqual([]);
  });
});

describe("ekstrakAngkaDanSatuanNarasi", () => {
  it("menangkap angka dan satuan dari narasi", () => {
    expect(ekstrakAngkaDanSatuanNarasi("Terlaksana 12 SKS (28 pertemuan) dengan capaian 100%.")).toEqual([
      { nilai: 12, satuan: "SKS" },
      { nilai: 28, satuan: "pertemuan" },
      { nilai: 100, satuan: "%" },
    ]);
  });
});

describe("periksaAturanNarasi", () => {
  it("mendeteksi pelanggaran aturan narasi secara terstruktur", () => {
    const temuan = periksaAturanNarasi(
      "Capaian Sangat Baik sesuai RPS dan kalender akademik; lihat https://drive.google.com/a; ⚠ belum lengkap.",
    );
    expect(temuan.map((t) => t.kode)).toEqual([
      "tanda_peringatan",
      "penilaian_terlarang",
      "url",
      "boilerplate",
    ]);
    expect(periksaAturanNarasi("Terlaksana 4 dokumen laporan; Sumber data: Laporan.pdf;")).toEqual([]);
  });
});
