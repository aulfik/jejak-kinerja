import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClientMock, picuWebhookMock } = vi.hoisted(() => ({
  createClientMock: vi.fn(),
  picuWebhookMock: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient: createClientMock }));
vi.mock("@/lib/webhook-server", () => ({ picuWebhookPengguna: picuWebhookMock }));

import { POST } from "../route";

const RHK_ID = "55555555-5555-4555-8555-555555555555";

describe("POST /api/realisasi/simpan (REAUDIT-18)", () => {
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
});
