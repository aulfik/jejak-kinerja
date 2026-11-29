import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DrafRencana } from "@/lib/ai/impor";
import {
  ambilIsianMetadata,
  bacaDrafImporLokal,
  hapusDrafImporLokal,
  kunciDrafImpor,
  simpanDrafImporLokal,
  terapkanMetadataDraf,
} from "@/lib/draf-impor";

const DRAF_CONTOH: DrafRencana = {
  dokumenDikenali: true,
  tahun: 2026,
  periode: null,
  pendekatan: "Kuantitatif",
  instansi: "Universitas Contoh",
  pegawai: {
    nama: "Aulia Fikri",
    nip: null,
    pangkatGol: null,
    jabatan: null,
    unitKerja: null,
  },
  pejabatPenilai: {
    nama: null,
    nip: null,
    pangkatGol: null,
    jabatan: null,
    unitKerja: null,
  },
  periodeEvaluasi: null,
  rhk: [
    {
      code: "U-1",
      jenis: "Utama",
      title: "Mengajar mata kuliah wajib",
      shortTitle: "Mengajar mata kuliah",
      penugasanDari: [],
      indikator: [],
      targetDeskripsi: "12 SKS",
      defaultSatuan: "SKS",
    },
  ],
  perilaku: [],
  lampiran: { dukunganSumberDaya: [], skemaPertanggungjawaban: [], konsekuensi: [] },
  hitungan: { rhkUtamaDiDokumen: 1, rhkTambahanDiDokumen: 0 },
  peringatan: [],
  dokumenLain: [],
};

describe("draf impor SKP", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k),
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("mengambil isian metadata dan menerapkan suntingan dengan validasi tahun", () => {
    const isian = ambilIsianMetadata(DRAF_CONTOH);
    expect(isian.nama).toBe("Aulia Fikri");
    expect(isian.nip).toBe("");
    expect(isian.periodeEvaluasi).toBe("");

    const gagal = terapkanMetadataDraf(DRAF_CONTOH, { ...isian, tahun: "1999" });
    expect(gagal.ok).toBe(false);

    const sukses = terapkanMetadataDraf(DRAF_CONTOH, {
      ...isian,
      nip: "19850101 201012 1 001",
      jabatan: "Lektor",
      unitKerja: "Fakultas Teknik",
      pejabatPenilai: "Prof. Dekan",
      tahun: "2026",
      periode: "1 Januari - 31 Desember 2026",
      periodeEvaluasi: "triwulanan",
    });
    expect(sukses.ok).toBe(true);
    if (sukses.ok) {
      expect(sukses.draf.pegawai.nip).toBe("19850101 201012 1 001");
      expect(sukses.draf.pegawai.jabatan).toBe("Lektor");
      expect(sukses.draf.pegawai.unitKerja).toBe("Fakultas Teknik");
      expect(sukses.draf.pejabatPenilai.nama).toBe("Prof. Dekan");
      expect(sukses.draf.periodeEvaluasi).toBe("triwulanan");
    }
  });

  it("menyimpan, membaca, dan menghapus draf per akun di localStorage", () => {
    expect(kunciDrafImpor("u-123")).toBe("jk_draf_impor_skp_u-123");

    const res = simpanDrafImporLokal("u-123", DRAF_CONTOH, "teks sumber");
    expect(res.ok).toBe(true);

    const terbaca = bacaDrafImporLokal("u-123");
    expect(terbaca?.draf.pegawai.nama).toBe("Aulia Fikri");
    expect(bacaDrafImporLokal("u-lain")).toBeNull();

    hapusDrafImporLokal("u-123");
    expect(bacaDrafImporLokal("u-123")).toBeNull();
  });

  it("memotong sumber mentah bila payload terlalu besar agar RHK tetap tersimpan", () => {
    const sumberBesar = "x".repeat(250_000);
    const res = simpanDrafImporLokal("u-1", DRAF_CONTOH, sumberBesar);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.tersimpan.sumber).toBeNull();
      expect(res.tersimpan.draf.rhk).toHaveLength(1);
    }
  });
});
