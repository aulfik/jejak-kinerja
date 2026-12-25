import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/telegram-server", () => ({ kirimPesanTelegram: vi.fn().mockResolvedValue(true) }));

import { POST } from "../route";

describe("POST /api/sentry/webhook (REAUDIT-15)", () => {
  beforeEach(() => {
    vi.stubEnv("SENTRY_WEBHOOK_SECRET", "rahasia-sentry-123");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("menolak payload yang melebihi batas 512 KB dengan 413", async () => {
    const req = new Request("https://jejakkinerja.id/api/sentry/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "a".repeat(600 * 1024),
    });
    const res = await POST(req);
    expect(res.status).toBe(413);
  });

  it("mengembalikan 400 bila pembacaan request.text() gagal", async () => {
    const req = {
      headers: new Headers(),
      text: async () => {
        throw new Error("stream rusak");
      },
      body: null,
    } as unknown as Request;
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});
