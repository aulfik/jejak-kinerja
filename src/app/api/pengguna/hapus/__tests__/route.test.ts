import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClientMock } = vi.hoisted(() => ({
  createClientMock: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient: createClientMock }));

import { POST } from "../route";
import { resetRateLimitUntukUji } from "@/lib/rate-limit";

describe("POST /api/pengguna/hapus (REAUDIT-15 & REAUDIT-17)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitUntukUji();
    createClientMock.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: "u-hapus-1" } } }), signOut: vi.fn() },
      rpc: vi.fn().mockResolvedValue({ error: null }),
    });
  });

  it("menangani body JSON null dengan 400 (bukan TypeError 500)", async () => {
    const req = new Request("https://jejakkinerja.id/api/pengguna/hapus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "null",
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("menerapkan rate limit 429 dengan header Retry-After", async () => {
    let terakhir: Response | null = null;
    for (let i = 0; i < 6; i++) {
      const req = new Request("https://jejakkinerja.id/api/pengguna/hapus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ konfirmasi: "SALAH" }),
      });
      terakhir = await POST(req);
    }
    expect(terakhir?.status).toBe(429);
    expect(terakhir?.headers.get("Retry-After")).toBeTruthy();
  });
});
