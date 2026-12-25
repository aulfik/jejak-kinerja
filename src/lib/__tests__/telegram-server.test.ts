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
});
