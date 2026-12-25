import { describe, expect, it, vi } from "vitest";
import { ambilSemuaHalaman } from "@/lib/paginasi-supabase";

describe("ambilSemuaHalaman (REAUDIT-21)", () => {
  it("mengambil seluruh baris lintas halaman melampaui batas 1000 baris PostgREST", async () => {
    const totalBaris = 2350;
    const semua = Array.from({ length: totalBaris }, (_, i) => ({ id: i + 1 }));
    const rangeMock = vi.fn(async (dari: number, sampai: number) => ({
      data: semua.slice(dari, sampai + 1),
      error: null,
    }));

    const hasil = await ambilSemuaHalaman<{ id: number }>(rangeMock, 1000);
    expect(hasil.error).toBeNull();
    expect(hasil.data).toHaveLength(totalBaris);
    expect(rangeMock).toHaveBeenCalledTimes(3);
    expect(rangeMock).toHaveBeenNthCalledWith(1, 0, 999);
    expect(rangeMock).toHaveBeenNthCalledWith(2, 1000, 1999);
    expect(rangeMock).toHaveBeenNthCalledWith(3, 2000, 2999);
  });

  it("mengembalikan error bila salah satu halaman gagal", async () => {
    const hasil = await ambilSemuaHalaman(async (dari) => {
      if (dari === 0) return { data: Array.from({ length: 1000 }, (_, i) => ({ id: i })), error: null };
      return { data: null, error: { message: "db timeout" } };
    }, 1000);
    expect(hasil.error).toEqual({ message: "db timeout" });
  });
});
