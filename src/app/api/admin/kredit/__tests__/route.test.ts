import { beforeEach, describe, expect, it, vi } from "vitest";

const { wajibAdminApiMock } = vi.hoisted(() => ({
  wajibAdminApiMock: vi.fn(),
}));

vi.mock("@/lib/admin-server", () => ({ wajibAdminApi: wajibAdminApiMock }));

import { POST } from "../route";

describe("POST /api/admin/kredit (REAUDIT-11)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("meneruskan p_idempotency_key ke RPC panel_admin_koreksi_kredit", async () => {
    const rpcMock = vi.fn().mockResolvedValue({
      data: { saldo: 150 },
      error: null,
    });
    wajibAdminApiMock.mockResolvedValue({
      ok: true,
      user: { id: "admin-1", email: "admin@jejakkinerja.id" },
      supabase: { rpc: rpcMock },
    });

    const req = new Request("https://jejakkinerja.id/api/admin/kredit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "dosen@kampus.ac.id",
        jumlah: 50,
        keterangan: "Bonus kompensasi gangguan",
        idempotencyKey: "koreksi-admin-123456",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(rpcMock).toHaveBeenCalledWith("panel_admin_koreksi_kredit", {
      p_email: "dosen@kampus.ac.id",
      p_jumlah: 50,
      p_keterangan: "Bonus kompensasi gangguan",
      p_idempotency_key: "koreksi-admin-123456",
    });
  });

  it("mengembalikan 409 saat terjadi error 23505", async () => {
    const rpcMock = vi.fn().mockResolvedValue({
      data: null,
      error: { code: "23505", message: "duplicate key value violates unique constraint" },
    });
    wajibAdminApiMock.mockResolvedValue({
      ok: true,
      user: { id: "admin-1", email: "admin@jejakkinerja.id" },
      supabase: { rpc: rpcMock },
    });

    const req = new Request("https://jejakkinerja.id/api/admin/kredit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "dosen@kampus.ac.id",
        jumlah: 50,
        keterangan: "Bonus kompensasi gangguan",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(409);
  });
});
