import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getUserMock, cookiesGetMock } = vi.hoisted(() => ({
  getUserMock: vi.fn(),
  cookiesGetMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: cookiesGetMock }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: getUserMock } }),
}));
vi.mock("@/lib/supabase/service", () => ({ serviceSupabase: () => null }));
vi.mock("@/lib/drive-server", async (orig) => {
  const actual = await orig<typeof import("@/lib/drive-server")>();
  return {
    ...actual,
    asalAplikasiDrive: () => "https://jejakkinerja.id",
    konfigurasiDriveOauth: () => ({
      tersedia: true,
      clientId: "cid",
      clientSecret: "csec",
    }),
    tukarCodeDrive: vi.fn(),
  };
});

import { tandaTanganiCookieOauth, verifikasiCookieOauth } from "@/lib/kunci-ai-kripto";
import { GET as hubungkan } from "../hubungkan/route";
import { GET as callback } from "../callback/route";

describe("Google Drive OAuth cookie exp (REAUDIT-24)", () => {
  beforeEach(() => {
    vi.stubEnv("BYOK_ENCRYPTION_KEY", "kunci-uji-drive-oauth-minimal-32-karakter");
    getUserMock.mockResolvedValue({ data: { user: { id: "u-drive-1" } } });
    cookiesGetMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("hubungkan menyertakan klaim exp server-side pada cookie jk_drive_oauth", async () => {
    const sebelum = Math.floor(Date.now() / 1000);
    const res = await hubungkan(new Request("https://jejakkinerja.id/api/integrasi/drive/hubungkan?dari=/integrasi"));
    expect(res.status).toBe(307);
    const nilai = res.cookies.get("jk_drive_oauth")?.value ?? "";
    expect(nilai).not.toBe("");
    const json = verifikasiCookieOauth(nilai);
    expect(json).not.toBeNull();
    const parsed = JSON.parse(json!) as { exp?: number; uid?: string; state?: string };
    expect(parsed.uid).toBe("u-drive-1");
    expect(typeof parsed.exp).toBe("number");
    expect(parsed.exp!).toBeGreaterThanOrEqual(sebelum + 590);
    expect(parsed.exp!).toBeLessThanOrEqual(sebelum + 610);
  });

  it("callback menolak cookie tanpa klaim exp atau yang sudah kedaluwarsa", async () => {
    const tanpaExp = tandaTanganiCookieOauth(
      JSON.stringify({ state: "state-ok", dari: "/integrasi", uid: "u-drive-1" }),
    );
    cookiesGetMock.mockReturnValueOnce({ value: tanpaExp });
    const r1 = await callback(
      new Request("https://jejakkinerja.id/api/integrasi/drive/callback?state=state-ok&code=abc"),
    );
    expect(r1.headers.get("location")).toContain("drive_galat=");

    const kedaluwarsa = tandaTanganiCookieOauth(
      JSON.stringify({
        state: "state-ok",
        dari: "/integrasi",
        uid: "u-drive-1",
        exp: Math.floor(Date.now() / 1000) - 5,
      }),
    );
    cookiesGetMock.mockReturnValueOnce({ value: kedaluwarsa });
    const r2 = await callback(
      new Request("https://jejakkinerja.id/api/integrasi/drive/callback?state=state-ok&code=abc"),
    );
    expect(r2.headers.get("location")).toContain("drive_galat=");
  });
});
