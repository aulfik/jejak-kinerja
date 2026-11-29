import { describe, expect, it } from "vitest";
import {
  bacaBulan, daftarBulanTahun, geserBulan, mulaiPeriodeRencana, ringkasBulan, selBulan, statusHari, tanggalPanjang,
} from "../kalender";

const dasar = { hariIni: "2026-11-02", mulaiPeriode: "2026-01-01" };

describe("selBulan", () => {
  it("November 2026 mulai Minggu → 6 sel kosong di depan", () => {
    const sel = selBulan(2026, 11);
    expect(sel.slice(0, 7)).toEqual([null, null, null, null, null, null, "2026-11-01"]);
    expect(sel.length % 7).toBe(0);
    expect(sel.filter(Boolean)).toHaveLength(30);
  });
  it("Februari 2027 tidak kabisat", () => {
    expect(selBulan(2027, 2).filter(Boolean)).toHaveLength(28);
  });
});

describe("statusHari", () => {
  it("log kegiatan yang terlaksana menang, juga di hari libur", () => {
    expect(statusHari("2026-08-17", { ...dasar, logs: [{ tanggal: "2026-08-17", is_holiday: false }], libur: { tanggal: "2026-08-17", nama: "HUT RI", jenis: "nasional" } })).toBe("terisi");
  });
  it("libur SKB, cuti pribadi, akhir pekan", () => {
    expect(statusHari("2026-08-17", { ...dasar, logs: [], libur: { tanggal: "2026-08-17", nama: "HUT RI", jenis: "nasional" } })).toBe("libur");
    expect(statusHari("2026-10-07", { ...dasar, logs: [{ tanggal: "2026-10-07", is_holiday: true }] })).toBe("cuti");
    expect(statusHari("2026-10-31", { ...dasar, logs: [] })).toBe("akhir_pekan");
  });
  it("hari kerja kosong s.d. hari ini = belum diisi; sesudahnya mendatang", () => {
    expect(statusHari("2026-11-02", { ...dasar, logs: [] })).toBe("belum_diisi");
    expect(statusHari("2026-11-03", { ...dasar, logs: [] })).toBe("mendatang");
  });
  it("log terjadwal (masa depan) tidak membuat hari terisi", () => {
    expect(statusHari("2026-11-04", { ...dasar, logs: [{ tanggal: "2026-11-04", is_holiday: false }] })).toBe("mendatang");
  });
  it("sebelum awal periode tidak dihitung bolong", () => {
    expect(statusHari("2026-03-02", { ...dasar, mulaiPeriode: "2026-05-02", logs: [] })).toBe("di_luar_periode");
  });
});

describe("ringkasBulan", () => {
  it("menghitung per status", () => {
    const r = ringkasBulan(["terisi", "terisi", "belum_diisi", "libur"]);
    expect(r.terisi).toBe(2);
    expect(r.belum_diisi).toBe(1);
    expect(r.libur).toBe(1);
    expect(r.cuti).toBe(0);
  });
});

describe("mulaiPeriodeRencana", () => {
  it("membaca berbagai bentuk teks periode", () => {
    expect(mulaiPeriodeRencana("1 Januari - 31 Desember 2026", 2026)).toBe("2026-01-01");
    expect(mulaiPeriodeRencana("02 Mei 2026 s.d. 31 Desember 2026", 2026)).toBe("2026-05-02");
    expect(mulaiPeriodeRencana("01 januari 2026 - 31 desember 2026", 2026)).toBe("2026-01-01");
  });
  it("jatuh ke 1 Januari bila tidak terbaca", () => {
    expect(mulaiPeriodeRencana(null, 2026)).toBe("2026-01-01");
    expect(mulaiPeriodeRencana("Tahun 2026", 2026)).toBe("2026-01-01");
    expect(mulaiPeriodeRencana("1 Juli 2025 - 30 Juni 2026", 2026)).toBe("2026-01-01");
  });
});

describe("bulan", () => {
  it("bacaBulan dan geserBulan", () => {
    expect(bacaBulan("2026-11")).toEqual({ tahun: 2026, bulan: 11 });
    expect(bacaBulan("2026-13")).toBeNull();
    expect(bacaBulan("x")).toBeNull();
    expect(geserBulan(2026, 12, 1)).toBe("2027-01");
    expect(geserBulan(2026, 1, -1)).toBe("2025-12");
  });
  it("tanggalPanjang", () => {
    expect(tanggalPanjang("2026-11-02")).toBe("Senin, 2 November 2026");
  });
  it("daftarBulanTahun menghasilkan 12 bulan lengkap berurutan", () => {
    const daftar = daftarBulanTahun(2026);
    expect(daftar).toHaveLength(12);
    expect(daftar[0]).toEqual({ bulan: 1, kode: "2026-01", nama: "Januari" });
    expect(daftar[11]).toEqual({ bulan: 12, kode: "2026-12", nama: "Desember" });
  });
});
