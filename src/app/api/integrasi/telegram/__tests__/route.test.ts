import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClientMock, rpcMock } = vi.hoisted(() => ({
  createClientMock: vi.fn(),
  rpcMock: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: createClientMock,
}));

import { POST } from "../route";

describe("POST /api/integrasi/telegram (REAUDIT-27)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createClientMock.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: "u-tg-1" } } }) },
      rpc: rpcMock,
      from: () => {
        throw new Error("Tidak boleh INSERT/DELETE langsung ke telegram_kode_tautan");
      },
    });
  });

  it("membuat kode tautan melalui RPC buat_kode_tautan_telegram", async () => {
    rpcMock.mockResolvedValue({
      data: { kode: "ABCD2345", berlakuSampai: "2026-12-25T14:00:00.000Z" },
      error: null,
    });

    const res = await POST();
    expect(res.status).toBe(200);
    expect(rpcMock).toHaveBeenCalledWith(
      "buat_kode_tautan_telegram",
      expect.objectContaining({ p_berlaku_menit: 15 }),
    );
    expect(await res.json()).toEqual({
      kode: "ABCD2345",
      berlakuSampai: "2026-12-25T14:00:00.000Z",
    });
  });
});
