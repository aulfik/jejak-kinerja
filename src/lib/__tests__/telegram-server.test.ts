import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { unduhBerkasTelegram } from "@/lib/telegram-server";

describe("unduhBerkasTelegram (REAUDIT-15)", () => {
  beforeEach(() => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "bot-token-test");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("menolak file_path yang mengandung traversal", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({ ok: true, result: { file_path: "../secret/file.ogg", file_size: 100 } }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const hasil = await unduhBerkasTelegram("file-1");
    expect(hasil.ok).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("menolak ukuran body aktual yang melebihi 10 MB walau file_size metadata kecil", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ok: true, result: { file_path: "voice/a.ogg", file_size: 100 } }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(Buffer.alloc(10 * 1024 * 1024 + 10), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const hasil = await unduhBerkasTelegram("file-2");
    expect(hasil.ok).toBe(false);
  });

  it("membatalkan stream dini saat body chunked melebihi 10 MB tanpa content-length", async () => {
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
          JSON.stringify({ ok: true, result: { file_path: "voice/besar.ogg", file_size: 100 } }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(stream, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const hasil = await unduhBerkasTelegram("file-stream-besar");
    expect(hasil.ok).toBe(false);
    expect(dibatalkan).toBe(true);
    expect(jumlahPull).toBeLessThan(15);
  });

  it("mengembalikan buffer pada stream kecil dan menolak body kosong", async () => {
    const potongan = [new Uint8Array([1, 2, 3]), new Uint8Array([4, 5])];
    let idx = 0;
    const streamKecil = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (idx < potongan.length) controller.enqueue(potongan[idx++]);
        else controller.close();
      },
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ok: true, result: { file_path: "voice/kecil.ogg", file_size: 5 } }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(streamKecil, { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ok: true, result: { file_path: "voice/kosong.ogg", file_size: 0 } }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const sukses = await unduhBerkasTelegram("file-kecil");
    expect(sukses).toEqual({
      ok: true,
      buffer: Buffer.from([1, 2, 3, 4, 5]),
      namaBerkas: "kecil.ogg",
    });

    const kosong = await unduhBerkasTelegram("file-kosong");
    expect(kosong.ok).toBe(false);
  });
});
