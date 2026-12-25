import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClientMock, buatKuitansiPdfMock } = vi.hoisted(() => ({
  createClientMock: vi.fn(),
  buatKuitansiPdfMock: vi.fn().mockResolvedValue(new Uint8Array([37, 80, 68, 70, 45])),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: createClientMock }));
vi.mock("@/lib/kuitansi", async (orig) => {
  const actual = await orig<typeof import("@/lib/kuitansi")>();
  return { ...actual, buatKuitansiPdf: buatKuitansiPdfMock };
});

import { GET } from "../route";

describe("GET /api/kuitansi/[id] (REAUDIT-29)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("menolak UUID invalid dan memfilter pembayaran berdasarkan user_id serta mensanitasi Content-Disposition", async () => {
    const resInvalid = await GET(new Request("https://jejakkinerja.id/api/kuitansi/x"), {
      params: Promise.resolve({ id: "------------------------------------" }),
    });
    expect(resInvalid.status).toBe(404);

    const eqCalls: [string, string][] = [];
    const chain = {
      select: () => chain,
      eq: (col: string, val: string) => {
        eqCalls.push([col, val]);
        return chain;
      },
      maybeSingle: async () => ({
        data: {
          nomor: 'JK/2026/0007"\r\n',
          paket: "Paket Dasar",
          kredit: 2000,
          nominal: 49000,
          metode: "mayar",
          referensi: "MAYAR:trx-7",
          created_at: "2026-12-25T10:00:00.000Z",
        },
        error: null,
      }),
    };
    createClientMock.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: "u-kuit-1", email: "a@b.id" } } }) },
      from: (tabel: string) =>
        tabel === "pembayaran"
          ? chain
          : {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({ data: { nama: "A", nip: null }, error: null }),
                }),
              }),
            },
    });

    const idValid = "11111111-1111-4111-8111-111111111111";
    const res = await GET(new Request(`https://jejakkinerja.id/api/kuitansi/${idValid}`), {
      params: Promise.resolve({ id: idValid }),
    });
    expect(res.status).toBe(200);
    expect(eqCalls).toContainEqual(["user_id", "u-kuit-1"]);
    const cd = res.headers.get("Content-Disposition") ?? "";
    expect(cd).not.toMatch(/[\r\n]/);
    expect(cd).toBe('attachment; filename="kuitansi-JK-2026-0007.pdf"');
  });
});
