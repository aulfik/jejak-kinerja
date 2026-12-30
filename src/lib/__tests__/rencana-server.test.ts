import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DrafRencana } from "@/lib/ai/impor";

vi.mock("server-only", () => ({}));

import { simpanRencanaDariDraf } from "@/lib/rencana-server";

describe("simpanRencanaDariDraf (REAUDIT-22 & multi-portal)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mengembalikan ok=false saat RPC pindahkan_ke_versi_baru gagal dan tidak memanggil profiles.update({}) kosong", async () => {
    const profileUpdateMock = vi.fn().mockReturnValue({
      eq: () => ({
        is: async () => ({ error: null }),
        then: (resolve: (v: unknown) => void) => resolve({ error: null }),
      }),
    });
    const supabase = {
      from: (tabel: string) => {
        if (tabel === "rencana_skp") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  eq: () => ({
                    order: () => ({
                      limit: async () => ({
                        data: [{ id: "ren-lama", versi: 1 }],
                        error: null,
                      }),
                    }),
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

  it("mode skp_baru tidak mengarsipkan SKP lain, memakai versi 1, dan menolak duplikat BKN tanpa eksternal_id", async () => {
    const updateRencanaMock = vi.fn();
    const insertRencanaMock = vi.fn();
    const profileUpdateMock = vi.fn().mockReturnValue({
      eq: () => ({
        is: async () => ({ error: null }),
      }),
    });
    const supabase = {
      from: (tabel: string) => {
        if (tabel === "rencana_skp") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  eq: async () => ({
                    data: [
                      {
                        id: "bkn-lama",
                        periode_mulai: "2026-01-01",
                        periode_akhir: "2026-06-30",
                        label_periode: "Jan - Jun 2026",
                      },
                    ],
                    error: null,
                  }),
                }),
              }),
            }),
            update: updateRencanaMock,
            insert: (payload: unknown) => {
              insertRencanaMock(payload);
              return {
                select: () => ({
                  single: async () => ({ data: { id: "bkn-baru" }, error: null }),
                }),
              };
            },
          };
        }
        if (tabel === "rhk") {
          return { insert: async () => ({ error: null }) };
        }
        if (tabel === "profiles") {
          return { update: profileUpdateMock };
        }
        throw new Error(`Tabel tak terduga: ${tabel}`);
      },
      rpc: vi.fn(),
    } as unknown as SupabaseClient;

    const draf: DrafRencana = {
      dokumenDikenali: true,
      tahun: 2026,
      periode: "Jul - Des 2026",
      pendekatan: "Kuantitatif",
      instansi: null,
      pegawai: { nama: null, nip: null, pangkatGol: null, jabatan: null, unitKerja: null },
      pejabatPenilai: { nama: null, nip: null, pangkatGol: null, jabatan: null, unitKerja: null },
      periodeEvaluasi: "bulanan",
      rhk: [
        {
          code: "U-1",
          jenis: "Utama",
          shortTitle: "Layanan",
          title: "Melaksanakan layanan kepegawaian",
          penugasanDari: [],
          indikator: [],
          targetDeskripsi: "",
          defaultSatuan: "Dokumen",
        },
      ],
      perilaku: [],
      lampiran: { dukunganSumberDaya: [], skemaPertanggungjawaban: [], konsekuensi: [] },
      hitungan: { rhkUtamaDiDokumen: 1, rhkTambahanDiDokumen: 0 },
      peringatan: [],
      dokumenLain: [],
    };

    const dup = await simpanRencanaDariDraf(supabase, "u-1", draf, {
      modeSimpan: "skp_baru",
      portal: "bkn",
      periodeMulai: "2026-01-01",
      periodeAkhir: "2026-06-30",
      labelPeriode: "Jan - Jun 2026",
    });
    expect(dup.ok).toBe(false);
    expect(updateRencanaMock).not.toHaveBeenCalled();

    const ok = await simpanRencanaDariDraf(supabase, "u-1", draf, {
      modeSimpan: "skp_baru",
      portal: "bkn",
      periodeMulai: "2026-07-01",
      periodeAkhir: "2026-12-31",
      labelPeriode: "Jul - Des 2026",
      statusPortal: "Persetujuan",
    });
    expect(ok.ok).toBe(true);
    expect(updateRencanaMock).not.toHaveBeenCalled();
    expect(insertRencanaMock).toHaveBeenCalledWith(
      expect.objectContaining({
        versi: 1,
        portal: "bkn",
        status_portal: "persetujuan",
      }),
    );
    expect(profileUpdateMock).toHaveBeenCalledWith({ portal_bawaan: "bkn" });
  });
});
