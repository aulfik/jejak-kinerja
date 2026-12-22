import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifikasiTokenMcpMock, buatServerMcpMock } = vi.hoisted(() => ({
  verifikasiTokenMcpMock: vi.fn(),
  buatServerMcpMock: vi.fn(),
}));

vi.mock("@/lib/mcp-auth", () => ({
  verifikasiTokenMcp: verifikasiTokenMcpMock,
}));

vi.mock("@/lib/mcp-server", () => ({
  buatServerMcp: buatServerMcpMock,
}));

import { DELETE, GET, POST } from "../route";

describe("GET dan DELETE /api/mcp (server MCP stateless)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET tanpa Origin mengembalikan 405 dengan Allow: POST, OPTIONS tanpa verifikasi token", async () => {
    const req = new Request("https://jejakkinerja.id/api/mcp", {
      method: "GET",
      headers: { Accept: "text/event-stream" },
    });

    const res = await GET(req);
    expect(res.status).toBe(405);
    expect(res.headers.get("allow")).toBe("POST, OPTIONS");

    const json = await res.json();
    expect(json).toMatchObject({
      jsonrpc: "2.0",
      error: { code: -32000 },
      id: null,
    });
    expect(verifikasiTokenMcpMock).not.toHaveBeenCalled();
    expect(buatServerMcpMock).not.toHaveBeenCalled();
  });

  it("GET dengan Origin resmi mengembalikan 405 beserta header CORS dan Allow", async () => {
    const req = new Request("https://jejakkinerja.id/api/mcp", {
      method: "GET",
      headers: {
        Origin: "https://jejakkinerja.id",
        Accept: "text/event-stream",
      },
    });

    const res = await GET(req);
    expect(res.status).toBe(405);
    expect(res.headers.get("allow")).toBe("POST, OPTIONS");
    expect(res.headers.get("access-control-allow-origin")).toBe("https://jejakkinerja.id");
    expect(verifikasiTokenMcpMock).not.toHaveBeenCalled();
  });

  it("GET dengan Origin asing ditolak 403 JSON-RPC -32003", async () => {
    const req = new Request("https://jejakkinerja.id/api/mcp", {
      method: "GET",
      headers: {
        Origin: "https://evil.example",
        Accept: "text/event-stream",
      },
    });

    const res = await GET(req);
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json).toMatchObject({
      jsonrpc: "2.0",
      error: { code: -32003 },
      id: null,
    });
    expect(verifikasiTokenMcpMock).not.toHaveBeenCalled();
  });

  it("DELETE tanpa Origin mengembalikan 405 dengan Allow: POST, OPTIONS tanpa verifikasi token", async () => {
    const req = new Request("https://jejakkinerja.id/api/mcp", {
      method: "DELETE",
    });

    const res = await DELETE(req);
    expect(res.status).toBe(405);
    expect(res.headers.get("allow")).toBe("POST, OPTIONS");

    const json = await res.json();
    expect(json).toMatchObject({
      jsonrpc: "2.0",
      error: { code: -32000 },
      id: null,
    });
    expect(verifikasiTokenMcpMock).not.toHaveBeenCalled();
    expect(buatServerMcpMock).not.toHaveBeenCalled();
  });

  it("DELETE dengan Origin asing ditolak 403 JSON-RPC -32003", async () => {
    const req = new Request("https://jejakkinerja.id/api/mcp", {
      method: "DELETE",
      headers: {
        Origin: "https://evil.example",
      },
    });

    const res = await DELETE(req);
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json).toMatchObject({
      jsonrpc: "2.0",
      error: { code: -32003 },
      id: null,
    });
    expect(verifikasiTokenMcpMock).not.toHaveBeenCalled();
  });

  it("POST dengan versi protokol MCP tak didukung ditolak 400 JSON-RPC sebelum server dibuat", async () => {
    verifikasiTokenMcpMock.mockResolvedValue({
      ok: true,
      userId: "u1",
      tokenId: "t1",
      scope: "mcp",
      nama: "uji",
      supabase: {},
    });
    const req = new Request("https://jejakkinerja.id/api/mcp", {
      method: "POST",
      headers: {
        "mcp-protocol-version": "2026-07-28",
        "content-type": "application/json",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json).toMatchObject({
      jsonrpc: "2.0",
      error: { code: -32000 },
      id: null,
    });
    expect(String(json.error.message)).toContain("2026-07-28");
    expect(buatServerMcpMock).not.toHaveBeenCalled();
  });
});
