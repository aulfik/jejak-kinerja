import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getUserMock, serviceMock, cookiesGetMock } = vi.hoisted(() => ({
  getUserMock: vi.fn(),
  serviceMock: vi.fn(() => null),
  cookiesGetMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: cookiesGetMock }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: getUserMock } }),
}));
vi.mock("@/lib/supabase/service", () => ({
  serviceSupabase: serviceMock,
}));

import { GET as cronGet } from "@/app/api/cron/pemeliharaan/route";
import { POST as mcpRegister } from "@/app/api/mcp/oauth/register/route";
import { POST as mcpToken } from "@/app/api/mcp/oauth/token/route";
import { POST as tgWebhook } from "@/app/api/telegram/webhook/route";
import { verifikasiTokenMcp } from "@/lib/mcp-auth";
import { jalankanPemeliharaanHarian } from "@/lib/cron-server";
import { transkripAudioServer } from "@/lib/transkrip-server";

const ENV_RAHASIA = ["SUPABASE_SERVICE_ROLE_KEY", "CRON_SECRET", "STT_API_KEY"];

function tidakBocorEnv(teks: string) {
  for (const nama of ENV_RAHASIA) {
    expect(teks).not.toContain(nama);
  }
}

describe("pesan galat tidak membocorkan nama variabel env (REAUDIT-25)", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", "");
    vi.stubEnv("TELEGRAM_WEBHOOK_SECRET", "tg-rahasia");
    vi.stubEnv("STT_API_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "");
    vi.spyOn(console, "error").mockImplementation(() => {});
    serviceMock.mockReturnValue(null);
    getUserMock.mockResolvedValue({ data: { user: { id: "u-1" } } });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("cron/pemeliharaan menyembunyikan CRON_SECRET", async () => {
    const res = await cronGet(new Request("https://jejakkinerja.id/api/cron/pemeliharaan"));
    expect(res.status).toBe(503);
    tidakBocorEnv(await res.text());
  });

  it("mcp oauth register/token, telegram webhook, mcp-auth, cron-server, dan transkrip-server menyembunyikan nama env", async () => {
    const rReg = await mcpRegister(
      new Request("https://jejakkinerja.id/api/mcp/oauth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_name: "Uji",
          redirect_uris: ["https://claude.ai/api/mcp/auth_callback"],
        }),
      }),
    );
    expect(rReg.status).toBe(503);
    tidakBocorEnv(await rReg.text());

    const rTok = await mcpToken(
      new Request("https://jejakkinerja.id/api/mcp/oauth/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          grant_type: "authorization_code",
          code: "kode-oauth-panjang-123",
          client_id: "client-123",
          redirect_uri: "https://claude.ai/api/mcp/auth_callback",
          code_verifier: "a".repeat(43),
        }),
      }),
    );
    expect(rTok.status).toBe(503);
    tidakBocorEnv(await rTok.text());

    const rTg = await tgWebhook(
      new Request("https://jejakkinerja.id/api/telegram/webhook", {
        method: "POST",
        headers: { "x-telegram-bot-api-secret-token": "tg-rahasia" },
        body: "{}",
      }),
    );
    expect(rTg.status).toBe(503);
    tidakBocorEnv(await rTg.text());

    const rAuth = await verifikasiTokenMcp("Bearer jk_mcp_abc123456789012345678901234567");
    expect(rAuth.ok).toBe(false);
    if (!rAuth.ok) tidakBocorEnv(rAuth.galat);

    const rCron = await jalankanPemeliharaanHarian();
    expect(rCron.ok).toBe(false);
    tidakBocorEnv(rCron.galat ?? "");

    const rStt = await transkripAudioServer({
      supabase: {
        auth: { getUser: async () => ({ data: { user: { id: "u-1" } } }) },
      } as never,
      buffer: Buffer.from([0x4f, 0x67, 0x67, 0x53, 0, 0, 0, 0]),
      mimeType: "audio/ogg",
      namaBerkas: "uji.ogg",
      userId: "u-1",
    });
    expect(rStt.ok).toBe(false);
    if (!rStt.ok) tidakBocorEnv(rStt.galat);
  });
});
