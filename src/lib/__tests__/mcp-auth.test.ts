import { describe, expect, it, vi } from "vitest";
import { AWALAN_TOKEN_MCP, SkemaBuatTokenMcp, cekFormatTokenMcp } from "@/lib/mcp-token";

vi.mock("server-only", () => ({}));
const { buatTokenMcpBaru, hashTokenMcp } = await import("@/lib/mcp-auth");

describe("token MCP", () => {
  it("memvalidasi header Authorization Bearer jk_mcp_...", () => {
    const tokenSah = `${AWALAN_TOKEN_MCP}abcdefghijklmnop1234567890`;
    expect(cekFormatTokenMcp(`Bearer ${tokenSah}`)).toBe(tokenSah);
    expect(cekFormatTokenMcp(`  bearer   ${tokenSah}  `)).toBe(tokenSah);

    expect(cekFormatTokenMcp(null)).toBeNull();
    expect(cekFormatTokenMcp("")).toBeNull();
    expect(cekFormatTokenMcp(`Basic ${tokenSah}`)).toBeNull();
    expect(cekFormatTokenMcp("Bearer awalan_salah_abcdefghijklmnop1234567890")).toBeNull();
    expect(cekFormatTokenMcp(`Bearer ${AWALAN_TOKEN_MCP}pendek`)).toBeNull();
    expect(cekFormatTokenMcp(`Bearer ${tokenSah} sisipan`)).toBeNull();
  });

  it("membuat token baru dengan hash SHA-256 dan prefix 14 karakter", () => {
    const a = buatTokenMcpBaru();
    const b = buatTokenMcpBaru();

    expect(a.tokenMentah.startsWith(AWALAN_TOKEN_MCP)).toBe(true);
    expect(a.tokenMentah.length).toBeGreaterThanOrEqual(24);
    expect(a.prefix).toBe(a.tokenMentah.slice(0, 14));
    expect(a.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(a.tokenHash).toBe(hashTokenMcp(a.tokenMentah));
    expect(a.tokenMentah).not.toBe(b.tokenMentah);
    expect(a.tokenHash).not.toBe(b.tokenHash);
  });

  it("memvalidasi skema pembuatan token MCP", () => {
    const defaultParsed = SkemaBuatTokenMcp.safeParse({ nama: "Claude Code Kantor" });
    expect(defaultParsed.success).toBe(true);
    if (defaultParsed.success) {
      expect(defaultParsed.data.scope).toBe("tulis");
    }

    const bacaParsed = SkemaBuatTokenMcp.safeParse({
      nama: "Agen Baca",
      scope: "baca",
      hariBerlaku: 90,
    });
    expect(bacaParsed.success).toBe(true);

    const tanpaBatas = SkemaBuatTokenMcp.safeParse({
      nama: "Cursor",
      scope: "tulis",
      hariBerlaku: null,
    });
    expect(tanpaBatas.success).toBe(true);

    expect(SkemaBuatTokenMcp.safeParse({ nama: "   " }).success).toBe(false);
    expect(SkemaBuatTokenMcp.safeParse({ nama: "a".repeat(81) }).success).toBe(false);
    expect(SkemaBuatTokenMcp.safeParse({ nama: "Valid", hariBerlaku: 0 }).success).toBe(false);
    expect(SkemaBuatTokenMcp.safeParse({ nama: "Valid", scope: "admin" }).success).toBe(false);
  });
});
