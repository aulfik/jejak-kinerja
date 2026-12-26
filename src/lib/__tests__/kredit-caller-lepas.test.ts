import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

const {
  siapkanKreditAtauTolakMock,
  lepasKreditTahanMock,
  ambilRencanaAktifMock,
  konteksPenggunaMock,
  panggilTerstrukturMock,
  mintaRevisiRencanaMock,
  createClientMock,
  ambilSlotRateLimitMock,
} = vi.hoisted(() => ({
  siapkanKreditAtauTolakMock: vi.fn(),
  lepasKreditTahanMock: vi.fn(),
  ambilRencanaAktifMock: vi.fn(),
  konteksPenggunaMock: vi.fn(),
  panggilTerstrukturMock: vi.fn(),
  mintaRevisiRencanaMock: vi.fn(),
  createClientMock: vi.fn(),
  ambilSlotRateLimitMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/kredit-server", () => ({
  siapkanKreditAtauTolak: (...args: unknown[]) => siapkanKreditAtauTolakMock(...args),
  lepasKreditTahan: (...args: unknown[]) => lepasKreditTahanMock(...args),
}));
vi.mock("@/lib/data", async (importOriginal) => {
  const asli = await importOriginal<typeof import("@/lib/data")>();
  return {
    ...asli,
    ambilRencanaAktif: (...args: unknown[]) => ambilRencanaAktifMock(...args),
  };
});
vi.mock("@/lib/supabase/server", () => ({
  createClient: (...args: unknown[]) => createClientMock(...args),
}));
vi.mock("@/lib/rate-limit", () => ({
  BATAS_AI_PENGGUNA: { kunci: "ai", maks: 10, jendelaDetik: 60 },
  ambilSlotRateLimit: (...args: unknown[]) => ambilSlotRateLimitMock(...args),
}));
vi.mock("@/lib/konteks-pengguna", () => ({
  konteksPengguna: (...args: unknown[]) => konteksPenggunaMock(...args),
}));
vi.mock("@/lib/ai/klien", async (importOriginal) => {
  const asli = await importOriginal<typeof import("@/lib/ai/klien")>();
  return {
    ...asli,
    panggilTerstruktur: (...args: unknown[]) => panggilTerstrukturMock(...args),
  };
});
vi.mock("@/lib/ai/revisi-rencana", () => ({
  BATAS_SUMBER: 100_000,
  mintaRevisiRencana: (...args: unknown[]) => mintaRevisiRencanaMock(...args),
  permintaanLengkapi: () => null,
}));
vi.mock("@/lib/realisasi-konteks", () => ({
  siapkanKonteksRealisasi: vi.fn().mockResolvedValue({
    jenis: "siap",
    konteks: "<konteks/>",
    jumlahLog: 1,
    alasanNonaktif: null,
  }),
}));
vi.mock("@/lib/tahun-server", () => ({
  konteksTahun: vi.fn().mockResolvedValue({ tahun: 2026, hariIni: "2026-12-26" }),
}));

import { jalankanCatat } from "@/lib/catat-server";
import { POST as postRealisasi } from "@/app/api/realisasi/route";
import { POST as postRevisiRencana } from "@/app/api/rencana/revisi/route";
import { drafImporPalsu } from "@/lib/ai/palsu";

describe("Pemanggil siapkanKreditAtauTolak melepas hold di jalur galat pasca-hold", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    siapkanKreditAtauTolakMock.mockResolvedValue({ ok: true, kunciAktif: null });
    ambilSlotRateLimitMock.mockReturnValue({ ok: true, lepas: vi.fn() });
    ambilRencanaAktifMock.mockResolvedValue({
      id: "ren-1",
      tahun: 2026,
      periode: "Januari - Desember 2026",
      rhk: [{ id: "11111111-1111-4111-8111-111111111111", code: "U-1", title: "RHK 1", short_title: "RHK 1", indikator: [] }],
    });
  });

  it("jalankanCatat melepas hold saat abort terjadi setelah siapkanKreditAtauTolak", async () => {
    const controller = new AbortController();
    siapkanKreditAtauTolakMock.mockImplementationOnce(async () => {
      controller.abort();
      return { ok: true, kunciAktif: null };
    });

    const supabase = {
      from: vi.fn(),
      rpc: vi.fn(),
    } as unknown as SupabaseClient;

    const hasil = await jalankanCatat({
      supabase,
      userId: "user-1",
      pesan: "Mengajar kuliah pagi",
      signal: controller.signal,
    });

    expect(hasil).toMatchObject({ ok: false, status: 499 });
    expect(lepasKreditTahanMock).toHaveBeenCalledTimes(1);
  });

  it("jalankanCatat melepas hold saat simpan pesan user ke chat_messages gagal", async () => {
    konteksPenggunaMock.mockResolvedValue({ teks: "<persona/>", ingatan: [] });
    const supabase = {
      from: vi.fn((tabel: string) => {
        if (tabel === "logs") {
          return {
            select: () => ({ eq: () => ({ gte: () => ({ order: async () => ({ data: [], error: null }) }) }) }),
          };
        }
        if (tabel === "chat_messages") {
          return {
            select: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: [], error: null }) }) }) }),
            insert: () => ({ select: () => ({ single: async () => ({ data: null, error: { message: "insert gagal" } }) }) }),
          };
        }
        throw new Error(`Tabel tak terduga: ${tabel}`);
      }),
      rpc: vi.fn().mockResolvedValue({ data: [], error: null }),
    } as unknown as SupabaseClient;

    const hasil = await jalankanCatat({
      supabase,
      userId: "user-1",
      pesan: "Mengajar kuliah pagi",
    });

    expect(hasil).toMatchObject({ ok: false, status: 500 });
    expect(lepasKreditTahanMock).toHaveBeenCalledTimes(1);
  });

  it("POST /api/realisasi melepas hold saat request dibatalkan tepat setelah hold", async () => {
    const controller = new AbortController();
    siapkanKreditAtauTolakMock.mockImplementationOnce(async () => {
      controller.abort();
      return { ok: true, kunciAktif: null };
    });

    const supabase = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }) },
      from: vi.fn(() => ({
        select: () => ({
          eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }),
        }),
      })),
    } as unknown as SupabaseClient;
    createClientMock.mockResolvedValue(supabase);

    const req = new Request("http://localhost:3000/api/realisasi", {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        rhkCode: "U-1",
        periode: "TW1",
        tahun: 2026,
      }),
    });

    const res = await postRealisasi(req);
    expect(res.status).toBe(499);
    expect(lepasKreditTahanMock).toHaveBeenCalledTimes(1);
  });

  it("POST /api/rencana/revisi memanggil konteksPengguna sebelum hold atau melepas hold bila konteksPengguna gagal", async () => {
    const supabase = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }) },
    } as unknown as SupabaseClient;
    createClientMock.mockResolvedValue(supabase);
    konteksPenggunaMock.mockRejectedValueOnce(new Error("gagal baca persona"));

    const req = new Request("http://localhost:3000/api/rencana/revisi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        draf: drafImporPalsu(),
        sumber: null,
        pesan: "Rapikan RHK",
        riwayat: [],
      }),
    });

    const res = await postRevisiRencana(req);
    expect(res.status).toBe(502);
    expect(siapkanKreditAtauTolakMock).not.toHaveBeenCalled();
  });
});
