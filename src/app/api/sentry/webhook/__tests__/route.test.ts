import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { kirimMock } = vi.hoisted(() => ({
  kirimMock: vi.fn().mockResolvedValue(true),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/telegram-server", () => ({ kirimPesanTelegram: kirimMock }));

import { resetReplaySentryUntukUji } from "@/lib/sentry-webhook";
import { POST } from "../route";

const RAHASIA = "rahasia-sentry-123";

function tandaTangan(body: string): string {
  return crypto.createHmac("sha256", RAHASIA).update(body).digest("hex");
}

describe("POST /api/sentry/webhook (REAUDIT-15 & REAUDIT-24)", () => {
  beforeEach(() => {
    vi.stubEnv("SENTRY_WEBHOOK_SECRET", RAHASIA);
    vi.stubEnv("ADMIN_TELEGRAM_CHAT_ID", "123456");
    kirimMock.mockClear();
    resetReplaySentryUntukUji();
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

  it("menolak permintaan tanpa timestamp atau timestamp kedaluwarsa dengan 401", async () => {
    const body = JSON.stringify({ data: { issue: { title: "Err", web_url: "https://sentry.io/1/" } } });
    const reqTanpaTs = new Request("https://jejakkinerja.id/api/sentry/webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "sentry-hook-signature": tandaTangan(body),
        "sentry-hook-resource": "issue",
      },
      body,
    });
    expect((await POST(reqTanpaTs)).status).toBe(401);

    const tsLama = String(Math.floor(Date.now() / 1000) - 600);
    const reqLama = new Request("https://jejakkinerja.id/api/sentry/webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "sentry-hook-signature": tandaTangan(body),
        "sentry-hook-timestamp": tsLama,
        "sentry-hook-resource": "issue",
      },
      body,
    });
    expect((await POST(reqLama)).status).toBe(401);
  });

  it("menerima webhook valid lalu menolak replay duplikat tanpa mengirim ulang ke Telegram", async () => {
    const body = JSON.stringify({ data: { issue: { title: "Err", web_url: "https://sentry.io/1/" } } });
    const ts = String(Math.floor(Date.now() / 1000));
    const buatReq = () =>
      new Request("https://jejakkinerja.id/api/sentry/webhook", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "sentry-hook-signature": tandaTangan(body),
          "sentry-hook-timestamp": ts,
          "sentry-hook-resource": "issue",
          "request-id": "req-sentry-1",
        },
        body,
      });

    const r1 = await POST(buatReq());
    expect(r1.status).toBe(200);
    expect(await r1.json()).toMatchObject({ ok: true, aksi: "notifikasi", terkirim: true });
    expect(kirimMock).toHaveBeenCalledTimes(1);

    const r2 = await POST(buatReq());
    expect(r2.status).toBe(200);
    expect(await r2.json()).toMatchObject({ ok: true, status: "duplikat" });
    expect(kirimMock).toHaveBeenCalledTimes(1);
  });
});
