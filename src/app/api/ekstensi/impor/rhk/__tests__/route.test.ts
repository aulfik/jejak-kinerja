import { beforeEach, describe, expect, it, vi } from "vitest";

const { authMock, simpanRencanaMock } = vi.hoisted(() => ({
  authMock: vi.fn(),
  simpanRencanaMock: vi.fn(),
}));

vi.mock("@/lib/ekstensi", () => ({
  autentikasiEkstensi: authMock,
}));

vi.mock("@/lib/rencana-server", () => ({
  simpanRencanaDariDraf: simpanRencanaMock,
}));

import { POST } from "../route";

describe("POST /api/ekstensi/impor/rhk", () => {
  beforeEach(() => {
    authMock.mockReset();
    simpanRencanaMock.mockReset();
  });

  it("mode ganti meneruskan pejabatPenilai, perilaku, lampiran, indikatorTerstruktur dan selalu membuang NIP", async () => {
    authMock.mockResolvedValue({ ok: true, user: { id: "u-1" }, supabase: {} });
    simpanRencanaMock.mockResolvedValue({ ok: true, id: "ren-baru", jumlahRhk: 1, diarsipkan: false, pindah: null });

    const req = new Request("https://jejakkinerja.id/api/ekstensi/impor/rhk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tahun: 2026,
        mode: "ganti",
        periode: "01 Januari 2026 - 31 Desember 2026",
        pendekatan: "Kualitatif",
        pegawai: { nama: "Dr. Rina", nip: "198801012015042001", jabatan: "Lektor", unitKerja: "FT" },
        pejabatPenilai: { nama: "Prof. Hendra", nip: "197205121999031002", jabatan: "Dekan", unitKerja: "FT" },
        perilaku: [{ aspek: "Akuntabel", butir: ["Jujur"], ekspektasiKhusus: "Tepat waktu" }],
        lampiran: { dukunganSumberDaya: ["Lab"], skemaPertanggungjawaban: [], konsekuensi: [] },
        rhk: [
          {
            code: "U-1",
            jenis: "Utama",
            title: "Melaksanakan perkuliahan",
            indikator: ["Persentase perkuliahan 100%"],
            indikatorTerstruktur: [{ teks: "Persentase perkuliahan 100%", aspek: ["kualitas"], targetTeks: "100%" }],
          },
        ],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ id: "ren-baru", jumlahRhk: 1, mode: "ganti" });
    expect(simpanRencanaMock).toHaveBeenCalledTimes(1);
    const draf = simpanRencanaMock.mock.calls[0][2];
    expect(draf.pegawai.nip).toBeNull();
    expect(draf.pejabatPenilai).toMatchObject({ nama: "Prof. Hendra", nip: null });
    expect(draf.pendekatan).toBe("Kualitatif");
    expect(draf.perilaku).toHaveLength(1);
    expect(draf.lampiran.dukunganSumberDaya).toEqual(["Lab"]);
    expect(draf.rhk[0].indikator[0]).toMatchObject({
      teks: "Persentase perkuliahan 100%",
      aspek: ["kualitas"],
      catatan: "Target: 100%",
    });
  });

  it("mode sinkron memperbarui RHK terpilih secara in-place, menambah RHK baru, tanpa menghapus RHK hanyaDb", async () => {
    const updateRhkCalls: { data: unknown; id: string }[] = [];
    const insertRhkCalls: unknown[] = [];
    const updateDokCalls: unknown[] = [];

    const supabaseMock = {
      from: (tabel: string) => {
        if (tabel === "rencana_skp") {
          const dokAsli = { pegawai: { nama: "Dr. Rina", nip: null }, perilaku: [] };
          const q: Record<string, unknown> = {
            select: () => q,
            eq: () => q,
            order: () => q,
            limit: async () => ({ data: [{ id: "ren-2026", dokumen: dokAsli }] }),
            maybeSingle: async () => ({ data: { id: "ren-2026", dokumen: dokAsli } }),
            update: (payload: Record<string, unknown>) => {
              updateDokCalls.push(payload);
              return { eq: async () => ({ error: null }) };
            },
          };
          return q;
        }
        if (tabel === "rhk") {
          const existing = [
            { id: "id-u1", code: "U-1", jenis: "Utama", title: "Melaksanakan perkuliahan", urutan: 1, indikator: ["Lama"], indikator_terstruktur: [] },
            { id: "id-t9", code: "T-1", jenis: "Tambahan", title: "Panitia Wisuda Lokal", urutan: 2, indikator: ["SK"], indikator_terstruktur: [] },
          ];
          const q: Record<string, unknown> = {
            select: () => q,
            eq: async () => ({ data: existing, error: null }),
            update: (payload: Record<string, unknown>) => ({
              eq: async (_col: string, id: string) => {
                updateRhkCalls.push({ data: payload, id });
                return { error: null };
              },
            }),
            insert: async (rows: unknown) => {
              insertRhkCalls.push(rows);
              return { error: null };
            },
          };
          return q;
        }
        return {
          update: () => ({ eq: async () => ({ error: null }) }),
        };
      },
    };

    authMock.mockResolvedValue({ ok: true, user: { id: "u-1" }, supabase: supabaseMock });

    const req = new Request("https://jejakkinerja.id/api/ekstensi/impor/rhk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tahun: 2026,
        mode: "sinkron",
        pejabatPenilai: { nama: "Prof. Baru", nip: "197001011998031001", jabatan: "Rektor", unitKerja: "Univ" },
        perbaruiMetadata: ["pejabatPenilai"],
        rhk: [
          {
            rhkId: "00000000-0000-4000-8000-000000000001",
            code: "U-1",
            jenis: "Utama",
            title: "Melaksanakan perkuliahan",
            indikator: ["Lama", "Baru dari OSDM"],
          },
          {
            code: "T-1",
            jenis: "Tambahan",
            title: "Tim Akreditasi Internasional",
            indikator: ["Laporan Task Force"],
          },
        ],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({
      id: "ren-2026",
      mode: "sinkron",
      ditambahkan: 1,
      diperbarui: 1,
      metadataDiperbarui: ["pejabatPenilai"],
      jumlahRhk: 2,
    });

    // U-1 diperbarui in-place berdasarkan cocokkan judul ke id-u1, bukan menghapus/membuat ulang.
    expect(updateRhkCalls).toHaveLength(1);
    expect(updateRhkCalls[0].id).toBe("id-u1");
    // RHK baru Tambahan otomatis memakai kode berikutnya (T-2) agar tidak menabrak T-1 (hanyaDb).
    expect(insertRhkCalls).toHaveLength(1);
    expect((insertRhkCalls[0] as { code: string; urutan: number }[])[0]).toMatchObject({
      code: "T-2",
      urutan: 3,
    });
    // Metadata pejabatPenilai tersimpan dengan nip: null.
    expect(updateDokCalls).toHaveLength(1);
    expect((updateDokCalls[0] as { dokumen: { pejabatPenilai: { nama: string; nip: null } } }).dokumen.pejabatPenilai).toMatchObject({
      nama: "Prof. Baru",
      nip: null,
    });
  });

  it("mode sinkron mengizinkan pembaruan metadata saja dan fallback ke simpanRencanaDariDraf bila rencana belum ada", async () => {
    authMock.mockResolvedValue({
      ok: true,
      user: { id: "u-1" },
      supabase: {
        from: () => {
          const q: Record<string, unknown> = {
            select: () => q,
            eq: () => q,
            order: () => q,
            limit: async () => ({ data: [{ id: "ren-2026", dokumen: {} }] }),
            maybeSingle: async () => ({ data: { id: "ren-2026", dokumen: {} } }),
            update: () => ({ eq: async () => ({ error: null }) }),
          };
          return q;
        },
      },
    });

    const resMetaOnly = await POST(
      new Request("https://jejakkinerja.id/api/ekstensi/impor/rhk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tahun: 2026,
          mode: "sinkron",
          perilaku: [{ aspek: "Kolaboratif", butir: ["Bekerja sama"], ekspektasiKhusus: "Sinergi" }],
          perbaruiMetadata: ["perilaku"],
          rhk: [],
        }),
      }),
    );
    expect(resMetaOnly.status).toBe(200);
    expect(await resMetaOnly.json()).toMatchObject({
      mode: "sinkron",
      ditambahkan: 0,
      diperbarui: 0,
      metadataDiperbarui: ["perilaku"],
    });

    // Jika rencana tahun belum ada, sinkron otomatis membuat Rencana baru via simpanRencanaDariDraf.
    authMock.mockResolvedValue({
      ok: true,
      user: { id: "u-1" },
      supabase: {
        from: () => {
          const q: Record<string, unknown> = {
            select: () => q,
            eq: () => q,
            order: () => q,
            limit: async () => ({ data: [] }),
            maybeSingle: async () => ({ data: null }),
          };
          return q;
        },
      },
    });
    simpanRencanaMock.mockResolvedValue({ ok: true, id: "ren-2027", jumlahRhk: 1, diarsipkan: false, pindah: null });

    const resBaru = await POST(
      new Request("https://jejakkinerja.id/api/ekstensi/impor/rhk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tahun: 2027,
          mode: "sinkron",
          rhk: [{ code: "U-1", jenis: "Utama", title: "RHK Tahun 2027", indikator: ["Indikator 1"] }],
        }),
      }),
    );
    expect(resBaru.status).toBe(200);
    expect(await resBaru.json()).toMatchObject({ id: "ren-2027", mode: "ganti" });
    expect(simpanRencanaMock).toHaveBeenCalledTimes(1);
  });
});
