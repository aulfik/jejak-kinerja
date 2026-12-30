import { beforeEach, describe, expect, it, vi } from "vitest";

const { authMock } = vi.hoisted(() => ({ authMock: vi.fn() }));

vi.mock("@/lib/ekstensi", () => ({
  autentikasiEkstensi: authMock,
}));

import { POST } from "../route";

const RHK_ID = "11111111-1111-4111-8111-111111111111";
const RHK_ASING = "22222222-2222-4222-8222-222222222222";

function buatQuery(hasil: { data: unknown; error?: unknown }) {
  const q: Record<string, unknown> = {
    select: () => q,
    eq: () => q,
    in: () => q,
    then: (resolve: (v: unknown) => void, reject?: (e: unknown) => void) => Promise.resolve(hasil).then(resolve, reject),
  };
  return q;
}

describe("POST /api/ekstensi/impor/realisasi", () => {
  beforeEach(() => {
    authMock.mockReset();
  });

  it("mengembalikan 401 bila belum terautentikasi", async () => {
    authMock.mockResolvedValue({ ok: false, status: 401, galat: "Masuk dulu.", kode: "masuk" });
    const req = new Request("https://jejakkinerja.id/api/ekstensi/impor/realisasi", {
      method: "POST",
      body: JSON.stringify({ tahun: 2026, periode: "Tahunan", items: [{ rhkId: RHK_ID, teks: "Halo" }] }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("mengembalikan 400 bila payload tidak valid", async () => {
    authMock.mockResolvedValue({
      ok: true,
      user: { id: "u-1", email: "asn@contoh.go.id" },
      saldo: 1500,
      supabase: { from: () => buatQuery({ data: [] }) },
    });
    const req = new Request("https://jejakkinerja.id/api/ekstensi/impor/realisasi", {
      method: "POST",
      body: JSON.stringify({ tahun: 2026, periode: "Tahunan", items: [{ rhkId: RHK_ID }] }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("mengembalikan 404 bila rhkId bukan milik rencana aktif tahun tersebut", async () => {
    authMock.mockResolvedValue({
      ok: true,
      user: { id: "u-1", email: "asn@contoh.go.id" },
      saldo: 1500,
      supabase: { from: () => buatQuery({ data: [] }) },
    });
    const req = new Request("https://jejakkinerja.id/api/ekstensi/impor/realisasi", {
      method: "POST",
      body: JSON.stringify({ tahun: 2026, periode: "Tahunan", items: [{ rhkId: RHK_ASING, teks: "Isi" }] }),
    });
    const res = await POST(req);
    expect(res.status).toBe(404);
  });

  it("menyimpan realisasi Tahunan (upsert teks dan update link_bukti)", async () => {
    const upsertCalls: unknown[] = [];
    const updateCalls: unknown[] = [];
    authMock.mockResolvedValue({
      ok: true,
      user: { id: "u-1", email: "asn@contoh.go.id" },
      saldo: 1500,
      supabase: {
        from: (tabel: string) => {
          if (tabel === "rhk") {
            return {
              select: () => ({
                in: () => ({
                  eq: () => ({
                    eq: async () => ({ data: [{ id: RHK_ID }], error: null }),
                  }),
                }),
              }),
              update: (payload: unknown) => {
                updateCalls.push(payload);
                return {
                  eq: async () => ({ error: null }),
                };
              },
            };
          }
          if (tabel === "realisasi") {
            return {
              upsert: async (rows: unknown, opts: unknown) => {
                upsertCalls.push({ rows, opts });
                return { error: null };
              },
            };
          }
          return buatQuery({ data: [] });
        },
      },
    });

    const req = new Request("https://jejakkinerja.id/api/ekstensi/impor/realisasi", {
      method: "POST",
      body: JSON.stringify({
        tahun: 2026,
        periode: "Tahunan",
        items: [
          {
            rhkId: RHK_ID,
            teks: "Capaian kumulatif Januari–Desember 2026.",
            linkBukti: "https://drive.google.com/drive/folders/uji-tahunan",
          },
        ],
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ tersimpan: 1, periode: "Tahunan", tahun: 2026 });
    expect(upsertCalls).toEqual([
      {
        rows: [
          {
            user_id: "u-1",
            rhk_id: RHK_ID,
            indikator_kunci: "",
            periode: "Tahunan",
            tahun: 2026,
            teks: "Capaian kumulatif Januari–Desember 2026.",
          },
        ],
        opts: { onConflict: "rhk_id,indikator_kunci,periode,tahun" },
      },
    ]);
    expect(updateCalls).toEqual([{ link_bukti: "https://drive.google.com/drive/folders/uji-tahunan" }]);
  });
});
