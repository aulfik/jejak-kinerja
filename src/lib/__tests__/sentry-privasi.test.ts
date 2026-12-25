import { describe, expect, it } from "vitest";
import { opsiSentry } from "../sentry";
import {
  bersihkanBreadcrumb,
  bersihkanEvent,
  bersihkanNilai,
  kunciRahasia,
  PENANDA_RAHASIA,
  samarkanTeks,
  samarkanUrl,
} from "../sentry-privasi";
import {
  PENANDA_EMAIL,
  PENANDA_NIK,
  PENANDA_NIP,
  PENANDA_TELEPON,
} from "../privasi";

const NIP = "198501012010121001";
const NIK = "3201010101900001";
const EMAIL = "dosen.contoh@untan.ac.id";
const HP = "081234567890";

describe("samarkanTeks", () => {
  it("meredaksi NIP, NIK, email, dan nomor HP", () => {
    const hasil = samarkanTeks(
      `NIP ${NIP}, NIK ${NIK}, email ${EMAIL}, HP ${HP}`,
    );
    expect(hasil).toContain(PENANDA_NIP);
    expect(hasil).toContain(PENANDA_NIK);
    expect(hasil).toContain(PENANDA_EMAIL);
    expect(hasil).toContain(PENANDA_TELEPON);
    expect(hasil).not.toContain(NIP);
    expect(hasil).not.toContain(NIK);
    expect(hasil).not.toContain(EMAIL);
    expect(hasil).not.toContain(HP);
  });

  it("mempertahankan teks biasa", () => {
    expect(samarkanTeks("Gagal menyimpan log harian")).toBe("Gagal menyimpan log harian");
  });
});

describe("samarkanUrl", () => {
  it("membuang token dan OTP pada query string", () => {
    const hasil = samarkanUrl(
      "https://jejakkinerja.id/api/auth/callback?access_token=abc123rahasia&otp=123456&status=ok",
    );
    expect(hasil).toBe(
      `https://jejakkinerja.id/api/auth/callback?access_token=${PENANDA_RAHASIA}&otp=${PENANDA_RAHASIA}&status=ok`,
    );
  });

  it("menyamarkan PII pada nilai query dan path", () => {
    const hasil = samarkanUrl(`https://jejakkinerja.id/dosen/${NIP}?email=${EMAIL}`);
    expect(hasil).not.toContain(NIP);
    expect(hasil).not.toContain(EMAIL);
    expect(hasil).toContain("https://jejakkinerja.id/dosen/");
  });
});

describe("kunciRahasia", () => {
  it("mengenali field kredensial", () => {
    for (const kunci of [
      "authorization",
      "Cookie",
      "set-cookie",
      "password",
      "access_token",
      "refreshToken",
      "x-api-key",
      "otp",
      "client_secret",
      "session_id",
    ]) {
      expect(kunciRahasia(kunci), kunci).toBe(true);
    }
  });

  it("tidak membuang metrik biasa", () => {
    for (const kunci of ["max_tokens", "token_count", "status", "durasi_ms", "nama"]) {
      expect(kunciRahasia(kunci), kunci).toBe(false);
    }
  });
});

describe("bersihkanNilai", () => {
  it("membersihkan objek bersarang dan array", () => {
    const hasil = bersihkanNilai({
      pengguna: { email: EMAIL, password: "rahasia123", daftar: [NIP, "aman"] },
    }) as Record<string, unknown>;
    const pengguna = hasil.pengguna as Record<string, unknown>;
    expect(pengguna.email).toBe(PENANDA_EMAIL);
    expect(pengguna.password).toBe(PENANDA_RAHASIA);
    expect(pengguna.daftar).toEqual([PENANDA_NIP, "aman"]);
  });

  it("tidak berputar tanpa henti pada objek sirkular", () => {
    const a: Record<string, unknown> = { nama: "a" };
    a.diri = a;
    expect(() => bersihkanNilai(a)).not.toThrow();
  });
});

describe("bersihkanEvent", () => {
  it("membuang header, cookie, body rahasia, dan identitas user", () => {
    const event = {
      message: `Gagal untuk NIP ${NIP}`,
      request: {
        url: `https://jejakkinerja.id/api/log?token=abc123rahasia`,
        headers: { authorization: "Bearer abc123", cookie: "sesi=1", accept: "application/json" },
        cookies: { sesi: "1" },
        data: { password: "rahasia123", otp: "123456", catatan: `NIK ${NIK}` },
      },
      user: { id: 7, email: EMAIL, username: "Aulia", ip_address: "10.0.0.1" },
      exception: { values: [{ value: `Error untuk ${EMAIL}` }] },
      extra: { konteks: { telepon: HP } },
      tags: { token: "abc123" },
    };

    const hasil = bersihkanEvent(event);

    expect(hasil.message).toBe(`Gagal untuk NIP ${PENANDA_NIP}`);
    expect(hasil.request?.url).toBe(
      `https://jejakkinerja.id/api/log?token=${PENANDA_RAHASIA}`,
    );
    expect(hasil.request?.headers).toEqual({
      authorization: PENANDA_RAHASIA,
      cookie: PENANDA_RAHASIA,
      accept: "application/json",
    });
    expect(hasil.request?.cookies).toBeUndefined();
    expect(hasil.request?.data).toEqual({
      password: PENANDA_RAHASIA,
      otp: PENANDA_RAHASIA,
      catatan: `NIK ${PENANDA_NIK}`,
    });
    expect(hasil.user).toEqual({ id: "7" });
    expect(hasil.exception?.values?.[0].value).toBe(`Error untuk ${PENANDA_EMAIL}`);
    expect((hasil.extra?.konteks as Record<string, unknown>).telepon).toBe(PENANDA_TELEPON);
    expect(hasil.tags).toEqual({ token: PENANDA_RAHASIA });
  });

  it("membersihkan breadcrumb dan span di dalam event", () => {
    const hasil = bersihkanEvent({
      breadcrumbs: [
        { message: `Kirim email ke ${EMAIL}`, data: { url: "https://api.contoh.id/x?otp=123456" } },
      ],
      spans: [
        {
          description: `POST https://api.contoh.id/auth?access_token=abc123`,
          data: { "db.query.text": `select * from users where nip = '${NIP}'` },
        },
      ],
    });
    expect(hasil.breadcrumbs?.[0].message).toBe(`Kirim email ke ${PENANDA_EMAIL}`);
    expect(hasil.breadcrumbs?.[0].data?.url).toBe(
      `https://api.contoh.id/x?otp=${PENANDA_RAHASIA}`,
    );
    expect(hasil.spans?.[0].description).not.toContain("abc123");
    expect(String(hasil.spans?.[0].data?.["db.query.text"])).toContain(PENANDA_NIP);
  });
});

describe("bersihkanBreadcrumb", () => {
  it("menyamarkan pesan console dan URL fetch", () => {
    const hasil = bersihkanBreadcrumb({
      category: "fetch",
      message: `GET untuk ${EMAIL}`,
      data: { url: `https://jejakkinerja.id/api/log?access_token=abc123`, method: "GET" },
    });
    expect(hasil.message).toBe(`GET untuk ${PENANDA_EMAIL}`);
    expect(hasil.data?.url).toBe(
      `https://jejakkinerja.id/api/log?access_token=${PENANDA_RAHASIA}`,
    );
    expect(hasil.data?.method).toBe("GET");
  });
});

describe("opsiSentry", () => {
  it("non-aktif tanpa DSN dan tidak mengirim PII bawaan", () => {
    const opsi = opsiSentry(undefined);
    expect(opsi.enabled).toBe(false);
    expect(opsi.dsn).toBeUndefined();
    expect(opsi.sendDefaultPii).toBe(false);
    expect(opsi.tracesSampleRate).toBe(0);
  });

  it("aktif dengan DSN dan sampling 100% di non-produksi", () => {
    const opsi = opsiSentry("https://kunci@o1.ingest.sentry.io/2");
    expect(opsi.enabled).toBe(true);
    expect(opsi.sendDefaultPii).toBe(false);
    expect(opsi.tracesSampleRate).toBe(1);
  });

  it("beforeSendSpan menyamarkan query rahasia pada description, url, http.url, dan http.query", () => {
    const opsi = opsiSentry("https://kunci@o1.ingest.sentry.io/2");
    const hasil = opsi.beforeSendSpan({
      description: "GET https://jejakkinerja.id/auth/callback?code=rahasia123&state=st456&token=tok789",
      data: {
        url: "https://jejakkinerja.id/api/integrasi/drive/callback?code=rahasia123&state=st456",
        "http.url": "https://jejakkinerja.id/api/log?token=tok789&ok=1",
        "http.query": "code=rahasia123&token=tok789&halaman=2",
      },
    }) as { description: string; data: Record<string, unknown> };

    expect(hasil.description).not.toContain("rahasia123");
    expect(hasil.description).not.toContain("tok789");
    expect(hasil.description).toContain(`code=${PENANDA_RAHASIA}`);
    expect(hasil.description).toContain(`token=${PENANDA_RAHASIA}`);
    expect(String(hasil.data.url)).toContain(`code=${PENANDA_RAHASIA}`);
    expect(String(hasil.data["http.url"])).toContain(`token=${PENANDA_RAHASIA}`);
    expect(String(hasil.data["http.url"])).toContain("ok=1");
    expect(String(hasil.data["http.query"])).toContain(`code=${PENANDA_RAHASIA}`);
    expect(String(hasil.data["http.query"])).toContain(`token=${PENANDA_RAHASIA}`);
    expect(String(hasil.data["http.query"])).toContain("halaman=2");
  });
});

describe("bersihkanEvent IP, signature, mechanism, dan stacktrace vars", () => {
  it("menyamarkan header IP klien dan tanda tangan webhook", () => {
    const hasil = bersihkanEvent({
      request: {
        headers: {
          "x-forwarded-for": "203.0.113.10",
          "x-real-ip": "203.0.113.11",
          "cf-connecting-ip": "203.0.113.12",
          "x-vercel-forwarded-for": "203.0.113.13",
          forwarded: "for=203.0.113.14",
          "sentry-hook-signature": "abcdef123456",
          "x-callback-signature": "fedcba654321",
          accept: "application/json",
        },
      },
    });
    expect(hasil.request?.headers).toEqual({
      "x-forwarded-for": PENANDA_RAHASIA,
      "x-real-ip": PENANDA_RAHASIA,
      "cf-connecting-ip": PENANDA_RAHASIA,
      "x-vercel-forwarded-for": PENANDA_RAHASIA,
      forwarded: PENANDA_RAHASIA,
      "sentry-hook-signature": PENANDA_RAHASIA,
      "x-callback-signature": PENANDA_RAHASIA,
      accept: "application/json",
    });
  });

  it("menyamarkan PII dan rahasia di mechanism.data dan stacktrace.frames[].vars", () => {
    const hasil = bersihkanEvent({
      exception: {
        values: [
          {
            value: "Gagal",
            mechanism: {
              type: "generic",
              data: { email: EMAIL, token: "rahasia-tok" },
            },
            stacktrace: {
              frames: [
                {
                  filename: "route.ts",
                  vars: { nip: NIP, password: "pw123", catatan: `hubungi ${HP}` },
                },
              ],
            },
          },
        ],
      },
    });
    const ex = hasil.exception?.values?.[0] as {
      mechanism?: { data?: Record<string, unknown> };
      stacktrace?: { frames?: Array<{ vars?: Record<string, unknown> }> };
    };
    expect(ex.mechanism?.data).toEqual({ email: PENANDA_EMAIL, token: PENANDA_RAHASIA });
    expect(ex.stacktrace?.frames?.[0].vars).toEqual({
      nip: PENANDA_NIP,
      password: PENANDA_RAHASIA,
      catatan: `hubungi ${PENANDA_TELEPON}`,
    });
  });
});
