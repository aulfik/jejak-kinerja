import { afterEach, describe, expect, it, vi } from "vitest";
import { asalPublik, periksaCsrfOrigin } from "@/lib/asal";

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

  it("mengabaikan x-forwarded-host yang tidak ada di ALLOWED_HOSTS saat produksi", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_URL", "");
    vi.stubEnv("ALLOWED_HOSTS", "app.jejakkinerja.id");

    const reqSpoof = new Request("http://127.0.0.1:3000/api/auth/otp", {
      headers: { "x-forwarded-host": "evil.example.com", "x-forwarded-proto": "https" },
    });
    expect(asalPublik(reqSpoof)).toBe("http://127.0.0.1:3000");

    const reqValid = new Request("http://127.0.0.1:3000/api/auth/otp", {
      headers: { "x-forwarded-host": "app.jejakkinerja.id", "x-forwarded-proto": "https" },
    });
    expect(asalPublik(reqValid)).toBe("https://app.jejakkinerja.id");
  });

  it("memverifikasi kesamaan origin untuk proteksi CSRF cookie", () => {
    vi.stubEnv("APP_URL", "https://app.jejakkinerja.id");
    expect(
      periksaCsrfOrigin(
        new Request("https://app.jejakkinerja.id/api/pengguna/hapus", {
          method: "POST",
          headers: { origin: "https://app.jejakkinerja.id", "sec-fetch-site": "same-origin" },
        }),
      ),
    ).toBe(true);

    expect(
      periksaCsrfOrigin(
        new Request("https://app.jejakkinerja.id/api/pengguna/hapus", {
          method: "POST",
          headers: { origin: "https://penyerang.example", "sec-fetch-site": "cross-site" },
        }),
      ),
    ).toBe(false);

    expect(
      periksaCsrfOrigin(
        new Request("https://app.jejakkinerja.id/api/pengguna/hapus", {
          method: "POST",
          headers: { origin: "null" },
        }),
      ),
    ).toBe(false);
  });
});
