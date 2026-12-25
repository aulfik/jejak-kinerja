import { beforeEach, describe, expect, it, vi } from "vitest";

const { wajibAdminApiMock, serviceSupabaseMock } = vi.hoisted(() => ({
  wajibAdminApiMock: vi.fn(),
  serviceSupabaseMock: vi.fn(),
}));

vi.mock("@/lib/admin-server", () => ({ wajibAdminApi: wajibAdminApiMock }));
vi.mock("@/lib/supabase/service", () => ({ serviceSupabase: serviceSupabaseMock }));
vi.mock("@/lib/ai-penyedia-server", () => ({ ujiKoneksiPenyediaServer: vi.fn() }));

import { POST } from "../route";

const PENYEDIA_ID = "22222222-2222-4222-8222-222222222222";

describe("POST /api/admin/penyedia-ai/uji (REAUDIT-10)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("tidak memanggil RPC panel_admin_ambil_ciphertext_penyedia_ai dan mengembalikan 503 bila serviceSupabase tidak tersedia", async () => {
    const rpcMock = vi.fn();
    wajibAdminApiMock.mockResolvedValue({
      ok: true,
      user: { id: "admin-1", email: "admin@jejakkinerja.id" },
      supabase: { rpc: rpcMock },
    });
    serviceSupabaseMock.mockReturnValue(null);

    const req = new Request("https://jejakkinerja.id/api/admin/penyedia-ai/uji", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: PENYEDIA_ID }),
    });

    const res = await POST(req);
    expect(res.status).toBe(503);
    expect(rpcMock).not.toHaveBeenCalledWith("panel_admin_ambil_ciphertext_penyedia_ai", expect.anything());
  });
});
