import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("server-only", () => ({}));

import { ambilHariLiburRentang, bersihkanCacheHariLibur } from "../libur-server";

function buatMockSupabase(
  dataPerTahun: Record<number, { tanggal: string; nama: string; jenis: "nasional" | "cuti_bersama" }[]>,
  opsi?: { error?: string },
) {
  const panggilan: { mulai: string; akhir: string }[] = [];

  const supabase = {
    from: () => {
      let mulai = "";
      let akhir = "";
      const builder = {
        select: () => builder,
        gte: (_kolom: string, nilai: string) => {
          mulai = nilai;
          return builder;
        },
        lte: (_kolom: string, nilai: string) => {
          akhir = nilai;
          return builder;
        },
        order: async () => {
          panggilan.push({ mulai, akhir });
          if (opsi?.error) {
            return { data: null, error: { message: opsi.error } };
          }
          const tahun = Number(mulai.slice(0, 4));
          return { data: dataPerTahun[tahun] ?? [], error: null };
        },
      };
      return builder;
    },
  } as unknown as SupabaseClient;

  return { supabase, panggilan };
}

describe("ambilHariLiburRentang", () => {
  beforeEach(() => {
    bersihkanCacheHariLibur();
  });

  it("melakukan cache per tahun sehingga panggilan kedua pada tahun yang sama tidak mengkueri DB lagi", async () => {
    const { supabase, panggilan } = buatMockSupabase({
      2026: [
        { tanggal: "2026-01-01", nama: "Tahun Baru 2026", jenis: "nasional" },
        { tanggal: "2026-12-24", nama: "Cuti Bersama Natal", jenis: "cuti_bersama" },
        { tanggal: "2026-12-25", nama: "Hari Raya Natal", jenis: "nasional" },
      ],
    });

    const des = await ambilHariLiburRentang(supabase, "2026-12-01", "2026-12-31");
    expect(des.map((d) => d.tanggal)).toEqual(["2026-12-24", "2026-12-25"]);
    expect(panggilan).toHaveLength(1);

    const jan = await ambilHariLiburRentang(supabase, "2026-01-01", "2026-01-31");
    expect(jan.map((d) => d.tanggal)).toEqual(["2026-01-01"]);
    expect(panggilan).toHaveLength(1);
  });

  it("mengambil rentang lintas tahun sekaligus dan menyaring sesuai batas tanggal", async () => {
    const { supabase, panggilan } = buatMockSupabase({
      2026: [
        { tanggal: "2026-12-25", nama: "Hari Raya Natal", jenis: "nasional" },
        { tanggal: "2026-12-31", nama: "Akhir Tahun", jenis: "cuti_bersama" },
      ],
      2027: [
        { tanggal: "2027-01-01", nama: "Tahun Baru 2027", jenis: "nasional" },
        { tanggal: "2027-05-01", nama: "Hari Buruh", jenis: "nasional" },
      ],
    });

    const lintas = await ambilHariLiburRentang(supabase, "2026-12-20", "2027-01-10");
    expect(lintas.map((d) => d.tanggal)).toEqual(["2026-12-25", "2026-12-31", "2027-01-01"]);
    expect(panggilan).toHaveLength(2);
  });

  it("tidak menyimpan ke cache bila kueri DB gagal", async () => {
    const gagal = buatMockSupabase({}, { error: "Koneksi gagal" });
    const h1 = await ambilHariLiburRentang(gagal.supabase, "2026-12-01", "2026-12-31");
    expect(h1).toEqual([]);

    const sukses = buatMockSupabase({
      2026: [{ tanggal: "2026-12-25", nama: "Hari Raya Natal", jenis: "nasional" }],
    });
    const h2 = await ambilHariLiburRentang(sukses.supabase, "2026-12-01", "2026-12-31");
    expect(h2).toHaveLength(1);
    expect(sukses.panggilan).toHaveLength(1);
  });
});
