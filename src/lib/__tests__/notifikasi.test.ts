import { describe, expect, it } from "vitest";
import {
  buatKandidatPengingatHarian,
  hitungPengingatOtomatis,
  kunciPengingatHarian,
  SkemaTandaiNotifikasi,
  susunPesanPengingatHarianTelegram,
  validasiTautanInternal,
} from "@/lib/notifikasi";

describe("notifikasi & pengingat otomatis", () => {
  it("hanya menerima tautan internal aman", () => {
    expect(validasiTautanInternal("/realisasi?periode=TW1")).toBe("/realisasi?periode=TW1");
    expect(validasiTautanInternal("//jahat.test")).toBeNull();
    expect(validasiTautanInternal("https://luar.test")).toBeNull();
    expect(validasiTautanInternal("javascript:alert(1)")).toBeNull();
  });

  it("memvalidasi skema tandai baca", () => {
    expect(SkemaTandaiNotifikasi.safeParse({ semua: true }).success).toBe(true);
    expect(
      SkemaTandaiNotifikasi.safeParse({ id: "550e8400-e29b-41d4-a716-446655440000", dibaca: true }).success,
    ).toBe(true);
    expect(SkemaTandaiNotifikasi.safeParse({ id: "bukan-uuid", dibaca: true }).success).toBe(false);
  });

  it("menghasilkan pengingat log kosong, tenggat triwulan, kredit menipis, dan tinjauan ingatan", () => {
    const items = hitungPengingatOtomatis({
      hariIni: "2026-03-25",
      tahun: 2026,
      mulaiPeriode: "2026-01-01",
      punyaRencana: true,
      logsBulanIni: [{ tanggal: "2026-03-02", is_holiday: false }],
      liburBulanIni: [],
      rhkAktifTanpaRealisasiTw: 2,
      saldoKredit: 5,
      jumlahIngatanKedaluwarsa: 1,
      jumlahUsulanKoreksi: 2,
    });

    const jenis = items.map((i) => i.jenis);
    expect(jenis).toContain("log_kosong");
    expect(jenis).toContain("tenggat_tw");
    expect(jenis).toContain("kredit_menipis");
    expect(jenis).toContain("usulan_ingatan");
    expect(items.find((i) => i.jenis === "tenggat_tw")?.tautan).toBe("/realisasi?periode=TW1");
  });

  it("tidak memicu pengingat ketika semua terpenuhi dan saldo aman", () => {
    const items = hitungPengingatOtomatis({
      hariIni: "2026-03-02",
      tahun: 2026,
      mulaiPeriode: "2026-01-01",
      punyaRencana: true,
      logsBulanIni: [{ tanggal: "2026-03-02", is_holiday: false }],
      liburBulanIni: [],
      rhkAktifTanpaRealisasiTw: 0,
      saldoKredit: 100,
      jumlahIngatanKedaluwarsa: 0,
    });
    expect(items).toHaveLength(0);
  });

  it("menyusun kandidat notifikasi harian dan pesan Telegram hanya saat ada hari kerja kosong", () => {
    expect(kunciPengingatHarian("2026-12-16")).toBe("pengingat_harian:2026-12-16");

    expect(
      buatKandidatPengingatHarian({
        hariIni: "2026-12-16",
        kosongMingguIni: [],
        kosongBulanIni: 0,
      }),
    ).toBeNull();

    const kandidat = buatKandidatPengingatHarian({
      hariIni: "2026-12-16",
      kosongMingguIni: ["2026-12-14", "2026-12-16"],
      kosongBulanIni: 5,
    });
    expect(kandidat).toEqual({
      kunci: "pengingat_harian:2026-12-16",
      jenis: "log_kosong",
      judul: "Minggu ini 2 hari kerja belum ada log",
      isi: "Belum tercatat: Sen 14 Des, Rab 16 Des. Total bulan ini 5 hari kerja kosong.",
      tautan: "/log?tampilan=kalender&tanggal=2026-12-14",
    });

    expect(
      susunPesanPengingatHarianTelegram({
        hariIni: "2026-12-19",
        statusHariIni: "akhir_pekan",
        kosongMingguIni: ["2026-12-14"],
        kosongBulanIni: 1,
        asalUrl: "https://jejakkinerja.id/",
      }),
    ).toBeNull();

    expect(
      susunPesanPengingatHarianTelegram({
        hariIni: "2026-12-16",
        statusHariIni: "cuti",
        kosongMingguIni: ["2026-12-14"],
        kosongBulanIni: 1,
        asalUrl: "https://jejakkinerja.id",
      }),
    ).toBeNull();

    const tg = susunPesanPengingatHarianTelegram({
      hariIni: "2026-12-16",
      statusHariIni: "belum_diisi",
      kosongMingguIni: ["2026-12-14", "2026-12-16"],
      kosongBulanIni: 4,
      asalUrl: "https://jejakkinerja.id/",
    })!;
    expect(tg.teks).toContain("Minggu ini 2 hari kerja belum ada log:");
    expect(tg.teks).toContain("Senin, 14 Desember 2026");
    expect(tg.teks).toContain("Total bulan ini: 4 hari kerja belum terisi.");
    expect(tg.teks).toContain("/pengingat off");
    expect(tg.keyboard[0][0].url).toBe("https://jejakkinerja.id/log?tampilan=kalender&tanggal=2026-12-14");
    expect(tg.keyboard[0][1].url).toBe("https://jejakkinerja.id/catat?tanggal=2026-12-16");
  });
});
