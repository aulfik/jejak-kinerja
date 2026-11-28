import { describe, expect, it } from "vitest";
import { rapikanOnboarding, susunDaftarMulai } from "../onboarding";

const dasar = { adaRencana: false, jumlahLog: 0, pernahSalin: false, adaRealisasi: false, status: {} };

describe("susunDaftarMulai", () => {
  it("pengguna baru: empat langkah belum selesai", () => {
    const l = susunDaftarMulai(dasar)!;
    expect(l.map((x) => x.kunci)).toEqual(["rencana", "catat", "salin", "realisasi"]);
    expect(l.every((x) => !x.selesai)).toBe(true);
  });
  it("progres dari data", () => {
    const l = susunDaftarMulai({ ...dasar, adaRencana: true, jumlahLog: 3 })!;
    expect(l.filter((x) => x.selesai).map((x) => x.kunci)).toEqual(["rencana", "catat"]);
  });
  it("semua selesai atau ditutup → tidak tampil", () => {
    expect(susunDaftarMulai({ adaRencana: true, jumlahLog: 1, pernahSalin: true, adaRealisasi: true, status: {} })).toBeNull();
    expect(susunDaftarMulai({ ...dasar, status: { daftar_tutup: true } })).toBeNull();
  });
});

describe("rapikanOnboarding", () => {
  it("hanya kunci dikenal bernilai true", () => {
    expect(rapikanOnboarding({ tur: true, "kiat:log": false, asing: true, salin: "ya" })).toEqual({ tur: true });
    expect(rapikanOnboarding(null)).toEqual({});
  });
});
