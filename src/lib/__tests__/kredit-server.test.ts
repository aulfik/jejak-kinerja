import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

const { ambilKunciAiAktifMock } = vi.hoisted(() => ({
  ambilKunciAiAktifMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/kunci-ai-server", () => ({
  ambilKunciAiAktif: (...args: unknown[]) => ambilKunciAiAktifMock(...args),
}));

import { lepasKreditTahan, siapkanKreditAtauTolak } from "@/lib/kredit-server";

function buatJwtUji(expDetik: number): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ sub: "u-1", exp: expDetik })).toString("base64url");
  return `${header}.${payload}.sig`;
}

describe("siapkanKreditAtauTolak", () => {
  beforeEach(() => {
    ambilKunciAiAktifMock.mockReset();
  });

  it("tetap memanggil tahan_kredit dan menolak 402 bila abaikanByok=true walau pengguna punya BYOK anthropic", async () => {
    ambilKunciAiAktifMock.mockResolvedValue({
      penyedia: "anthropic",
      apiKey: "sk-ant-api03-test1234567890",
      model: null,
    });
    const rpcMock = vi.fn().mockResolvedValue({
      data: { ok: false, saldo: 0, tersedia: 0, perkiraan: 3 },
      error: null,
    });
    const expDepan = Math.floor(Date.now() / 1000) + 3600;
    const supabase = {
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: { expires_at: expDepan } } }),
        refreshSession: vi.fn(),
      },
      rpc: rpcMock,
    } as unknown as SupabaseClient;

    const hasil = await siapkanKreditAtauTolak(supabase, "log", "req-1", undefined, {
      abaikanByok: true,
    });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) {
      expect(hasil.response.status).toBe(402);
    }
    expect(ambilKunciAiAktifMock).not.toHaveBeenCalled();
    expect(rpcMock).toHaveBeenCalledWith("tahan_kredit", {
      p_fitur: "log",
      p_permintaan_id: "req-1",
    });
  });

  it("memvalidasi exp JWT langsung tanpa memanggil getSession/refreshSession saat bearerToken disediakan", async () => {
    ambilKunciAiAktifMock.mockResolvedValue(null);
    const getSession = vi.fn();
    const refreshSession = vi.fn();
    const rpc = vi.fn().mockResolvedValue({ data: { ok: true, saldo: 100 }, error: null });
    const supabase = {
      auth: { getSession, refreshSession },
      rpc,
    } as unknown as SupabaseClient;

    const jwtValid = buatJwtUji(Math.floor(Date.now() / 1000) + 3600);
    const hasil = await siapkanKreditAtauTolak(supabase, "log", "req-bearer-1", undefined, {
      userId: "u-1",
      bearerToken: jwtValid,
    });

    expect(hasil.ok).toBe(true);
    expect(getSession).not.toHaveBeenCalled();
    expect(refreshSession).not.toHaveBeenCalled();
    expect(ambilKunciAiAktifMock).toHaveBeenCalledWith(supabase, "u-1");
    expect(rpc).toHaveBeenCalledWith("tahan_kredit", {
      p_fitur: "log",
      p_permintaan_id: "req-bearer-1",
    });
  });

  it("menolak 401 tanpa memanggil refreshSession bila bearerToken mendekati kedaluwarsa", async () => {
    const getSession = vi.fn();
    const refreshSession = vi.fn();
    const supabase = {
      auth: { getSession, refreshSession },
      rpc: vi.fn(),
    } as unknown as SupabaseClient;

    const jwtHampirHabis = buatJwtUji(Math.floor(Date.now() / 1000) + 60);
    const hasil = await siapkanKreditAtauTolak(supabase, "log", "req-bearer-2", undefined, {
      userId: "u-1",
      bearerToken: jwtHampirHabis,
    });

    expect(hasil.ok).toBe(false);
    if (!hasil.ok) {
      expect(hasil.response.status).toBe(401);
    }
    expect(getSession).not.toHaveBeenCalled();
    expect(refreshSession).not.toHaveBeenCalled();
  });

  it("lepasKreditTahan memanggil RPC lepas_kredit_tahan tanpa melempar galat saat RPC gagal", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 1, error: null });
    const supabase = { rpc } as unknown as SupabaseClient;
    await lepasKreditTahan(supabase, "req-lepas-1", "u-1");
    expect(rpc).toHaveBeenCalledWith("lepas_kredit_tahan", {
      p_permintaan_id: "req-lepas-1",
      p_user_id: "u-1",
    });

    const rpcFail = vi.fn().mockRejectedValue(new Error("jaringan putus"));
    await expect(
      lepasKreditTahan({ rpc: rpcFail } as unknown as SupabaseClient, "req-lepas-2"),
    ).resolves.toBeUndefined();
  });
});
