import zlib from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/service", () => ({ serviceSupabase: () => null }));
vi.mock("@/lib/kunci-ai-kripto", () => ({ dekripsiKunci: vi.fn() }));

import { cekDanUnduhEksporRiver } from "@/lib/river-console-server";

describe("cekDanUnduhEksporRiver (REAUDIT-15)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("menolak URL ekspor non-https", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: "exp-1",
          status: "ready",
          file: { url: "http://evil.example/export.csv.gz" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const hasil = await cekDanUnduhEksporRiver("exp-1", "rk_test_123456");
    expect(hasil.ok).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("menolak gzip bomb yang hasil dekompresinya melebihi 20 MB", async () => {
    const bomb = zlib.gzipSync(Buffer.alloc(21 * 1024 * 1024, 0x41));
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "exp-2",
            status: "ready",
            file: { url: "https://storage.river.ai/export.csv.gz" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(new Response(bomb, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const hasil = await cekDanUnduhEksporRiver("exp-2", "rk_test_123456");
    expect(hasil.ok).toBe(false);
  });
});
