import { EventEmitter } from "node:events";
import type { EventEmitter as NodeEventEmitter } from "node:events";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { requestMock, lookupMock } = vi.hoisted(() => ({
  requestMock: vi.fn(),
  lookupMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("node:dns/promises", () => ({
  default: { lookup: lookupMock },
  lookup: lookupMock,
}));
vi.mock("node:https", () => ({
  default: { request: requestMock },
  request: requestMock,
}));

import { buatFetchAmanTersemat } from "@/lib/ssrf-fetch";

describe("buatFetchAmanTersemat (REAUDIT-15)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    lookupMock.mockResolvedValue([{ address: "93.184.216.34", family: 4 }]);
  });

  it("tetap menghancurkan stream respons saat signal abort terpicu setelah header diterima", async () => {
    const req = Object.assign(new EventEmitter(), {
      write: vi.fn(),
      end: vi.fn(),
      destroy: vi.fn(),
    }) as NodeEventEmitter & { write: ReturnType<typeof vi.fn>; end: ReturnType<typeof vi.fn>; destroy: ReturnType<typeof vi.fn> };

    const res = Object.assign(new EventEmitter(), {
      statusCode: 200,
      statusMessage: "OK",
      headers: { "content-type": "text/plain" },
      resume: vi.fn(),
      destroy: vi.fn(),
    });

    requestMock.mockImplementation((_opts: unknown, cb: (r: typeof res) => void) => {
      queueMicrotask(() => cb(res));
      return req;
    });

    const ac = new AbortController();
    const fetchAman = buatFetchAmanTersemat({ timeoutMs: 5_000, maksByteRespons: 1024 });
    const response = await fetchAman("https://example.com/stream", { signal: ac.signal });
    ac.abort(new Error("timeout body"));

    expect(res.destroy).toHaveBeenCalled();
    expect(req.destroy).toHaveBeenCalled();
    await expect(response.text()).rejects.toThrow();
  });

  it("tidak melempar double-error saat ukuran body melebihi maksByteRespons", async () => {
    const req = Object.assign(new EventEmitter(), {
      write: vi.fn(),
      end: vi.fn(),
      destroy: vi.fn(),
    });
    const res = Object.assign(new EventEmitter(), {
      statusCode: 200,
      statusMessage: "OK",
      headers: { "content-type": "text/plain" },
      resume: vi.fn(),
      destroy(this: NodeEventEmitter, err?: Error) {
        if (err) this.emit("error", err);
      },
    });

    requestMock.mockImplementation((_opts: unknown, cb: (r: typeof res) => void) => {
      queueMicrotask(() => {
        cb(res);
        queueMicrotask(() => res.emit("data", Buffer.alloc(200)));
      });
      return req;
    });

    const fetchAman = buatFetchAmanTersemat({ timeoutMs: 5_000, maksByteRespons: 50 });
    const response = await fetchAman("https://example.com/besar");
    await expect(response.text()).rejects.toThrow(/melebihi batas/i);
  });
});
