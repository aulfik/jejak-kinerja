import { beforeEach, describe, expect, it, vi } from "vitest";

const { authMock, jalankanCatatMock } = vi.hoisted(() => ({
  authMock: vi.fn(),
  jalankanCatatMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/ekstensi", () => ({
  autentikasiEkstensi: authMock,
}));
vi.mock("@/lib/catat-server", () => ({
  jalankanCatat: jalankanCatatMock,
}));

import { POST } from "../route";

describe("POST /api/ekstensi/catat", () => {
  beforeEach(() => {
    authMock.mockReset();
    jalankanCatatMock.mockReset();
  });

  it("meneruskan bearerToken ke jalankanCatat untuk klien Bearer stateless dan mengembalikan 200", async () => {
    const fakeSupabase = { auth: {} };
    authMock.mockResolvedValue({
      ok: true,
      supabase: fakeSupabase,
      user: { id: "u-ext-1", email: "asn@contoh.go.id" },
      saldo: 100,
      token: "jwt-stateless-token",
    });
    jalankanCatatMock.mockResolvedValue({
      ok: true,
      pesanId: "msg-1",
      draf: { balasan: "Siap.", entri: [] },
    });

    const req = new Request("https://jejakkinerja.id/api/ekstensi/catat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer jwt-stateless-token",
      },
      body: JSON.stringify({ pesan: "Hari ini rapat koordinasi kurikulum." }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(jalankanCatatMock).toHaveBeenCalledWith(
      expect.objectContaining({
        supabase: fakeSupabase,
        userId: "u-ext-1",
        saluran: "ekstensi",
        bearerToken: "jwt-stateless-token",
      }),
    );
  });
});
