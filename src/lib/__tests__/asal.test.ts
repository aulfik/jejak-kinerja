import { afterEach, describe, expect, it, vi } from "vitest";
import { asalPublik } from "@/lib/asal";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("asalPublik", () => {
  it("memprioritaskan APP_URL bila valid di atas header proxy", () => {
    vi.stubEnv("APP_URL", "https://app.jejakkinerja.id/masuk");
    const req = new Request("http://127.0.0.1:3000/api/auth/google", {
      headers: {
        "x-forwarded-host": "palsu.example.com",
        "x-forwarded-proto": "http",
        host: "localhost:3000",
      },
    });
    expect(asalPublik(req)).toBe("https://app.jejakkinerja.id");
  });

  it("memakai x-forwarded-host dan x-forwarded-proto bila APP_URL kosong", () => {
    vi.stubEnv("APP_URL", "");
    const req = new Request("http://localhost:3000/api/auth/google", {
      headers: {
        "x-forwarded-host": "skp.kampus.ac.id, internal.proxy",
        "x-forwarded-proto": "https",
        host: "127.0.0.1:3000",
      },
    });
    expect(asalPublik(req)).toBe("https://skp.kampus.ac.id");
  });

  it("memakai header host bila x-forwarded-host tidak ada", () => {
    vi.stubEnv("APP_URL", "tidak-valid");
    const req = new Request("http://127.0.0.1:3000/catat", {
      headers: {
        host: "43.128.101.74",
      },
    });
    expect(asalPublik(req)).toBe("http://43.128.101.74");
  });

  it("menolak header host tidak sah dan fallback ke request.url", () => {
    vi.stubEnv("APP_URL", "");
    const req = new Request("http://localhost:3000/masuk", {
      headers: {
        "x-forwarded-host": "jahat.com/path?a=1",
        host: "evil@host",
      },
    });
    expect(asalPublik(req)).toBe("http://localhost:3000");
  });
});
