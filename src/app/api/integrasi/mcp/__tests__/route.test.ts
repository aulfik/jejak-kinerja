import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { createClientMock, serviceSupabaseMock } = vi.hoisted(() => ({
  createClientMock: vi.fn(),
  serviceSupabaseMock: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient: createClientMock }));
vi.mock("@/lib/supabase/service", () => ({ serviceSupabase: serviceSupabaseMock }));

import { DELETE, POST } from "../route";

const TOKEN_ID = "11111111-1111-4111-8111-111111111111";

function buatKlienUser(user: { id: string } | null, count = 0) {
  const insertUser = vi.fn();
  const updateUser = vi.fn();
  const supabase = {
    auth: { getUser: async () => ({ data: { user } }) },
    from: (tabel: string) => {
      if (tabel !== "mcp_token") throw new Error(`Tabel tak terduga: ${tabel}`);
      return {
        select: () => ({
          is: async () => ({ count, error: null }),
        }),
        insert: insertUser,
        update: updateUser,
      };
    },
  };
  return { supabase, insertUser, updateUser };
}

describe("API /api/integrasi/mcp (REAUDIT-09)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("POST membuat token lewat serviceSupabase dan tidak memakai klien authenticated untuk insert", async () => {
    const { supabase, insertUser } = buatKlienUser({ id: "u-1" }, 0);
    createClientMock.mockResolvedValue(supabase);

    const insertService = vi.fn().mockReturnValue({
      select: () => ({
        single: async () => ({
          data: {
            id: TOKEN_ID,
            nama: "Claude Desktop",
            prefix: "jk_mcp_1234",
            scope: "tulis",
            berlaku_sampai: null,
            terakhir_dipakai_at: null,
            revoked_at: null,
            created_at: "2026-12-25T00:00:00.000Z",
          },
          error: null,
        }),
      }),
    });
    serviceSupabaseMock.mockReturnValue({
      from: () => ({ insert: insertService }),
    });

    const req = new Request("https://jejakkinerja.id/api/integrasi/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nama: "Claude Desktop", scope: "tulis" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(insertService).toHaveBeenCalledTimes(1);
    expect(insertUser).not.toHaveBeenCalled();
  });

  it("POST fail-closed 503 bila serviceSupabase tidak tersedia", async () => {
    const { supabase, insertUser } = buatKlienUser({ id: "u-1" }, 0);
    createClientMock.mockResolvedValue(supabase);
    serviceSupabaseMock.mockReturnValue(null);

    const req = new Request("https://jejakkinerja.id/api/integrasi/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nama: "Claude Desktop", scope: "tulis" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(503);
    expect(insertUser).not.toHaveBeenCalled();
  });

  it("DELETE revoke fail-closed 503 bila serviceSupabase tidak tersedia", async () => {
    const { supabase, updateUser } = buatKlienUser({ id: "u-1" }, 0);
    createClientMock.mockResolvedValue(supabase);
    serviceSupabaseMock.mockReturnValue(null);

    const req = new Request(`https://jejakkinerja.id/api/integrasi/mcp?id=${TOKEN_ID}`, {
      method: "DELETE",
    });

    const res = await DELETE(req);
    expect(res.status).toBe(503);
    expect(updateUser).not.toHaveBeenCalled();
  });
});
