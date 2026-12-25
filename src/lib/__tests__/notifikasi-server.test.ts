import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

const { ambilRencanaAktifMock, ambilHariLiburRentangMock, ambilKreditMock } = vi.hoisted(() => ({
  ambilRencanaAktifMock: vi.fn(),
  ambilHariLiburRentangMock: vi.fn(),
  ambilKreditMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/data", () => ({ ambilRencanaAktif: ambilRencanaAktifMock }));
vi.mock("@/lib/sesi-server", () => ({
  ambilRencanaAktifCached: vi.fn(),
  ambilUserCached: vi.fn(),
  serverSupabase: vi.fn(),
}));
vi.mock("@/lib/libur-server", () => ({ ambilHariLiburRentang: ambilHariLiburRentangMock }));
vi.mock("@/lib/kredit-server", () => ({ ambilKredit: ambilKreditMock }));

import { sinkronkanNotifikasiPengguna } from "@/lib/notifikasi-server";

describe("sinkronkanNotifikasiPengguna (REAUDIT-19)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ambilHariLiburRentangMock.mockResolvedValue([]);
    ambilKreditMock.mockResolvedValue({ saldo: 500 });
  });

  it("memakai ambilRencanaAktif(supabase, tahun), mengecualikan RHK nonaktif 0 log, dan mengabaikan realisasi kosong/spasi", async () => {
    ambilRencanaAktifMock.mockResolvedValue({
      id: "ren-2026",
      tahun: 2026,
      periode: "Januari - Desember 2026",
      rhk: [
        { id: "r1", code: "U-1" },
        { id: "r2", code: "U-2" },
      ],
    });

    const upsertNotif = vi.fn().mockResolvedValue({ error: null });
    const supabase = {
      from: (tabel: string) => {
        if (tabel === "logs") {
          return {
            select: () => ({
              gte: () => ({
                lte: async () => ({
                  data: [{ rhk_id: "r1", tanggal: "2026-03-20", is_holiday: false }],
                  error: null,
                }),
              }),
            }),
          };
        }
        if (tabel === "realisasi") {
          return {
            select: () => ({
              eq: () => ({
                eq: async () => ({
                  data: [{ rhk_id: "r1", teks: "   " }],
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
        if (tabel === "ingatan") {
          return { select: async () => ({ data: [], error: null }) };
        }
        if (tabel === "notifikasi") {
          return { upsert: upsertNotif };
        }
        throw new Error(`Tabel tak terduga: ${tabel}`);
      },
    } as unknown as SupabaseClient;

    await sinkronkanNotifikasiPengguna(supabase, "u-1", 2026, "2026-03-28");
    expect(ambilRencanaAktifMock).toHaveBeenCalledWith(supabase, 2026);
    const panggilan = upsertNotif.mock.calls[0]?.[0] as { kunci: string; isi: string }[] | undefined;
    const notifTw = panggilan?.find((n) => n.kunci.includes("tenggat"));
    expect(notifTw).toBeTruthy();
    expect(notifTw?.isi).toContain("1 RHK");
  });
});
