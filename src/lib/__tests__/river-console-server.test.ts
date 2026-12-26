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

  it("membatalkan stream dini saat ekspor chunked melebihi 10 MB tanpa content-length", async () => {
    let jumlahPull = 0;
    let dibatalkan = false;
    const satuMb = new Uint8Array(1024 * 1024);
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        jumlahPull += 1;
        if (jumlahPull > 15) {
          controller.close();
          return;
        }
        controller.enqueue(satuMb);
      },
      cancel() {
        dibatalkan = true;
      },
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "exp-stream-besar",
            status: "ready",
            file: { url: "https://storage.river.ai/besar.csv" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(new Response(stream, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const hasil = await cekDanUnduhEksporRiver("exp-stream-besar", "rk_test_123456");
    expect(hasil.ok).toBe(false);
    expect(dibatalkan).toBe(true);
    expect(jumlahPull).toBeLessThan(15);
  });

  it("mengunduh CSV kecil dan menangani body null dengan aman", async () => {
    const encoder = new TextEncoder();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "exp-kecil",
            status: "ready",
            file: { url: "https://storage.river.ai/kecil.csv" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(encoder.encode("col1,col2\n1,2\n"));
              controller.close();
            },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "exp-kosong",
            status: "ready",
            file: { url: "https://storage.river.ai/kosong.csv" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const sukses = await cekDanUnduhEksporRiver("exp-kecil", "rk_test_123456");
    expect(sukses).toMatchObject({ ok: true, csvTeks: "col1,col2\n1,2\n" });

    const kosong = await cekDanUnduhEksporRiver("exp-kosong", "rk_test_123456");
    expect(kosong.ok).toBe(false);
  });
});
