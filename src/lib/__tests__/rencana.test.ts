import { describe, expect, it } from "vitest";
import { normalisasiKode, saringRhk } from "../rencana";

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
