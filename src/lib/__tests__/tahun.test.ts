import { describe, expect, it } from "vitest";
import { pilihTahun, tujuanAman } from "../tahun";

describe("pilihTahun", () => {
  it("tahun berjalan bila Rencana SKP-nya ada", () => {
    expect(pilihTahun({ denganRencana: [2026, 2027], hariIni: "2027-02-01" }).tahun).toBe(2027);
  });
  it("awal Januari tanpa Rencana tahun baru: tetap tahun lalu", () => {
    const k = pilihTahun({ denganRencana: [2026], hariIni: "2027-01-05" });
    expect(k.tahun).toBe(2026);
    // Tahun berjalan tetap bisa dipilih (untuk melihat log menunggu RHK).
    expect(k.pilihan).toEqual([2027, 2026]);
  });
  it("cookie yang sah menang; cookie asing diabaikan", () => {
    expect(pilihTahun({ cookie: "2026", denganRencana: [2026, 2027], hariIni: "2027-01-20" }).tahun).toBe(2026);
    expect(pilihTahun({ cookie: "2019", denganRencana: [2026, 2027], hariIni: "2027-01-20" }).tahun).toBe(2027);
    expect(pilihTahun({ cookie: "abc", denganRencana: [2026], hariIni: "2026-05-01" }).tahun).toBe(2026);
    expect(pilihTahun({ cookie: "2027", denganRencana: [2026], hariIni: "2027-01-05" }).tahun).toBe(2027);
  });
  it("pengguna baru tanpa Rencana SKP: tahun berjalan", () => {
    expect(pilihTahun({ denganRencana: [], hariIni: "2026-11-10" })).toEqual({ tahun: 2026, denganRencana: [], pilihan: [2026] });
  });
});

describe("tujuanAman", () => {
  const origin = "https://jejakkinerja.id";

  it("mengizinkan jalur internal beserta query", () => {
    expect(tujuanAman("/log?tw=TW4", origin).href).toBe("https://jejakkinerja.id/log?tw=TW4");
  });

  it("menolak open redirect lewat double slash, backslash, URL eksternal, dan karakter kontrol", () => {
    for (const buruk of [
      "//evil.com",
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
