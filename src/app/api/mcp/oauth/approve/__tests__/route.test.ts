import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { getUserMock, cookiesGetMock, serviceFromMock } = vi.hoisted(() => ({
  getUserMock: vi.fn(),
  cookiesGetMock: vi.fn(),
  serviceFromMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: getUserMock } }),
}));
vi.mock("@/lib/supabase/service", () => ({
  serviceSupabase: () => ({ from: serviceFromMock }),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => cookiesGetMock(name),
  }),
}));

import { POST } from "../route";
import { tandaTanganiCookieOauth } from "@/lib/kunci-ai-kripto";

const CLIENT_ID = "jk_cid_1234567890abcdef";
const REDIRECT_URI = "http://localhost:5544/callback";
const CODE_CHALLENGE = "a".repeat(43);
const UID = "user-oauth-1";
const NONCE = "nonce-rahasia-oauth-1234567890";

function buatCookieValid(override?: Partial<Record<string, unknown>>) {
  return tandaTanganiCookieOauth(
    JSON.stringify({
      nonce: NONCE,
      uid: UID,
      clientId: CLIENT_ID,
      redirectUri: REDIRECT_URI,
      codeChallenge: CODE_CHALLENGE,
      exp: Date.now() + 10 * 60_000,
      ...override,
    }),
  );
}

function buatBody(override?: Partial<Record<string, unknown>>) {
  return {
    clientId: CLIENT_ID,
    redirectUri: REDIRECT_URI,
    scope: "baca",
    state: "st-123",
    codeChallenge: CODE_CHALLENGE,
    codeChallengeMethod: "S256",
    keputusan: "izinkan",
    nonce: NONCE,
    ...override,
  };
}

function mockDbTerdaftar() {
  serviceFromMock.mockImplementation((tabel: string) => {
    if (tabel === "mcp_oauth_client") {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { client_id: CLIENT_ID, redirect_uris: [REDIRECT_URI] },
            }),
          }),
        }),
      };
    }
    if (tabel === "mcp_oauth_code") {
      return {
        insert: async () => ({ error: null }),
      };
    }
    throw new Error(`Tabel tak terduga: ${tabel}`);
  });
}

describe("POST /api/mcp/oauth/approve", () => {
  beforeEach(() => {
    vi.stubEnv("BYOK_ENCRYPTION_KEY", "kunci-uji-oauth-approve-panjang-minimal-32");
    getUserMock.mockReset();
    cookiesGetMock.mockReset();
    serviceFromMock.mockReset();
    getUserMock.mockResolvedValue({ data: { user: { id: UID, email: "asn@contoh.go.id" } } });
    mockDbTerdaftar();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("menolak Content-Type selain application/json dengan 415", async () => {
    const req = new NextRequest("http://localhost:3939/api/mcp/oauth/approve", {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify(buatBody()),
    });
    const res = await POST(req);
    expect(res.status).toBe(415);
  });

  it("menolak 403 dan menghapus cookie saat nonce cookie kosong, rusak, kedaluwarsa, atau tidak cocok", async () => {
    const kasus = [
      { label: "kosong", cookie: undefined, bodyNonce: NONCE },
      { label: "tanda tangan rusak", cookie: `${buatCookieValid()}rusak`, bodyNonce: NONCE },
      { label: "kedaluwarsa", cookie: buatCookieValid({ exp: Date.now() - 1000 }), bodyNonce: NONCE },
      { label: "uid beda", cookie: buatCookieValid({ uid: "user-lain" }), bodyNonce: NONCE },
      { label: "clientId beda", cookie: buatCookieValid({ clientId: "jk_cid_lain_0000" }), bodyNonce: NONCE },
      { label: "nonce body beda", cookie: buatCookieValid(), bodyNonce: "nonce-berbeda-1234567890" },
    ];

    for (const k of kasus) {
      cookiesGetMock.mockImplementation((name: string) =>
        name === "jk_mcp_oauth_nonce" && k.cookie ? { value: k.cookie } : undefined,
      );
      const req = new NextRequest("http://localhost:3939/api/mcp/oauth/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buatBody({ nonce: k.bodyNonce })),
      });
      const res = await POST(req);
      expect(res.status, k.label).toBe(403);
      expect(res.headers.get("set-cookie") ?? "", k.label).toContain("jk_mcp_oauth_nonce=");
    }
  });

  it("mengembalikan 200 dengan kode otorisasi dan menghapus cookie nonce saat permintaan valid", async () => {
    cookiesGetMock.mockImplementation((name: string) =>
      name === "jk_mcp_oauth_nonce" ? { value: buatCookieValid() } : undefined,
    );
    const req = new NextRequest("http://localhost:3939/api/mcp/oauth/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(buatBody()),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { redirectUrl: string };
    expect(json.redirectUrl).toContain(`${REDIRECT_URI}?code=jk_code_`);
    expect(json.redirectUrl).toContain("state=st-123");
    expect(res.headers.get("set-cookie") ?? "").toContain("jk_mcp_oauth_nonce=;");
  });
});
