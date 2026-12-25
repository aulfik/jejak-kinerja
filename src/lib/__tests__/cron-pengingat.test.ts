import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("server-only", () => ({}));

import { kirimPengingatHarianKosong } from "@/lib/cron-server";
import { bersihkanCacheHariLibur } from "@/lib/libur-server";

interface MockDbOpsi {
  libur?: { tanggal: string; nama: string; jenis: "nasional" | "cuti_bersama" }[];
  rencana?: { user_id: string; periode: string | null }[];
  logs?: { user_id: string; tanggal: string; is_holiday: boolean }[];
  telegram?: { user_id: string; chat_id: number; aktif: boolean }[];
  profiles?: { id: string; onboarding: unknown }[];
  notifikasiAda?: { user_id: string }[];
}

function buatMockSupabase(opsi: MockDbOpsi) {
  const upserts: unknown[] = [];

  const selectArgs: Record<string, string[]> = {};

  function builderTabel(tabel: string) {
    let hasilData: unknown[] = [];
    if (tabel === "hari_libur") hasilData = opsi.libur ?? [];
    else if (tabel === "rencana_skp") hasilData = opsi.rencana ?? [];
    else if (tabel === "logs") hasilData = opsi.logs ?? [];
    else if (tabel === "telegram_tautan") hasilData = opsi.telegram ?? [];
    else if (tabel === "profiles") hasilData = opsi.profiles ?? [];
    else if (tabel === "notifikasi") hasilData = opsi.notifikasiAda ?? [];

    const q = {
      select: (kolom?: string) => {
        if (kolom) selectArgs[tabel] = [...(selectArgs[tabel] ?? []), kolom];
        return q;
      },
      eq: () => q,
      in: () => q,
      gte: () => q,
      lte: () => q,
      order: () => q,
      range: async (dari: number, sampai: number) => ({
        data: hasilData.slice(dari, sampai + 1),
        error: null,
      }),
      upsert: async (payload: unknown) => {
        upserts.push(payload);
        return { error: null };
      },
      then: (resolve: (v: { data: unknown[]; error: null }) => void) =>
        resolve({ data: hasilData, error: null }),
    };
    return q;
  }

  return {
    supabase: {
      from: (tabel: string) => builderTabel(tabel),
    } as unknown as SupabaseClient,
    upserts,
  };
}

describe("kirimPengingatHarianKosong", () => {
  beforeEach(() => {
    bersihkanCacheHariLibur();
  });

  it("melewati akhir pekan tanpa memeriksa pengguna", async () => {
    const { supabase } = buatMockSupabase({});
    const kirimTelegram = vi.fn().mockResolvedValue(true);

    const hasil = await kirimPengingatHarianKosong(supabase, {
      hariIni: "2026-12-19", // Sabtu
      kirimTelegram,
    });

    expect(hasil.ok).toBe(true);
    expect(hasil.dilewati).toBe(true);
    expect(hasil.alasan).toBe("Akhir pekan");
    expect(kirimTelegram).not.toHaveBeenCalled();
  });

  it("melewati hari libur SKB nasional", async () => {
    const { supabase } = buatMockSupabase({
      libur: [{ tanggal: "2026-12-25", nama: "Hari Raya Natal", jenis: "nasional" }],
    });
    const kirimTelegram = vi.fn().mockResolvedValue(true);

    const hasil = await kirimPengingatHarianKosong(supabase, {
      hariIni: "2026-12-25", // Jumat
      kirimTelegram,
    });

    expect(hasil.ok).toBe(true);
    expect(hasil.dilewati).toBe(true);
    expect(hasil.alasan).toContain("Hari Raya Natal");
    expect(kirimTelegram).not.toHaveBeenCalled();
  });

  it("membuat notifikasi dan mengirim Telegram hanya bagi pengguna aktif yang belum opt-out, bukan cuti, dan belum dikirimi hari ini", async () => {
    const { supabase, upserts } = buatMockSupabase({
      rencana: [
        { user_id: "u-kirim", periode: "1 Januari - 31 Desember 2026" },
        { user_id: "u-cuti", periode: "1 Januari - 31 Desember 2026" },
        { user_id: "u-optout", periode: "1 Januari - 31 Desember 2026" },
        { user_id: "u-sudah", periode: "1 Januari - 31 Desember 2026" },
        { user_id: "u-penuh", periode: "1 Januari - 31 Desember 2026" },
      ],
      logs: [
        // u-cuti sedang cuti hari ini (16 Des)
        { user_id: "u-cuti", tanggal: "2026-12-16", is_holiday: true },
        // u-penuh terisi Senin-Rabu (14, 15, 16 Des)
        { user_id: "u-penuh", tanggal: "2026-12-14", is_holiday: false },
        { user_id: "u-penuh", tanggal: "2026-12-15", is_holiday: false },
        { user_id: "u-penuh", tanggal: "2026-12-16", is_holiday: false },
      ],
      telegram: [
        { user_id: "u-kirim", chat_id: 1001, aktif: true },
        { user_id: "u-optout", chat_id: 1002, aktif: true },
        { user_id: "u-sudah", chat_id: 1003, aktif: true },
      ],
      profiles: [
        { id: "u-kirim", onboarding: {} },
        { id: "u-optout", onboarding: { pengingat_telegram_nonaktif: true } },
      ],
      notifikasiAda: [{ user_id: "u-sudah" }],
    });
    const kirimTelegram = vi.fn().mockResolvedValue(true);

    const hasil = await kirimPengingatHarianKosong(supabase, {
      hariIni: "2026-12-16", // Rabu
      asalUrl: "https://jejakkinerja.id",
      kirimTelegram,
    });

    expect(hasil.ok).toBe(true);
    expect(hasil.penggunaDiperiksa).toBe(5);
    expect(hasil.penggunaKosong).toBe(3); // u-kirim, u-optout, u-sudah
    expect(hasil.notifikasiDibuat).toBe(2); // u-kirim, u-optout
    expect(hasil.sudahTerkirimSebelumnya).toBe(1); // u-sudah
    expect(hasil.telegramTerkirim).toBe(1); // u-kirim
    expect(hasil.telegramDilewatiOptOut).toBe(1); // u-optout
    expect(upserts).toHaveLength(2);
    expect(kirimTelegram).toHaveBeenCalledTimes(1);
    expect(kirimTelegram.mock.calls[0][0].chatId).toBe(1001);
    expect(kirimTelegram.mock.calls[0][0].text).toContain("Minggu ini 3 hari kerja belum ada log:");
  });
});
