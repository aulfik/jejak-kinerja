import { beforeEach, describe, expect, it, vi } from "vitest";

const { wajibAdminApiMock } = vi.hoisted(() => ({
  wajibAdminApiMock: vi.fn(),
}));

vi.mock("@/lib/admin-server", () => ({ wajibAdminApi: wajibAdminApiMock }));

import { POST } from "../route";

describe("POST /api/admin/pembayaran (REAUDIT-11)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("meneruskan p_idempotency_key ke RPC panel_admin_catat_pembayaran", async () => {
    const rpcMock = vi.fn().mockResolvedValue({
      data: { id: "p-1", nomor: "JK/2026/0001", saldo: 500 },
      error: null,
    });
    wajibAdminApiMock.mockResolvedValue({
      ok: true,
      user: { id: "admin-1", email: "admin@jejakkinerja.id" },
      supabase: { rpc: rpcMock },
    });

    const req = new Request("https://jejakkinerja.id/api/admin/pembayaran", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "dosen@kampus.ac.id",
        paket: "Hemat",
        kredit: 500,
        nominal: 49000,
        metode: "transfer",
        referensi: "TRF-001",
        idempotencyKey: "bayar-admin-123456",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(rpcMock).toHaveBeenCalledWith("panel_admin_catat_pembayaran", {
      p_email: "dosen@kampus.ac.id",
      p_paket: "Hemat",
      p_kredit: 500,
      p_nominal: 49000,
      p_metode: "transfer",
      p_referensi: "TRF-001",
      p_idempotency_key: "bayar-admin-123456",
    });
  });

  it("mengembalikan 409 saat terjadi error 23505 (referensi duplikat)", async () => {
    const rpcMock = vi.fn().mockResolvedValue({
      data: null,
      error: { code: "23505", message: "duplicate key value violates unique constraint" },
    });
    wajibAdminApiMock.mockResolvedValue({
      ok: true,
      user: { id: "admin-1", email: "admin@jejakkinerja.id" },
      supabase: { rpc: rpcMock },
    });

    const req = new Request("https://jejakkinerja.id/api/admin/pembayaran", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "dosen@kampus.ac.id",
        paket: "Hemat",
        kredit: 500,
        nominal: 49000,
        metode: "transfer",
        referensi: "TRF-001",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(409);
  });
});
