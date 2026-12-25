import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const updateSession = vi.fn((req: NextRequest) => NextResponse.next({ request: req }));
const periksaCsrfOrigin = vi.fn(() => true);

vi.mock("@/lib/supabase/middleware", () => ({
  updateSession: (req: NextRequest) => updateSession(req),
}));

vi.mock("@/lib/asal", () => ({
  periksaCsrfOrigin: () => periksaCsrfOrigin(),
}));

import { proxy } from "@/proxy";

describe("proxy", () => {
  beforeEach(() => {
    updateSession.mockClear();
    periksaCsrfOrigin.mockReturnValue(true);
  });

  it("tidak menyegarkan sesi untuk POST /auth/keluar agar cookie hasil refresh tidak menimpa penghapusan", async () => {
    const req = new NextRequest("http://localhost:3939/auth/keluar", { method: "POST" });
    await proxy(req);
    expect(updateSession).not.toHaveBeenCalled();
  });

  it("tetap menjalankan updateSession untuk halaman aplikasi", async () => {
    const req = new NextRequest("http://localhost:3939/admin");
    await proxy(req);
    expect(updateSession).toHaveBeenCalledTimes(1);
  });

  it("tetap menolak CSRF untuk POST /auth/keluar dari origin lain", async () => {
    periksaCsrfOrigin.mockReturnValue(false);
    const req = new NextRequest("http://localhost:3939/auth/keluar", { method: "POST" });
    const res = await proxy(req);
    expect(res.status).toBe(403);
    expect(updateSession).not.toHaveBeenCalled();
  });

  it("melewati updateSession untuk /api/*", async () => {
    const req = new NextRequest("http://localhost:3939/api/health");
    await proxy(req);
    expect(updateSession).not.toHaveBeenCalled();
  });

  it("menolak CSRF untuk POST /api/mcp/oauth/approve dari origin lain", async () => {
    periksaCsrfOrigin.mockReturnValue(false);
    const req = new NextRequest("http://localhost:3939/api/mcp/oauth/approve", { method: "POST" });
    const res = await proxy(req);
    expect(res.status).toBe(403);
    expect(updateSession).not.toHaveBeenCalled();
  });

  it("membebaskan /api/mcp, /api/mcp/oauth/register, dan /api/mcp/oauth/token dari CSRF cookie", async () => {
    periksaCsrfOrigin.mockReturnValue(false);
    for (const path of ["/api/mcp", "/api/mcp/oauth/register", "/api/mcp/oauth/token"]) {
      const req = new NextRequest(`http://localhost:3939${path}`, { method: "POST" });
      const res = await proxy(req);
      expect(res.status, path).not.toBe(403);
    }
  });

  it("membebaskan /api/sentry/webhook dari CSRF cookie meski membawa Origin lintas situs", async () => {
    periksaCsrfOrigin.mockReturnValue(false);
    const req = new NextRequest("http://localhost:3939/api/sentry/webhook", {
      method: "POST",
      headers: { origin: "https://sentry.io" },
    });
    const res = await proxy(req);
    expect(res.status).not.toBe(403);
  });
});
