import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

const { ambilRencanaAktifMock } = vi.hoisted(() => ({
  ambilRencanaAktifMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/data", () => ({ ambilRencanaAktif: ambilRencanaAktifMock }));

import { ambilKartuTransisi } from "@/lib/transisi-server";

describe("ambilKartuTransisi (REAUDIT-19)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mengecualikan RHK nonaktif (0 log TW4) dari syarat TW4 dan mengabaikan teks realisasi spasi saja", async () => {
    ambilRencanaAktifMock.mockResolvedValue({
      id: "ren-2025",
      tahun: 2025,
      rhk: [
        { id: "r1", code: "U-1" },
        { id: "r2", code: "U-2" },
      ],
    });

    const supabase = {
      from: (tabel: string) => {
        if (tabel === "rencana_skp") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  order: () => ({
                    limit: async () => ({ data: [{ created_at: "2026-01-02T00:00:00Z" }], error: null }),
                  }),
                }),
              }),
            }),
          };
        }
        if (tabel === "logs") {
          return {
            select: (_kolom: string, opts?: { count?: string; head?: boolean }) => {
              if (opts?.head) {
                return {
                  eq: () => ({
                    eq: () => ({
                      gte: () => ({
                        lte: async () => ({ count: 0, error: null }),
                      }),
                    }),
                  }),
                };
              }
              return {
                eq: () => ({
                  gte: () => ({
                    lte: async () => ({ data: [{ rhk_id: "r1" }], error: null }),
                  }),
                }),
              };
            },
          };
        }
        if (tabel === "realisasi") {
          return {
            select: () => ({
              eq: () => ({
                in: async () => ({
                  data: [
                    { rhk_id: "r1", periode: "TW4", teks: "   " },
                    { rhk_id: "r1", periode: "Tahunan", teks: "Realisasi r1" },
                  ],
                  error: null,
                }),
              }),
            }),
          };
        }
        if (tabel === "rhk_nonaktif") {
          return {
            select: () => ({
              eq: () => ({
                in: async () => ({
                  data: [{ rhk_id: "r2" }],
                  error: null,
                }),
              }),
            }),
          };
        }
        throw new Error(`Tabel tak terduga: ${tabel}`);
      },
    } as unknown as SupabaseClient;

    const kartu = await ambilKartuTransisi(supabase, "2026-01-10", [2025]);
    expect(kartu).not.toBeNull();
    const langkahTw4 = kartu?.tutup.find((l) => l.kunci === "realisasi-TW4");
    // r1 punya teks spasi saja -> belum terhitung; r2 nonaktif 0 log -> dikecualikan (total 1).
    expect(langkahTw4?.selesai).toBe(false);
    expect(langkahTw4?.keterangan).toContain("0 dari 1 RHK");
  });

  it("mengecualikan RHK nonaktif di TW4 dari hitungan realisasiTahunan", async () => {
    ambilRencanaAktifMock.mockResolvedValue({
      id: "ren-2025",
      tahun: 2025,
      rhk: [
        { id: "r1", code: "U-1" },
        { id: "r2", code: "U-2" },
      ],
    });

    const supabase = {
      from: (tabel: string) => {
        if (tabel === "rencana_skp") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  order: () => ({
                    limit: async () => ({ data: [{ created_at: "2026-01-02T00:00:00Z" }], error: null }),
                  }),
                }),
              }),
            }),
          };
        }
        if (tabel === "logs") {
          return {
            select: (_kolom: string, opts?: { count?: string; head?: boolean }) => {
              if (opts?.head) {
                return {
                  eq: () => ({
                    eq: () => ({
                      gte: () => ({
                        lte: async () => ({ count: 0, error: null }),
                      }),
                    }),
                  }),
                };
              }
              return {
                eq: () => ({
                  gte: () => ({
                    lte: async () => ({ data: [{ rhk_id: "r1" }], error: null }),
                  }),
                }),
              };
            },
          };
        }
        if (tabel === "realisasi") {
          return {
            select: () => ({
              eq: () => ({
                in: async () => ({
                  data: [
                    // r2 nonaktif di TW4 (0 log TW4), meskipun punya realisasi Tahunan
                    { rhk_id: "r2", periode: "Tahunan", teks: "Realisasi tahunan r2" },
                    { rhk_id: "r1", periode: "TW4", teks: "Realisasi TW4 r1" },
                  ],
                  error: null,
                }),
              }),
            }),
          };
        }
        if (tabel === "rhk_nonaktif") {
          return {
            select: () => ({
              eq: () => ({
                in: async () => ({
                  data: [{ rhk_id: "r2" }],
                  error: null,
                }),
              }),
            }),
          };
        }
        throw new Error(`Tabel tak terduga: ${tabel}`);
      },
    } as unknown as SupabaseClient;

    const kartu = await ambilKartuTransisi(supabase, "2026-01-10", [2025]);
    expect(kartu).not.toBeNull();
    const langkahTahunan = kartu?.tutup.find((l) => l.kunci === "realisasi-Tahunan");
    expect(langkahTahunan?.selesai).toBe(false);
    expect(langkahTahunan?.keterangan).toContain("0 dari 1 RHK");
  });
});
