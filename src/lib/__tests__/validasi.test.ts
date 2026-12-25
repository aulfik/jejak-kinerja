import { describe, expect, it } from "vitest";
import { SkemaTanggalIso, SkemaUuid } from "@/lib/validasi";

describe("validasi bersama (REAUDIT-22)", () => {
  it("SkemaTanggalIso menerima tanggal kalender nyata termasuk tahun kabisat dan menolak tanggal mustahil", () => {
    expect(SkemaTanggalIso.safeParse("2024-02-29").success).toBe(true);
    expect(SkemaTanggalIso.safeParse("2026-12-25").success).toBe(true);
    expect(SkemaTanggalIso.safeParse("2026-02-30").success).toBe(false);
    expect(SkemaTanggalIso.safeParse("2025-02-29").success).toBe(false);
    expect(SkemaTanggalIso.safeParse("2026-13-01").success).toBe(false);
    expect(SkemaTanggalIso.safeParse(" 2026-12-25 ").success).toBe(false);
  });

  it("SkemaUuid memvalidasi format UUID", () => {
    expect(SkemaUuid.safeParse("11111111-1111-4111-8111-111111111111").success).toBe(true);
    expect(SkemaUuid.safeParse("bukan-uuid").success).toBe(false);
  });
});
