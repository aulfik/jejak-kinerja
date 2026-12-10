import { describe, expect, it } from "vitest";
import { adalahPotonganJudul, judulTampilRhk, normalisasiKode, saringRhk } from "../rencana";

describe("normalisasiKode", () => {
  it("mengganti penomoran bagian dokumen menjadi U-n / T-n dan memetakan peringatan", () => {
    const hasil = normalisasiKode({
      rhk: [
        { code: "A.1", jenis: "Utama" as const },
        { code: "A.2", jenis: "Utama" as const },
        { code: "B.1", jenis: "Tambahan" as const },
      ],
      peringatan: [
        { rhkCode: "A.2", pesan: "cek target" },
        { rhkCode: null, pesan: "umum" },
      ],
    });
    expect(hasil.rhk.map((r) => r.code)).toEqual(["U-1", "U-2", "T-1"]);
    expect(hasil.peringatan).toEqual([
      { rhkCode: "U-2", pesan: "cek target" },
      { rhkCode: null, pesan: "umum" },
    ]);
  });

  it("membiarkan kode yang sudah benar", () => {
    const hasil = normalisasiKode({
      rhk: [
        { code: "U-1", jenis: "Utama" as const },
        { code: "T-1", jenis: "Tambahan" as const },
      ],
      peringatan: [],
    });
    expect(hasil.rhk.map((r) => r.code)).toEqual(["U-1", "T-1"]);
  });
});

describe("saringRhk", () => {
  const contoh = [
    { code: "U-1", jenis: "Utama", title: "Pengajaran Mata Kuliah Hidrolika", short_title: "Mengajar" },
    { code: "U-2", jenis: "Utama", title: "Penelitian Jurnal Nasional", short_title: "Penelitian" },
    { code: "T-1", jenis: "Tambahan", title: "Panitia Akreditasi Fakultas", short_title: "Kepanitiaan", penugasan_dari: ["Dekan"] },
  ];

  it("menyaring jenis Semua, Utama, dan Tambahan dengan akurat", () => {
    expect(saringRhk(contoh, "", "semua")).toHaveLength(3);
    expect(saringRhk(contoh, "", "Utama").map((r) => r.code)).toEqual(["U-1", "U-2"]);
    expect(saringRhk(contoh, "", "Tambahan").map((r) => r.code)).toEqual(["T-1"]);
  });

  it("mencari kata kunci tidak peka huruf besar/kecil sekaligus memfilter jenis", () => {
    expect(saringRhk(contoh, "hidrolika", "semua").map((r) => r.code)).toEqual(["U-1"]);
    expect(saringRhk(contoh, "DEKAN", "Tambahan").map((r) => r.code)).toEqual(["T-1"]);
    expect(saringRhk(contoh, "dekan", "Utama")).toEqual([]);
  });
});

describe("adalahPotonganJudul & judulTampilRhk", () => {
  it("mendeteksi potongan tengah kata 60 karakter dari impor ekstensi dan menampilkan judul utuh satu kali", () => {
    const title = "Terlaksananya pembelajaran pada mata kuliah yang diampu sesuai RPS, kalender akademik, dan standar mutu pembelajaran";
    const shortTitle = title.slice(0, 60); // "... sesuai" -> "... sesu"
    expect(adalahPotonganJudul(title, shortTitle)).toBe(true);
    expect(judulTampilRhk(title, shortTitle)).toEqual({ utama: title, subjudul: null });

    const u3 = "Terlaksananya evaluasi hasil belajar mahasiswa secara objektif, transparan, dan tepat waktu (Penugasan dari Ketua Tim Jurusan)";
    expect(judulTampilRhk(u3, u3.slice(0, 60))).toEqual({ utama: u3, subjudul: null });

    const u4 = "Terlaksananya pembimbingan akademik dan/atau tugas akhir mahasiswa secara berkala untuk mendukung penyelesaian studi";
    expect(judulTampilRhk(u4, u4.slice(0, 60))).toEqual({ utama: u4, subjudul: null });
  });

  it("mendeteksi potongan 59 karakter yang jatuh tepat di spasi seperti kasus U-2", () => {
    const title = "Tersusunnya dan termutakhirkannya dokumen pembelajaran mata kuliah yang diampu (Penugasan dari Ketua Tim Jurusan Teknik Sipil)";
    const shortTitle = "Tersusunnya dan termutakhirkannya dokumen pembelajaran mata";
    expect(adalahPotonganJudul(title, shortTitle)).toBe(true);
    expect(judulTampilRhk(title, shortTitle)).toEqual({ utama: title, subjudul: null });
  });

  it("tetap menampilkan dua baris bila short_title merupakan ringkasan terpisah atau frasa awal pendek", () => {
    const t1 = "Terlaksananya pembelajaran pada mata kuliah yang diampu sesuai RPS";
    expect(adalahPotonganJudul(t1, "Pembelajaran Mata Kuliah")).toBe(false);
    expect(judulTampilRhk(t1, "Pembelajaran Mata Kuliah")).toEqual({
      utama: "Pembelajaran Mata Kuliah",
      subjudul: t1,
    });

    const t2 = "Pengajaran mata kuliah semester gasal sesuai kalender akademik";
    expect(adalahPotonganJudul(t2, "Pengajaran")).toBe(false);
    expect(judulTampilRhk(t2, "Pengajaran")).toEqual({
      utama: "Pengajaran",
      subjudul: t2,
    });
  });

  it("tidak menduplikasi saat title sama persis dengan short_title", () => {
    const sama = "Menyusun dokumen RPS";
    expect(adalahPotonganJudul(sama, sama)).toBe(true);
    expect(judulTampilRhk(sama, sama)).toEqual({ utama: sama, subjudul: null });
  });
});
