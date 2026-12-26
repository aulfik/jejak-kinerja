import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { asalPublik, klienIpDariRequest, periksaCsrfOrigin } from "@/lib/asal";
import { asalAplikasiDrive } from "@/lib/drive-server";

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

  it("mengabaikan x-forwarded-host, host, dan x-forwarded-proto bila APP_URL kosong dan tanpa allowlist", () => {
    vi.stubEnv("APP_URL", "");
    vi.stubEnv("ALLOWED_HOSTS", "");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("VERCEL_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");

    const req = new Request("http://localhost:3000/api/auth/google", {
      headers: {
        "x-forwarded-host": "skp.kampus.ac.id, internal.proxy",
        "x-forwarded-proto": "https",
        host: "127.0.0.1:3000",
      },
    });
    expect(asalPublik(req)).toBe("http://localhost:3000");
  });

  it("memakai url.origin bila APP_URL tidak valid dan tidak ada allowlist", () => {
    vi.stubEnv("APP_URL", "tidak-valid");
    vi.stubEnv("ALLOWED_HOSTS", "");
    const req = new Request("http://127.0.0.1:3000/catat", {
      headers: {
        host: "43.128.101.74",
        "x-forwarded-proto": "https",
      },
    });
    expect(asalPublik(req)).toBe("http://127.0.0.1:3000");
  });

  it("hanya mengizinkan host yang cocok persis (termasuk port) pada ALLOWED_HOSTS", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_URL", "");
    vi.stubEnv("ALLOWED_HOSTS", "app.jejakkinerja.id,staging.jejakkinerja.id:8443");

    const reqPortBeda = new Request("http://127.0.0.1:3000/masuk", {
      headers: {
        "x-forwarded-host": "app.jejakkinerja.id:1234",
        "x-forwarded-proto": "https",
      },
    });
    expect(asalPublik(reqPortBeda)).toBe("http://127.0.0.1:3000");

    const reqPortCocok = new Request("http://127.0.0.1:3000/masuk", {
      headers: {
        "x-forwarded-host": "staging.jejakkinerja.id:8443",
        "x-forwarded-proto": "https",
      },
    });
    expect(asalPublik(reqPortCocok)).toBe("https://staging.jejakkinerja.id:8443");
  });

  it("mengabaikan x-forwarded-proto palsu bila host tidak dipercaya", () => {
    vi.stubEnv("APP_URL", "");
    vi.stubEnv("ALLOWED_HOSTS", "app.jejakkinerja.id");
    vi.stubEnv("VERCEL", "");

    const req = new Request("http://127.0.0.1:3000/masuk", {
      headers: {
        "x-forwarded-host": "evil.example:8443",
        "x-forwarded-proto": "https",
      },
    });
    expect(asalPublik(req)).toBe("http://127.0.0.1:3000");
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

  it("bersikap fail-closed bila Origin dan Referer kosong kecuali sec-fetch-site same-origin", () => {
    vi.stubEnv("APP_URL", "https://app.jejakkinerja.id");
    expect(
      periksaCsrfOrigin(
        new Request("https://app.jejakkinerja.id/api/log", { method: "POST" }),
      ),
    ).toBe(false);

    expect(
      periksaCsrfOrigin(
        new Request("https://app.jejakkinerja.id/api/log", {
          method: "POST",
          headers: { "sec-fetch-site": "same-origin" },
        }),
      ),
    ).toBe(true);
  });

  it("menolak urlOrigin internal saat APP_URL sudah disetel", () => {
    vi.stubEnv("APP_URL", "https://jejakkinerja.id");
    expect(
      periksaCsrfOrigin(
        new Request("http://127.0.0.1:3000/api/log", {
          method: "POST",
          headers: { origin: "http://127.0.0.1:3000" },
        }),
      ),
    ).toBe(false);
  });

  it("asalAplikasiDrive mendelegasikan ke asalPublik agar menghormati allowlist proxy", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_URL", "");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    vi.stubEnv("ALLOWED_HOSTS", "app.jejakkinerja.id");

    const reqValid = new Request("http://127.0.0.1:3000/api/integrasi/drive/hubungkan", {
      headers: { "x-forwarded-host": "app.jejakkinerja.id", "x-forwarded-proto": "https" },
    });
    expect(asalAplikasiDrive(reqValid)).toBe("https://app.jejakkinerja.id");

    const reqSpoof = new Request("http://127.0.0.1:3000/api/integrasi/drive/hubungkan", {
      headers: { "x-forwarded-host": "evil.example", "x-forwarded-proto": "https" },
    });
    expect(asalAplikasiDrive(reqSpoof)).toBe("http://127.0.0.1:3000");
  });
});

describe("klienIpDariRequest", () => {
  it("mengabaikan header Vercel dan Cloudflare di VPS serta memakai x-real-ip atau hop paling kanan x-forwarded-for", () => {
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("TRUST_CLOUDFLARE", "");

    const reqRealIp = new Request("https://app.jejakkinerja.id/api/auth/otp", {
      headers: {
        "x-vercel-forwarded-for": "1.1.1.1",
        "cf-connecting-ip": "2.2.2.2",
        "x-real-ip": "203.0.113.5",
        "x-forwarded-for": "9.9.9.9, 203.0.113.9",
      },
    });
    expect(klienIpDariRequest(reqRealIp)).toBe("203.0.113.5");

    const reqXff = new Request("https://app.jejakkinerja.id/api/auth/otp", {
      headers: {
        "x-vercel-forwarded-for": "1.1.1.1",
        "cf-connecting-ip": "2.2.2.2",
        "x-forwarded-for": "1.2.3.4, 203.0.113.9",
      },
    });
    expect(klienIpDariRequest(reqXff)).toBe("203.0.113.9");
  });

  it("memakai x-vercel-forwarded-for hanya saat VERCEL aktif", () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("TRUST_CLOUDFLARE", "");
    const req = new Request("https://app.jejakkinerja.id/api/auth/otp", {
      headers: {
        "x-vercel-forwarded-for": "198.51.100.4, 10.0.0.1",
        "x-real-ip": "203.0.113.5",
      },
    });
    expect(klienIpDariRequest(req)).toBe("198.51.100.4");
  });

  it("memakai cf-connecting-ip hanya saat TRUST_CLOUDFLARE=1", () => {
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("TRUST_CLOUDFLARE", "1");
    const req = new Request("https://app.jejakkinerja.id/api/auth/otp", {
      headers: {
        "cf-connecting-ip": "198.51.100.77",
        "x-real-ip": "203.0.113.5",
      },
    });
    expect(klienIpDariRequest(req)).toBe("198.51.100.77");
  });
});
