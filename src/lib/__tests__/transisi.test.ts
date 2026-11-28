import { describe, expect, it } from "vitest";
import { masaTransisi, susunKartuTransisi, tautanTahun, type DataTransisi } from "../transisi";

describe("masaTransisi", () => {
  it("Desember → tahun ini ke tahun depan", () => {
    expect(masaTransisi("2026-12-01")).toEqual({ lama: 2026, baru: 2027 });
  });
  it("Januari dan Februari → tahun lalu ke tahun ini", () => {
    expect(masaTransisi("2027-01-05")).toEqual({ lama: 2026, baru: 2027 });
    expect(masaTransisi("2027-02-28")).toEqual({ lama: 2026, baru: 2027 });
  });
  it("Maret sampai November → tidak ada", () => {
    expect(masaTransisi("2027-03-01")).toBeNull();
    expect(masaTransisi("2026-11-30")).toBeNull();
  });
});

const dasar: DataTransisi = {
  masa: { lama: 2026, baru: 2027 },
  adaRencanaLama: true,
  adaRencanaBaru: false,
  menungguBaru: 0,
  jumlahRhkLama: 5,
  realisasiTw4: 0,
  realisasiTahunan: 0,
};

describe("susunKartuTransisi", () => {
  it("pengguna tanpa Rencana SKP tahun lama → tidak tampil", () => {
    expect(susunKartuTransisi({ ...dasar, adaRencanaLama: false })).toBeNull();
  });

  it("Rencana baru belum ada → impor ditautkan, petakan belum bisa", () => {
    const k = susunKartuTransisi({ ...dasar, menungguBaru: 3 })!;
    expect(k.mulai[0]).toMatchObject({ selesai: false, tautan: "/rencana/impor" });
    expect(k.mulai[1]).toMatchObject({ selesai: false, tautan: null });
    expect(k.mulai[1].keterangan).toContain("3 log 2027");
  });

  it("Rencana baru ada dan log menunggu → tautan petakan per tahun", () => {
    const k = susunKartuTransisi({ ...dasar, adaRencanaBaru: true, menungguBaru: 2, ingatanPerluDitinjau: 2 })!;
    expect(k.mulai[0].selesai).toBe(true);
    expect(k.mulai[1]).toMatchObject({ selesai: false, tautan: "/log/petakan?tahun=2027" });
    expect(k.mulai[2]).toMatchObject({
      kunci: "tinjau-ingatan",
      selesai: false,
      tautan: "/pengaturan/asisten#tinjau-ingatan",
    });
  });

  it("realisasi dihitung per RHK dan menautkan ke tahun lama", () => {
    const k = susunKartuTransisi({ ...dasar, realisasiTw4: 5, realisasiTahunan: 2 })!;
    expect(k.tutup[0]).toMatchObject({ selesai: true, tautan: null });
    expect(k.tutup[1].selesai).toBe(false);
    expect(k.tutup[1].keterangan).toBe("2 dari 5 RHK sudah ada narasinya.");
    expect(k.tutup[1].tautan).toBe(tautanTahun(2026, "/realisasi?periode=Tahunan"));
    expect(k.tutup[2]).toMatchObject({ selesai: null, tautan: "/api/log/ekspor?tahun=2026" });
    expect(k.tutup[3]).toMatchObject({ kunci: "arsip-pdf", selesai: null, tautan: "/api/arsip?tahun=2026&format=pdf" });
  });

  it("semua selesai → kartu hilang (arsip tidak dihitung)", () => {
    expect(
      susunKartuTransisi({ ...dasar, adaRencanaBaru: true, realisasiTw4: 5, realisasiTahunan: 5 }),
    ).toBeNull();
  });
});

describe("tautanTahun", () => {
  it("menyandikan tujuan", () => {
    expect(tautanTahun(2026, "/realisasi?periode=TW4")).toBe("/tahun?tahun=2026&ke=%2Frealisasi%3Fperiode%3DTW4");
  });
});
