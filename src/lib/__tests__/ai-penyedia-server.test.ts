import type { EventEmitter as NodeEventEmitter } from "node:events";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { buatFetchAmanMock, modelsListMock, verifikasiUrlMock } = vi.hoisted(() => ({
  buatFetchAmanMock: vi.fn(),
  modelsListMock: vi.fn(),
  verifikasiUrlMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/ssrf-fetch", async (importOriginal) => {
  const asli = await importOriginal<typeof import("@/lib/ssrf-fetch")>();
  return {
    ...asli,
    buatFetchAmanTersemat: (...args: unknown[]) => {
      buatFetchAmanMock(...args);
      return asli.buatFetchAmanTersemat(...(args as Parameters<typeof asli.buatFetchAmanTersemat>));
    },
  };
});
vi.mock("node:dns/promises", () => ({
  default: {
    lookup: async () => [{ address: "160.79.104.10", family: 4 }],
  },
}));
vi.mock("node:https", async (importOriginal) => {
  const asli = await importOriginal<typeof import("node:https")>();
  const { EventEmitter } = await import("node:events");
  return {
    ...asli,
    default: {
      ...asli,
      request: (opts: { path?: string }, cb: (res: NodeEventEmitter & { statusCode: number; statusMessage: string; headers: Record<string, string>; resume: () => void }) => void) => {
        modelsListMock(opts.path);
        const req = new EventEmitter() as NodeEventEmitter & {
          write: () => void;
          end: () => void;
          destroy: () => void;
        };
        req.write = () => {};
        req.destroy = () => {};
        req.end = () => {
          const res = new EventEmitter() as NodeEventEmitter & {
            statusCode: number;
            statusMessage: string;
            headers: Record<string, string>;
            resume: () => void;
          };
          res.statusCode = 200;
          res.statusMessage = "OK";
          res.headers = { "content-type": "application/json" };
          res.resume = () => {};
          cb(res);
          queueMicrotask(() => {
            res.emit("data", Buffer.from(JSON.stringify({ data: [{ id: "claude-sonnet-5-5" }], has_more: false })));
            res.emit("end");
          });
        };
        return req;
      },
    },
  };
});

import { ujiKoneksiPenyediaServer, verifikasiUrlDanDnsAman } from "@/lib/ai-penyedia-server";

describe("ujiKoneksiPenyediaServer", () => {
  beforeEach(() => {
    buatFetchAmanMock.mockReset();
    modelsListMock.mockReset();
    verifikasiUrlMock.mockReset();
  });

  it("mengizinkan query string SDK resmi Anthropic (?limit=20) saat uji koneksi", async () => {
    const hasil = await ujiKoneksiPenyediaServer({
      penyedia: "anthropic",
      baseUrl: null,
      apiKey: "sk-ant-api03-test1234567890",
    });

    expect(hasil.ok).toBe(true);
    expect(hasil.status).toBe("sukses");
    expect(hasil.modelTersedia).toContain("claude-sonnet-5-5");
    expect(modelsListMock).toHaveBeenCalledWith(expect.stringContaining("limit=20"));
    expect(buatFetchAmanMock).toHaveBeenCalledWith(
      expect.objectContaining({ izinQuery: true }),
    );
  });

  it("tetap menolak query string pada input baseUrl pengguna di verifikasiUrlDanDnsAman", async () => {
    const cek = await verifikasiUrlDanDnsAman("https://api.anthropic.com?foo=bar");
    expect(cek.ok).toBe(false);
    if (!cek.ok) {
      expect(cek.galat).toMatch(/query/i);
    }

    const hasil = await ujiKoneksiPenyediaServer({
      penyedia: "anthropic",
      baseUrl: "https://api.anthropic.com?foo=bar",
      apiKey: "sk-ant-api03-test1234567890",
    });
    expect(hasil.ok).toBe(false);
  });
});
