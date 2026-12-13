import { afterEach, describe, expect, it, vi } from "vitest";
import { cekOriginMcp, headerCorsMcp } from "@/lib/mcp-http";

describe("validasi origin & CORS server MCP", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("mengizinkan permintaan tanpa Origin (CLI/stdio/server-to-server) tanpa header CORS", () => {
    const cek = cekOriginMcp(null);
    expect(cek).toEqual({ ok: true, originDiizinkan: null });
    expect(headerCorsMcp(null)).toEqual({});
  });

  it("mengizinkan origin resmi aplikasi dan localhost saat pengembangan", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("MCP_ALLOWED_ORIGINS", "https://inspector.example.org");

    expect(cekOriginMcp("https://jejakkinerja.id")).toEqual({
      ok: true,
      originDiizinkan: "https://jejakkinerja.id",
    });
    expect(cekOriginMcp("https://inspector.example.org/")).toEqual({
      ok: true,
      originDiizinkan: "https://inspector.example.org",
    });
    expect(cekOriginMcp("http://localhost:3000").ok).toBe(false);
    expect(cekOriginMcp("https://penyerang.example.com").ok).toBe(false);

    vi.stubEnv("NODE_ENV", "development");
    expect(cekOriginMcp("http://localhost:5173")).toEqual({
      ok: true,
      originDiizinkan: "http://localhost:5173",
    });
  });

  it("membentuk header CORS eksplisit tanpa wildcard *", () => {
    const hdr = headerCorsMcp("https://jejakkinerja.id");
    expect(hdr["Access-Control-Allow-Origin"]).toBe("https://jejakkinerja.id");
    expect(hdr["Access-Control-Allow-Origin"]).not.toBe("*");
    expect(hdr.Vary).toBe("Origin");
    expect(hdr["Access-Control-Allow-Methods"]).toBe("POST, OPTIONS");
    expect(hdr["Access-Control-Allow-Headers"]).toContain("Mcp-Session-Id");
  });
});
