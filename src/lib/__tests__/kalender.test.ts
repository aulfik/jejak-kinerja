import { describe, expect, it } from "vitest";
import {
  bacaBulan,
  bacaTanggal,
  daftarBulanTahun,
  daftarHariKerjaKosongRentang,
  geserBulan,
  mulaiPeriodeRencana,
  pesanBannerMingguKosong,
  rentangMingguIni,
  ringkasBulan,
  ringkasHariKerjaMingguIni,
  selBulan,
  statusHari,
  tanggalPanjang,
  tanggalSingkat,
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
    expect(mulaiPeriodeRencana("31 Februari 2026 - 31 Desember 2026", 2026)).toBe("2026-01-01");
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

describe("kalender mingguan & deteksi hari kerja kosong", () => {
  it("bacaTanggal memvalidasi format dan kalender nyata", () => {
    expect(bacaTanggal("2026-12-16")).toBe("2026-12-16");
    expect(bacaTanggal(" 2026-02-28 ")).toBe("2026-02-28");
    expect(bacaTanggal("2026-02-31")).toBeNull();
    expect(bacaTanggal("2026-13-01")).toBeNull();
    expect(bacaTanggal("tidak-sah")).toBeNull();
  });

  it("rentangMingguIni menghitung Senin sampai Minggu termasuk lintas bulan/tahun dan hari Minggu", () => {
    // Rabu 16 Des 2026 -> Senin 14 Des .. Minggu 20 Des
    expect(rentangMingguIni("2026-12-16")).toEqual({
      mulai: "2026-12-14",
      akhir: "2026-12-20",
      tanggal: [
        "2026-12-14",
        "2026-12-15",
        "2026-12-16",
        "2026-12-17",
        "2026-12-18",
        "2026-12-19",
        "2026-12-20",
      ],
    });
    // Minggu 3 Jan 2027 -> Senin 28 Des 2026 .. Minggu 3 Jan 2027
    const lintas = rentangMingguIni("2027-01-03");
    expect(lintas.mulai).toBe("2026-12-28");
    expect(lintas.akhir).toBe("2027-01-03");
  });

  it("ringkasHariKerjaMingguIni membedakan terisi, libur, cuti, dan belum_diisi", () => {
    // Kamis 17 Des 2026: Senin terisi, Selasa libur SKB, Rabu cuti pribadi, Kamis kosong
    const r = ringkasHariKerjaMingguIni({
      hariIni: "2026-12-17",
      mulaiPeriode: "2026-01-01",
      logs: [
        { tanggal: "2026-12-14", is_holiday: false },
        { tanggal: "2026-12-16", is_holiday: true },
      ],
      libur: [{ tanggal: "2026-12-15", nama: "Libur Uji", jenis: "nasional" }],
    });

    expect(r.terisi).toBe(1);
    expect(r.libur).toBe(1);
    expect(r.cuti).toBe(1);
    expect(r.kosong).toEqual(["2026-12-17"]);
    expect(r.totalHariKerjaSampaiHariIni).toBe(2);
    expect(pesanBannerMingguKosong(r.kosong)).toBe("Minggu ini 1 hari kerja belum ada log");
    expect(pesanBannerMingguKosong([])).toBeNull();
  });

  it("ringkasHariKerjaMingguIni dengan sertakanHariIni=false tetap melabeli log hari ini sebagai terisi", () => {
    // Senin 14 Des 2026 ada log kerja: tidak boleh dilabeli mendatang.
    const r = ringkasHariKerjaMingguIni({
      hariIni: "2026-12-14",
      mulaiPeriode: "2026-01-01",
      logs: [{ tanggal: "2026-12-14", is_holiday: false }],
      libur: [],
      sertakanHariIni: false,
    });
    expect(r.hari[0]?.status).toBe("terisi");
    expect(r.terisi).toBe(1);
    expect(r.kosong).toEqual([]);

    // Kamis 17 Des 2026 tanpa log: tidak masuk kosong saat sertakanHariIni=false.
    const r2 = ringkasHariKerjaMingguIni({
      hariIni: "2026-12-17",
      mulaiPeriode: "2026-01-01",
      logs: [{ tanggal: "2026-12-14", is_holiday: false }],
      libur: [],
      sertakanHariIni: false,
    });
    expect(r2.kosong).toEqual(["2026-12-15", "2026-12-16"]);
    expect(r2.hari[3]?.status).toBe("belum_diisi");
  });

  it("daftarHariKerjaKosongRentang dan tanggalSingkat bekerja sesuai format", () => {
    const kosong = daftarHariKerjaKosongRentang({
      mulai: "2026-12-14",
      akhir: "2026-12-18",
      hariIni: "2026-12-16",
      mulaiPeriode: "2026-01-01",
      logs: [{ tanggal: "2026-12-15", is_holiday: false }],
      libur: [],
    });
    expect(kosong).toEqual(["2026-12-14", "2026-12-16"]);
    expect(tanggalSingkat("2026-12-14")).toBe("Sen 14 Des");
  });
});
