import { describe, expect, it } from "vitest";
import { pilihTahun, tujuanAman, tujuanSetelahPindahTahun } from "../tahun";

describe("pilihTahun", () => {
  it("tahun berjalan bila Rencana SKP-nya ada", () => {
    expect(pilihTahun({ denganRencana: [2026, 2027], hariIni: "2027-02-01" }).tahun).toBe(2027);
  });

  it("awal Januari tanpa Rencana tahun baru: tetap tahun lalu", () => {
    const k = pilihTahun({ denganRencana: [2026], hariIni: "2027-01-05" });
    expect(k.tahun).toBe(2026);
    // Tahun berjalan tetap masuk pilihan utama (untuk melihat log menunggu RHK).
    expect(k.pilihan).toEqual([2027, 2026]);
    expect(k.pilihanTambahan).toEqual([2028]);
  });

  it("tahun yang hanya memiliki log tetap masuk pilihan dan dapat dipilih lewat cookie", () => {
    const k = pilihTahun({
      cookie: "2025",
      denganRencana: [2026],
      denganLog: [2025, 2026],
      hariIni: "2026-12-13",
    });
    expect(k.tahun).toBe(2025);
    expect(k.denganLog).toEqual([2026, 2025]);
    expect(k.pilihan).toEqual([2026, 2025]);
    expect(k.pilihanTambahan).toEqual([2027]);
  });

  it("cookie yang sah (termasuk tahun tambahan terdekat) menang; cookie asing diabaikan", () => {
    expect(pilihTahun({ cookie: "2026", denganRencana: [2026, 2027], hariIni: "2027-01-20" }).tahun).toBe(2026);
    expect(pilihTahun({ cookie: "2019", denganRencana: [2026, 2027], hariIni: "2027-01-20" }).tahun).toBe(2027);
    expect(pilihTahun({ cookie: "abc", denganRencana: [2026], hariIni: "2026-05-01" }).tahun).toBe(2026);
    expect(pilihTahun({ cookie: "2027", denganRencana: [2026], hariIni: "2027-01-05" }).tahun).toBe(2027);
    expect(pilihTahun({ cookie: "2025", denganRencana: [2026], hariIni: "2026-12-13" }).tahun).toBe(2025);
  });

  it("pengguna baru tanpa Rencana SKP: tahun berjalan beserta opsi tahun terdekat", () => {
    expect(pilihTahun({ denganRencana: [], hariIni: "2026-11-10" })).toEqual({
      tahun: 2026,
      denganRencana: [],
      denganLog: [],
      pilihan: [2026],
      pilihanTambahan: [2027, 2025],
    });
  });
});

describe("tujuanSetelahPindahTahun", () => {
  it("menghapus parameter bulan dan tanggal di kalender /log tetapi mempertahankan tampilan=kalender", () => {
    expect(tujuanSetelahPindahTahun("/log", "?tampilan=kalender&bulan=2026-12&tanggal=2026-12-14", 2025)).toEqual({
      tujuan: "/log?tampilan=kalender",
      perluReplace: true,
    });
  });

  it("mempertahankan query tw di /log dan periode di /realisasi (Opsi 2A)", () => {
    expect(tujuanSetelahPindahTahun("/log", "?tw=TW2", 2025)).toEqual({
      tujuan: "/log?tw=TW2",
      perluReplace: false,
    });
    expect(tujuanSetelahPindahTahun("/realisasi", "?periode=TW2", 2025)).toEqual({
      tujuan: "/realisasi?periode=TW2",
      perluReplace: false,
    });
  });

  it("memperbarui query tahun pada /log/petakan", () => {
    expect(tujuanSetelahPindahTahun("/log/petakan", "?tahun=2026", 2025)).toEqual({
      tujuan: "/log/petakan?tahun=2025",
      perluReplace: true,
    });
  });
});

describe("tujuanAman", () => {
  const origin = "https://jejakkinerja.id";

  it("mengizinkan jalur internal beserta query", () => {
    expect(tujuanAman("/log?tw=TW4", origin).href).toBe("https://jejakkinerja.id/log?tw=TW4");
    expect(tujuanAman("/log?x=1", origin).href).toBe("https://jejakkinerja.id/log?x=1");
  });

  it("menolak open redirect lewat double slash, dot-segment, backslash, URL eksternal, dan karakter kontrol", () => {
    for (const buruk of [
      "//evil.com",
      "/.//evil.example/phish",
      "/..//evil.example/phish",
      "/a/..//evil.example/phish",
      "/\t/evil.com",
      "/\n/evil.com",
      "/\r/evil.com",
      "/\\evil.com",
      "https://evil.com",
    ]) {
      expect(tujuanAman(buruk, origin).href).toBe("https://jejakkinerja.id/");
    }
  });
});
