import { beforeEach, describe, expect, it, vi } from "vitest";

const { serverSupabaseMock, cookiesMock } = vi.hoisted(() => ({
  serverSupabaseMock: vi.fn(),
  cookiesMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  return { ...actual, cache: <T extends (...args: unknown[]) => unknown>(fn: T) => fn };
});
vi.mock("next/headers", () => ({ cookies: cookiesMock }));
vi.mock("@/lib/sesi-server", () => ({ serverSupabase: serverSupabaseMock }));
vi.mock("@/lib/periode", () => ({ hariIniJakarta: () => "2026-12-25" }));

import { konteksTahun } from "@/lib/tahun-server";

describe("konteksTahun (REAUDIT-21)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("memakai RPC ringkasan_tahun_log_saya agar seluruh tahun dan logCount akurat melampaui 1000 baris", async () => {
    cookiesMock.mockResolvedValue({ get: (k: string) => (k === "skp_tahun" ? { value: "2024" } : undefined) });
    const rpcMock = vi.fn().mockResolvedValue({
      data: [
        { tahun: 2026, jumlah: 1200 },
        { tahun: 2025, jumlah: 1100 },
        { tahun: 2024, jumlah: 42 },
      ],
      error: null,
    });
    serverSupabaseMock.mockResolvedValue({
      from: (tabel: string) => {
        if (tabel === "rencana_skp") {
          return {
            select: () => ({
              eq: async () => ({ data: [{ tahun: 2026 }], error: null }),
            }),
          };
        }
        throw new Error(`Tidak seharusnya query langsung ke ${tabel} bila RPC sukses`);
      },
      rpc: rpcMock,
    });

    const hasil = await konteksTahun();
    expect(rpcMock).toHaveBeenCalledWith("ringkasan_tahun_log_saya");
    expect(hasil.tahun).toBe(2024);
    expect(hasil.logCount).toBe(42);
    expect(hasil.denganLog).toEqual(expect.arrayContaining([2026, 2025, 2024]));
  });
});
