import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { GalatAI, penyedia } from "../klien";
import {
  buatKeluaranPalsu,
  drafImporPalsu,
  drafLogPalsu,
  itemRealisasiPalsu,
  pastikanBukanVercel,
} from "../palsu";
import { SkemaDrafRencana } from "../impor";
import { SkemaDrafLog } from "../log";
import { SkemaItemRealisasi } from "../realisasi";

describe("Penyedia AI Palsu", () => {
  const envAsli = { ...process.env };

  beforeEach(() => {
    process.env = { ...envAsli };
  });

  afterEach(() => {
    process.env = envAsli;
  });

  describe("Pengaman VERCEL", () => {
    it("melempar GalatAI jika VERCEL terisi pada penyedia()", () => {
      process.env.AI_PROVIDER = "palsu";
      process.env.VERCEL = "1";
      expect(() => penyedia()).toThrow(GalatAI);
      expect(() => penyedia()).toThrow(/Vercel/i);
    });

    it("melempar GalatAI jika VERCEL terisi pada fungsi-fungsi palsu", async () => {
      process.env.VERCEL = "1";
      expect(() => pastikanBukanVercel()).toThrow(GalatAI);
      expect(() => drafImporPalsu()).toThrow(GalatAI);
      expect(() => drafLogPalsu("teks")).toThrow(GalatAI);
      expect(() => itemRealisasiPalsu("teks")).toThrow(GalatAI);
      await expect(buatKeluaranPalsu("impor", [])).rejects.toThrow(GalatAI);
    });
  });

  describe("Keluaran Tetap (saat bukan Vercel)", () => {
    beforeEach(() => {
      delete process.env.VERCEL;
      process.env.AI_PROVIDER = "palsu";
    });

    it("penyedia() mengembalikan 'palsu'", () => {
      expect(penyedia()).toBe("palsu");
    });

    it("draf impor menghasilkan skema valid dengan 3 RHK Utama dan 1 Tambahan", () => {
      const draf = drafImporPalsu();
      const hasil = SkemaDrafRencana.safeParse(draf);
      expect(hasil.success).toBe(true);
      if (!hasil.success) return;

      expect(hasil.data.tahun).toBe(2026);
      expect(hasil.data.hitungan.rhkUtamaDiDokumen).toBe(3);
      expect(hasil.data.hitungan.rhkTambahanDiDokumen).toBe(1);

      const utama = hasil.data.rhk.filter((r) => r.jenis === "Utama");
      const tambahan = hasil.data.rhk.filter((r) => r.jenis === "Tambahan");
      expect(utama).toHaveLength(3);
      expect(tambahan).toHaveLength(1);
    });

    it("draf log menghasilkan skema valid dan mengambil RHK pertama dari konteks", () => {
      const konteks = `
<rhk_aktif tahun="2026">
U-2 | Judul RHK 2
  RHK: Teks RHK 2
</rhk_aktif>
<hari_ini>2026-03-15</hari_ini>
      `;
      const draf = drafLogPalsu(konteks);
      const hasil = SkemaDrafLog.safeParse(draf);
      expect(hasil.success).toBe(true);
      if (!hasil.success) return;

      expect(hasil.data.entri).toHaveLength(1);
      expect(hasil.data.entri[0].rhkCode).toBe("U-2");
      expect(hasil.data.entri[0].tanggal).toBe("2026-03-15");
    });

    it("realisasi menghasilkan skema valid dengan rhkCode dari permintaan", () => {
      const konteks = '<rhk code="U-3" jenis="Utama">';
      const item = itemRealisasiPalsu(konteks);
      const hasil = SkemaItemRealisasi.safeParse(item);
      expect(hasil.success).toBe(true);
      if (!hasil.success) return;

      expect(hasil.data.rhkCode).toBe("U-3");
      expect(hasil.data.narasi).toContain("U-3");
      expect(hasil.data.kondisi).toBe("terisi");
    });
  });
});
