import { describe, expect, it } from "vitest";
import {
  periksaRealisasiBknUntukUlang,
  SkemaItemRealisasiBkn,
  validasiItemRealisasiBkn,
} from "../realisasi-bkn-validasi";

describe("validasiItemRealisasiBkn", () => {
  it("membuang tautan bukti dukung yang tidak muncul persis di daftar tautan sah", () => {
    const hasil = validasiItemRealisasiBkn(
      {
        rhkCode: "U-1",
        indikatorKunci: "ind-1",
        realisasi: "14 laporan bulanan",
        sumberData: "Rekap SIMPEG",
        kandidatBuktiDukung: [
          { nama: "Laporan Asli", url: "https://drive.google.com/file/d/asli", logId: "log-1" },
          { nama: "Tautan Karangan", url: "https://drive.google.com/file/d/halusinasi", logId: null },
        ],
        kondisi: "terisi",
        jejak: "14 log",
        peringatan: [],
        kekurangan: [],
      },
      {
        tautanSah: ["https://drive.google.com/file/d/asli"],
        rhkCode: "U-1",
        indikatorKunci: "ind-1",
      },
    );

    expect(hasil.tautanDibuang).toEqual(["https://drive.google.com/file/d/halusinasi"]);
    expect(hasil.item.kandidatBuktiDukung).toEqual([
      { nama: "Laporan Asli", url: "https://drive.google.com/file/d/asli", logId: "log-1" },
    ]);
    expect(hasil.item.peringatan.some((p) => p.includes("Dibuang 1 tautan"))).toBe(true);
    expect(hasil.kritis).toEqual([]);
  });

  it("menandai kritis dan menurunkan kondisi bila realisasi melebihi 45 karakter", () => {
    const terlaluPanjang = "Capaian 14 laporan bulanan telah diselesaikan lengkap";
    expect(terlaluPanjang.length).toBeGreaterThan(45);

    const hasil = validasiItemRealisasiBkn(
      {
        rhkCode: "U-2",
        indikatorKunci: "ind-2",
        realisasi: terlaluPanjang,
        sumberData: "Laporan SIMPEG",
        kandidatBuktiDukung: [],
        kondisi: "terisi",
        jejak: "14 log",
        peringatan: [],
        kekurangan: [],
      },
      { tautanSah: [] },
    );

    expect(hasil.kritis.length).toBeGreaterThan(0);
    expect(hasil.kritis[0]).toContain("45 karakter");
    expect(hasil.item.kondisi).toBe("perlu bukti");
  });

  it("memberi peringatan bila realisasi memuat kata 'berdasarkan' atau baris baru", () => {
    const hasil = validasiItemRealisasiBkn(
      {
        rhkCode: "U-1",
        indikatorKunci: "",
        realisasi: "10 laporan\nberdasarkan SIMPEG",
        sumberData: "SIMPEG",
        kandidatBuktiDukung: [],
        kondisi: "terisi",
        jejak: "10 log",
        peringatan: [],
        kekurangan: [],
      },
      { tautanSah: [] },
    );

    expect(hasil.item.peringatan.some((p) => p.includes("baris baru"))).toBe(true);
    expect(hasil.item.peringatan.some((p) => p.includes("berdasarkan"))).toBe(true);
  });

  it("memenuhi skema Zod SkemaItemRealisasiBkn", () => {
    const parsed = SkemaItemRealisasiBkn.safeParse({
      rhkCode: "U-1",
      indikatorKunci: "ind-1",
      realisasi: "100% (8 kegiatan)",
      sumberData: "Laporan dan presensi",
      kandidatBuktiDukung: [{ nama: "Bukti 1", url: "https://example.com/1", logId: null }],
      kondisi: "terisi",
      jejak: "8 log",
      peringatan: [],
      kekurangan: [],
    });
    expect(parsed.success).toBe(true);
  });
});

describe("periksaRealisasiBknUntukUlang", () => {
  it("mengembalikan null saat valid dan pesan saat melanggar batas BKN", () => {
    expect(
      periksaRealisasiBknUntukUlang(
        {
          rhkCode: "U-1",
          indikatorKunci: "",
          realisasi: "8 kegiatan selesai",
          sumberData: "Rekap",
          kandidatBuktiDukung: [],
          kondisi: "terisi",
          jejak: "8 log",
          peringatan: [],
          kekurangan: [],
        },
        { rhkCode: "U-1", jumlahLog: 8 },
      ),
    ).toBeNull();

    const kosong = periksaRealisasiBknUntukUlang(
      {
        rhkCode: "U-1",
        indikatorKunci: "",
        realisasi: "",
        sumberData: "",
        kandidatBuktiDukung: [],
        kondisi: "dikosongkan",
        jejak: "",
        peringatan: [],
        kekurangan: [],
      },
      { rhkCode: "U-1", jumlahLog: 3 },
    );
    expect(kosong).toContain("kosong");

    const panjang = periksaRealisasiBknUntukUlang(
      {
        rhkCode: "U-1",
        indikatorKunci: "",
        realisasi: "x".repeat(46),
        sumberData: "y".repeat(256),
        kandidatBuktiDukung: [],
        kondisi: "terisi",
        jejak: "",
        peringatan: [],
        kekurangan: [],
      },
      { rhkCode: "U-1", jumlahLog: 1 },
    );
    expect(panjang).toContain("45 karakter");
    expect(panjang).toContain("255 karakter");
  });
});
