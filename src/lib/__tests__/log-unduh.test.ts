import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ambilLogBerandaSetahun, type LogBeranda } from "@/lib/log-unduh";

function buatBaris(i: number): LogBeranda {
  return {
    id: `log-${i}`,
    rhk_id: "rhk-1",
    tanggal: `2026-01-${String((i % 28) + 1).padStart(2, "0")}`,
    nama_aktivitas: `Aktivitas ${i}`,
    kuantitas: 1,
    satuan: "Kegiatan",
    dokumen_pendukung: null,
    link_bukti: null,
    is_holiday: false,
    menunggu_rhk: false,
    diinput_portal_at: null,
  };
}

describe("ambilLogBerandaSetahun", () => {
  it("mengambil seluruh log lebih dari 1000 baris lintas halaman", async () => {
    const semua = Array.from({ length: 1250 }, (_, i) => buatBaris(i));
    const rangeMock = vi.fn(async (dari: number, sampai: number) => ({
      data: semua.slice(dari, sampai + 1),
      error: null,
    }));

    const rantai = {
      select: vi.fn(() => rantai),
      gte: vi.fn(() => rantai),
      lte: vi.fn(() => rantai),
      order: vi.fn(() => rantai),
      range: rangeMock,
    };
    const supabase = {
      from: vi.fn(() => rantai),
    } as unknown as SupabaseClient;

    const hasil = await ambilLogBerandaSetahun(supabase, 2026);
    expect(hasil).toHaveLength(1250);
    expect(rangeMock).toHaveBeenCalledTimes(2);
    expect(rangeMock).toHaveBeenNthCalledWith(1, 0, 999);
    expect(rangeMock).toHaveBeenNthCalledWith(2, 1000, 1999);
    expect(rantai.order).toHaveBeenCalled();
  });

  it("mengembalikan array kosong bila terjadi galat kueri", async () => {
    const rangeMock = vi.fn(async () => ({
      data: null,
      error: { message: "koneksi gagal" },
    }));
    const rantai = {
      select: vi.fn(() => rantai),
      gte: vi.fn(() => rantai),
      lte: vi.fn(() => rantai),
      order: vi.fn(() => rantai),
      range: rangeMock,
    };
    const supabase = {
      from: vi.fn(() => rantai),
    } as unknown as SupabaseClient;

    const hasil = await ambilLogBerandaSetahun(supabase, 2026);
    expect(hasil).toEqual([]);
  });
});
