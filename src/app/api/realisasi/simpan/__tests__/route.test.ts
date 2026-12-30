import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClientMock, picuWebhookMock } = vi.hoisted(() => ({
  createClientMock: vi.fn(),
  picuWebhookMock: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: createClientMock,
}));
vi.mock("@/lib/webhook-server", () => ({
  picuWebhookPengguna: picuWebhookMock,
}));

import { POST } from "../route";

const RHK_ID = "11111111-1111-4111-8111-111111111111";

describe("POST /api/realisasi/simpan (REAUDIT-18 & onConflict multi-portal)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("menolak 400 bila RHK berasal dari rencana arsip atau tahun berbeda", async () => {
    const upsertMock = vi.fn();
    createClientMock.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: "u-1" } } }) },
      from: (tabel: string) => {
        if (tabel === "rhk") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: RHK_ID, rencana_skp: { status: "arsip", tahun: 2025 } },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (tabel === "realisasi") return { upsert: upsertMock };
        throw new Error(`Tabel tak terduga: ${tabel}`);
      },
    });

    const req = new Request("https://jejakkinerja.id/api/realisasi/simpan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rhkId: RHK_ID, periode: "TW1", tahun: 2026, teks: "Narasi uji" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(upsertMock).not.toHaveBeenCalled();
  });

  it("menormalisasi teks spasi saja menjadi string kosong saat upsert", async () => {
    const upsertMock = vi.fn().mockResolvedValue({ error: null });
    createClientMock.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: "u-1" } } }) },
      from: (tabel: string) => {
        if (tabel === "rhk") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: RHK_ID, rencana_skp: { status: "aktif", tahun: 2026 } },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (tabel === "realisasi") return { upsert: upsertMock };
        throw new Error(`Tabel tak terduga: ${tabel}`);
      },
    });

    const req = new Request("https://jejakkinerja.id/api/realisasi/simpan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rhkId: RHK_ID, periode: "TW1", tahun: 2026, teks: "    " }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(upsertMock).toHaveBeenCalledWith(
      expect.objectContaining({ teks: "" }),
      expect.anything(),
    );
  });

  it("memakai onConflict rhk_id,indikator_kunci,periode,tahun dan indikator_kunci '' pada jalur utama maupun fallback 42703", async () => {
    const panggilanUpsert: { rows: unknown; opts: unknown }[] = [];
    let attempt = 0;
    createClientMock.mockResolvedValue({
      auth: {
        getUser: async () => ({ data: { user: { id: "u-1" } } }),
      },
      from: (tabel: string) => {
        if (tabel === "rhk") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: RHK_ID, rencana_skp: { status: "aktif", tahun: 2026 } },
                }),
              }),
            }),
          };
        }
        if (tabel === "realisasi") {
          return {
            upsert: async (rows: unknown, opts: unknown) => {
              panggilanUpsert.push({ rows, opts });
              attempt += 1;
              if (attempt === 1) return { error: { code: "42703" } };
              return { error: null };
            },
          };
        }
        throw new Error(`Tabel tak terduga: ${tabel}`);
      },
    });

    const req = new Request("https://jejakkinerja.id/api/realisasi/simpan", {
      method: "POST",
      body: JSON.stringify({
        rhkId: RHK_ID,
        periode: "TW4",
        tahun: 2026,
        teks: "Realisasi uji",
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(panggilanUpsert).toHaveLength(2);
    for (const p of panggilanUpsert) {
      expect(p.opts).toEqual({ onConflict: "rhk_id,indikator_kunci,periode,tahun" });
      expect(p.rows).toMatchObject({ indikator_kunci: "" });
    }
  });
});
