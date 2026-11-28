import { describe, expect, it } from "vitest";
import { hitungPengingatOtomatis, SkemaTandaiNotifikasi, validasiTautanInternal } from "@/lib/notifikasi";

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
});
