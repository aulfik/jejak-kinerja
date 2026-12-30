import { describe, expect, it } from "vitest";
import {
  daftarPeriodeUntukEvaluasi,
  hariIniJakarta,
  isTerjadwal,
  labelPeriode,
  PERIODE,
  PERIODE_BULANAN,
  PERIODE_SEMUA,
  periodeBerjalan,
  rentangPeriode,
  triwulanDari,
} from "../periode";

describe("triwulanDari", () => {
  it("memetakan bulan ke triwulan", () => {
    expect(triwulanDari("2026-01-01")).toBe("TW1");
    expect(triwulanDari("2026-03-31")).toBe("TW1");
    expect(triwulanDari("2026-04-01")).toBe("TW2");
    expect(triwulanDari("2026-09-30")).toBe("TW3");
    expect(triwulanDari("2026-12-31")).toBe("TW4");
  });

  it("menolak tanggal tidak valid", () => {
    expect(() => triwulanDari("2026-13-01")).toThrow();
  });
});

describe("rentangPeriode", () => {
  it("menghitung akhir bulan dengan benar, termasuk tahun kabisat", () => {
    expect(rentangPeriode("TW1", 2028)).toEqual({ mulai: "2028-01-01", akhir: "2028-03-31" });
    expect(rentangPeriode("TW2", 2026)).toEqual({ mulai: "2026-04-01", akhir: "2026-06-30" });
    expect(rentangPeriode("TW4", 2026)).toEqual({ mulai: "2026-10-01", akhir: "2026-12-31" });
    expect(rentangPeriode("Tahunan", 2026)).toEqual({ mulai: "2026-01-01", akhir: "2026-12-31" });
  });

  it("mendukung periode Final dan bulanan B01 sampai B12 (termasuk Februari kabisat)", () => {
    expect(rentangPeriode("Final", 2026)).toEqual({ mulai: "2026-01-01", akhir: "2026-12-31" });
    expect(rentangPeriode("B01", 2026)).toEqual({ mulai: "2026-01-01", akhir: "2026-01-31" });
    expect(rentangPeriode("B02", 2026)).toEqual({ mulai: "2026-02-01", akhir: "2026-02-28" });
    expect(rentangPeriode("B02", 2028)).toEqual({ mulai: "2028-02-01", akhir: "2028-02-29" });
    expect(rentangPeriode("B12", 2026)).toEqual({ mulai: "2026-12-01", akhir: "2026-12-31" });
  });
});

describe("labelPeriode dan daftarPeriodeUntukEvaluasi", () => {
  it("memetakan label seluruh periode OSDM dan BKN", () => {
    expect(labelPeriode("TW1")).toContain("Triwulan I");
    expect(labelPeriode("Final")).toBe("Final (Jan–Des)");
    expect(labelPeriode("B01")).toBe("Januari");
    expect(labelPeriode("B12")).toBe("Desember");
    expect(PERIODE_BULANAN).toHaveLength(12);
    expect(PERIODE_SEMUA).toContain("Final");
    expect(PERIODE_SEMUA).toContain("B01");
    expect(PERIODE_SEMUA).toContain("B12");
  });

  it("mengembalikan daftar periode sesuai mode evaluasi dan portal", () => {
    expect(daftarPeriodeUntukEvaluasi(null, "osdm")).toEqual(PERIODE);
    expect(daftarPeriodeUntukEvaluasi("bulanan", "osdm")).toEqual(PERIODE);
    expect(daftarPeriodeUntukEvaluasi("bulanan", "bkn")).toEqual([...PERIODE_BULANAN, "Final"]);
    expect(daftarPeriodeUntukEvaluasi("triwulanan", "bkn")).toEqual(["TW1", "TW2", "TW3", "TW4", "Final"]);
    expect(daftarPeriodeUntukEvaluasi(null, "bkn")).toEqual(["TW1", "TW2", "TW3", "TW4", "Final"]);
  });
});

describe("periodeBerjalan", () => {
  it("benar bila hari ini belum melewati akhir periode", () => {
    expect(periodeBerjalan("TW4", 2026, "2026-11-01")).toBe(true);
    expect(periodeBerjalan("TW3", 2026, "2026-11-01")).toBe(false);
    expect(periodeBerjalan("TW3", 2026, "2026-09-30")).toBe(true);
  });
});

describe("hariIniJakarta", () => {
  it("memakai zona Asia/Jakarta (UTC+7)", () => {
    expect(hariIniJakarta(new Date("2026-10-31T18:00:00Z"))).toBe("2026-11-01");
    expect(hariIniJakarta(new Date("2026-10-31T16:59:00Z"))).toBe("2026-10-31");
  });

  it("JEJAK_HARI_INI menimpa tanggal tanpa argumen, kecuali di Vercel atau format salah", () => {
    const asal = { uji: process.env.JEJAK_HARI_INI, vercel: process.env.VERCEL };
    try {
      process.env.JEJAK_HARI_INI = "2027-01-05";
      delete process.env.VERCEL;
      expect(hariIniJakarta()).toBe("2027-01-05");
      // Argumen eksplisit tidak ditimpa.
      expect(hariIniJakarta(new Date("2026-10-31T18:00:00Z"))).toBe("2026-11-01");
      process.env.JEJAK_HARI_INI = "5 Januari";
      expect(hariIniJakarta()).not.toBe("5 Januari");
      process.env.JEJAK_HARI_INI = "2027-01-05";
      process.env.VERCEL = "1";
      const err = console.error;
      console.error = () => {};
      expect(hariIniJakarta()).not.toBe("2027-01-05");
      delete process.env.VERCEL;
      const envMut = process.env as Record<string, string | undefined>;
      const nodeEnvAsli = envMut.NODE_ENV;
      envMut.NODE_ENV = "production";
      expect(hariIniJakarta()).not.toBe("2027-01-05");
      envMut.NODE_ENV = nodeEnvAsli;
      console.error = err;
    } finally {
      if (asal.uji === undefined) delete process.env.JEJAK_HARI_INI;
      else process.env.JEJAK_HARI_INI = asal.uji;
      if (asal.vercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = asal.vercel;
    }
  });
});

describe("isTerjadwal", () => {
  it("mengidentifikasi log bertanggal di masa depan sebagai terjadwal", () => {
    expect(isTerjadwal({ tanggal: "2026-11-05" }, "2026-11-01")).toBe(true);
    expect(isTerjadwal({ tanggal: "2026-11-01" }, "2026-11-01")).toBe(false);
    expect(isTerjadwal({ tanggal: "2026-10-31" }, "2026-11-01")).toBe(false);
  });

  it("menghormati flag boolean terjadwal eksplisit", () => {
    expect(isTerjadwal({ tanggal: "2026-10-01", terjadwal: true }, "2026-11-01")).toBe(true);
    expect(isTerjadwal({ tanggal: "2026-12-01", terjadwal: false }, "2026-11-01")).toBe(false);
  });

  it("mengembalikan false untuk input null/kosong", () => {
    expect(isTerjadwal(null, "2026-11-01")).toBe(false);
    expect(isTerjadwal({}, "2026-11-01")).toBe(false);
  });
});
