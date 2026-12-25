import crypto from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import {
  normalisasiScopeOAuth,
  SkemaDaftarKlienOAuth,
  SkemaTukarTokenOAuth,
  tujuanNextAman,
  validasiRedirectUriOAuth,
} from "@/lib/mcp-oauth";

vi.mock("server-only", () => ({}));
const {
  buatClientIdOAuth,
  buatKodeOAuth,
  hashKodeOAuth,
  verifikasiPkceS256,
} = await import("@/lib/mcp-oauth-server");

describe("OAuth 2.1 + PKCE MCP", () => {
  it("membuat client_id, kode otorisasi, dan memverifikasi PKCE S256", () => {
    const cid = buatClientIdOAuth();
    expect(cid.startsWith("jk_cid_")).toBe(true);

    const { kode, hash } = buatKodeOAuth();
    expect(kode.startsWith("jk_code_")).toBe(true);
    expect(hash).toBe(hashKodeOAuth(kode));

    const verifier = "verifier-rahasia-oauth-mcp-yang-cukup-panjang-43-karakter-lebih";
    const challenge = crypto.createHash("sha256").update(verifier, "utf8").digest("base64url");

    expect(verifikasiPkceS256(verifier, challenge)).toBe(true);
    expect(verifikasiPkceS256(`${verifier}-salah`, challenge)).toBe(false);
    expect(verifikasiPkceS256("pendek", challenge)).toBe(false);
  });

  it("memvalidasi redirect URI HTTPS publik, loopback lokal, dan skema desktop aman", () => {
    expect(validasiRedirectUriOAuth("https://claude.ai/api/mcp/auth_callback")).toBe(true);
    expect(validasiRedirectUriOAuth("http://localhost:8765/callback")).toBe(true);
    expect(validasiRedirectUriOAuth("http://127.0.0.1:4100/cb")).toBe(true);
    expect(validasiRedirectUriOAuth("cursor://anysphere.cursor-mcp/callback")).toBe(true);

    expect(validasiRedirectUriOAuth("https://127.0.0.1/cb")).toBe(false);
    expect(validasiRedirectUriOAuth("https://169.254.169.254/latest")).toBe(false);
    expect(validasiRedirectUriOAuth("http://evil.example.com/cb")).toBe(false);
    expect(validasiRedirectUriOAuth("javascript:alert(1)")).toBe(false);
    expect(validasiRedirectUriOAuth("https://claude.ai/cb#fragment")).toBe(false);
  });

  it("menormalisasi scope dan menyaring tujuan redirect next agar bebas open-redirect", () => {
    expect(normalisasiScopeOAuth("baca")).toBe("baca");
    expect(normalisasiScopeOAuth("mcp:read")).toBe("baca");
    expect(normalisasiScopeOAuth("baca tulis")).toBe("tulis");
    expect(normalisasiScopeOAuth(undefined)).toBe("baca");
    expect(normalisasiScopeOAuth("scope-tidak-dikenal")).toBe("baca");

    expect(tujuanNextAman("/mcp/oauth/authorize?client_id=abc")).toBe("/mcp/oauth/authorize?client_id=abc");
    expect(tujuanNextAman("/log?x=1")).toBe("/log?x=1");
    expect(tujuanNextAman("https://evil.example")).toBe("/");
    expect(tujuanNextAman("//evil.example/phish")).toBe("/");
    expect(tujuanNextAman("/\\evil.example/phish")).toBe("/");
    expect(tujuanNextAman("/.//evil.example/phish")).toBe("/");
    expect(tujuanNextAman("/..//evil.example/phish")).toBe("/");
    expect(tujuanNextAman("/a/..//evil.example/phish")).toBe("/");
    expect(tujuanNextAman(null)).toBe("/");
  });

  it("memvalidasi skema DCR dan penukaran token authorization_code", () => {
    expect(
      SkemaDaftarKlienOAuth.safeParse({
        client_name: "Claude Desktop",
        redirect_uris: ["http://localhost:5544/callback"],
      }).success,
    ).toBe(true);
    expect(
      SkemaDaftarKlienOAuth.safeParse({
        client_name: "Klien Jahat",
        redirect_uris: ["http://penyerang.example/cb"],
      }).success,
    ).toBe(false);

    expect(
      SkemaTukarTokenOAuth.safeParse({
        grant_type: "authorization_code",
        code: "jk_code_1234567890abcd",
        redirect_uri: "http://localhost:5544/callback",
        client_id: "jk_cid_1234567890",
        code_verifier: "v".repeat(50),
      }).success,
    ).toBe(true);
  });
});
