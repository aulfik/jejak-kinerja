import { describe, expect, it } from "vitest";
import {
  hitungSelisihRekonsiliasiRiver,
  referensiCronRiverHarian,
  SkemaTugasCron,
  verifikasiRahasiaCron,
} from "@/lib/cron";

describe("cron pemeliharaan & rekonsiliasi saldo River", () => {
  it("memverifikasi Authorization Bearer maupun x-cron-secret secara aman", () => {
    const rahasia = "cron_rahasia_sangat_panjang_2026";
    expect(verifikasiRahasiaCron(`Bearer ${rahasia}`, null, rahasia)).toBe(true);
    expect(verifikasiRahasiaCron(null, rahasia, rahasia)).toBe(true);
    expect(verifikasiRahasiaCron("Bearer salah", null, rahasia)).toBe(false);
    expect(verifikasiRahasiaCron(null, "cron_salah", rahasia)).toBe(false);
    expect(verifikasiRahasiaCron(null, null, rahasia)).toBe(false);
  });

  it("menghitung selisih rekonsiliasi saldo River dan ambang batas $0.005", () => {
    expect(hitungSelisihRekonsiliasiRiver(12.502, 12.5)).toEqual({
      selisihUsd: 0.002,
      perluPenyesuaian: false,
    });
    expect(hitungSelisihRekonsiliasiRiver(12.625, 12.5)).toEqual({
      selisihUsd: 0.125,
      perluPenyesuaian: true,
    });
    expect(hitungSelisihRekonsiliasiRiver(12.3, 12.5)).toEqual({
      selisihUsd: -0.2,
      perluPenyesuaian: true,
    });
    expect(referensiCronRiverHarian("2026-12-02")).toBe("cron-river-2026-12-02");
  });

  it("SkemaTugasCron menerima pengingat_harian dan menolak tugas asing", () => {
    expect(SkemaTugasCron.safeParse("pengingat_harian").success).toBe(true);
    expect(SkemaTugasCron.safeParse("semua").success).toBe(true);
    expect(SkemaTugasCron.safeParse("tidak_dikenal").success).toBe(false);
  });
});
