import { describe, expect, it } from "vitest";
import { terbilang, terbilangRupiah } from "../terbilang";

describe("terbilang", () => {
  it("angka dasar dan belasan", () => {
    expect(terbilang(0)).toBe("nol");
    expect(terbilang(11)).toBe("sebelas");
    expect(terbilang(15)).toBe("lima belas");
    expect(terbilang(100)).toBe("seratus");
    expect(terbilang(1000)).toBe("seribu");
  });
  it("harga paket", () => {
    expect(terbilang(49_000)).toBe("empat puluh sembilan ribu");
    expect(terbilang(99_000)).toBe("sembilan puluh sembilan ribu");
    expect(terbilang(199_000)).toBe("seratus sembilan puluh sembilan ribu");
    expect(terbilang(1_250_500)).toBe("satu juta dua ratus lima puluh ribu lima ratus");
  });
  it("rupiah berhuruf kapital di awal", () => {
    expect(terbilangRupiah(49_000)).toBe("Empat puluh sembilan ribu rupiah");
  });
  it("menangani NaN dan Infinity dengan aman tanpa stack overflow", () => {
    expect(terbilang(Number.NaN)).toBe("nol");
    expect(terbilang(Number.POSITIVE_INFINITY)).toBe("nol");
    expect(terbilang(Number.NEGATIVE_INFINITY)).toBe("nol");
  });
});
