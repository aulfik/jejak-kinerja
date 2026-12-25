import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DrafRencana } from "@/lib/ai/impor";

vi.mock("server-only", () => ({}));

import { simpanRencanaDariDraf } from "@/lib/rencana-server";

describe("simpanRencanaDariDraf (REAUDIT-22)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mengembalikan ok=false saat RPC pindahkan_ke_versi_baru gagal dan tidak memanggil profiles.update({}) kosong", async () => {
    const profileUpdateMock = vi.fn().mockReturnValue({ eq: async () => ({ error: null }) });
    const supabase = {
      from: (tabel: string) => {
        if (tabel === "rencana_skp") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: { id: "ren-lama", versi: 1 },
                    error: null,
                  }),
                }),
              }),
            }),
            update: () => ({
              eq: async () => ({ error: null }),
            }),
            insert: () => ({
              select: () => ({
                single: async () => ({ data: { id: "ren-baru" }, error: null }),
              }),
            }),
          };
        }
        if (tabel === "rhk") {
          return {
            select: () => ({
              eq: () => ({
                not: async () => ({ data: [], error: null }),
              }),
            }),
            insert: async () => ({ error: null }),
          };
        }
        if (tabel === "rhk_nonaktif") {
          return {
            select: () => ({
              eq: async () => ({ data: [], error: null }),
            }),
          };
        }
        if (tabel === "profiles") {
          return { update: profileUpdateMock };
        }
        throw new Error(`Tabel tak terduga: ${tabel}`);
      },
      rpc: vi.fn().mockResolvedValue({ data: null, error: { message: "rpc gagal" } }),
    } as unknown as SupabaseClient;

    const draf: DrafRencana = {
      dokumenDikenali: true,
      tahun: 2026,
      periode: "Januari - Desember 2026",
      pendekatan: "kuantitatif",
      instansi: null,
      pegawai: { nama: null, nip: null, pangkatGol: null, jabatan: null, unitKerja: null },
      pejabatPenilai: { nama: null, nip: null, pangkatGol: null, jabatan: null, unitKerja: null },
      periodeEvaluasi: "triwulanan",
      rhk: [
        {
          code: "U-1",
          jenis: "Utama",
          shortTitle: "Pengajaran",
          title: "Melaksanakan pengajaran mata kuliah wajib",
          penugasanDari: [],
          indikator: [],
          targetDeskripsi: "",
          defaultSatuan: "Kegiatan",
        },
      ],
      perilaku: [],
      lampiran: { dukunganSumberDaya: [], skemaPertanggungjawaban: [], konsekuensi: [] },
      hitungan: { rhkUtamaDiDokumen: 1, rhkTambahanDiDokumen: 0 },
      peringatan: [],
      dokumenLain: [],
    };

    const hasil = await simpanRencanaDariDraf(supabase, "u-1", draf);
    expect(hasil.ok).toBe(false);
    expect(profileUpdateMock).not.toHaveBeenCalled();
  });
});
