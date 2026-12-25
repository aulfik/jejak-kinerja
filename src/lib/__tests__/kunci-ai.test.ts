import crypto from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SkemaHapusKunciAi,
  SkemaSimpanKunciAi,
  SkemaUjiKunciAi,
  samarkanKunci,
  validasiFormatKunci,
} from "@/lib/kunci-ai";
import {
  dekripsiKunci,
  enkripsiKunci,
  tandaTanganiCookieOauth,
  verifikasiCookieOauth,
} from "@/lib/kunci-ai-kripto";

function enkripsiLegacyUntukUji(plaintext: string, master: string, aad?: string): string {
  const key = crypto.createHash("sha256").update(master).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv, { authTagLength: 16 });
  if (aad) cipher.setAAD(Buffer.from(aad, "utf8"));
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  const prefix = aad ? "v2" : "v1";
  return `${prefix}.${iv.toString("base64url")}.${tag.toString("base64url")}.${ct.toString("base64url")}`;
}

describe("kunci API pribadi (BYOK) & kripto AES-256-GCM", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("memvalidasi awalan sk-ant- vs sk- dan menyamarkan hint", () => {
    const okAnthropic = validasiFormatKunci("anthropic", "  sk-ant-api03-abcdef1234567890xyz  ");
    expect(okAnthropic.ok).toBe(true);
    if (okAnthropic.ok) expect(okAnthropic.hint).toBe("sk-ant-...0xyz");

    expect(validasiFormatKunci("anthropic", "sk-proj-1234567890abcdef").ok).toBe(false);
    expect(validasiFormatKunci("openai", "sk-ant-api03-1234567890abcdef").ok).toBe(false);
    expect(validasiFormatKunci("openai", "sk-proj-1234567890abcd").ok).toBe(true);
    expect(samarkanKunci("sk-proj-1234567890abcd")).toBe("sk-...abcd");
  });

  it("melakukan enkripsi format baru v3 berbasis HKDF, menolak ciphertext terubah, dan tetap mendekripsi v1/v2 lama", () => {
    const master = "kunci-master-uji-hkdf-panjang-minimal-32-karakter";
    vi.stubEnv("BYOK_ENCRYPTION_KEY", master);
    const rahasia = "sk-ant-api03-rahasia-pengujian-1234567890";

    const ctV3 = enkripsiKunci(rahasia, "pengguna_kunci_ai:user-a");
    expect(ctV3.startsWith("v3.")).toBe(true);
    expect(ctV3).not.toContain("rahasia");
    expect(dekripsiKunci(ctV3, "pengguna_kunci_ai:user-a")).toBe(rahasia);
    expect(() => dekripsiKunci(ctV3)).toThrow();
    expect(() => dekripsiKunci(ctV3, "pengguna_kunci_ai:user-b")).toThrow();

    const bagian = ctV3.split(".");
    const rusak = `${bagian[0]}.${bagian[1]}.${bagian[2]}.${bagian[3].slice(0, -2)}AA`;
    expect(() => dekripsiKunci(rusak, "pengguna_kunci_ai:user-a")).toThrow();

    const tagPendek = `${bagian[0]}.${bagian[1]}.${Buffer.from("abcd").toString("base64url")}.${bagian[3]}`;
    expect(() => dekripsiKunci(tagPendek, "pengguna_kunci_ai:user-a")).toThrow();

    // Kompatibilitas mundur v1 dan v2 lama
    const ctV1Lama = enkripsiLegacyUntukUji(rahasia, master);
    expect(dekripsiKunci(ctV1Lama)).toBe(rahasia);

    const ctV2Lama = enkripsiLegacyUntukUji(rahasia, master, "pengguna_kunci_ai:user-a");
    expect(dekripsiKunci(ctV2Lama, "pengguna_kunci_ai:user-a")).toBe(rahasia);
    expect(() => dekripsiKunci(ctV2Lama, "pengguna_kunci_ai:user-b")).toThrow();

    // Domain separation HMAC cookie OAuth
    const payload = JSON.stringify({ state: "st-1", uid: "u-1" });
    const cookie = tandaTanganiCookieOauth(payload);
    expect(verifikasiCookieOauth(cookie)).toBe(payload);
    const body = cookie.split(".")[0];
    const sigLegacy = crypto
      .createHmac("sha256", crypto.createHash("sha256").update(master).digest())
      .update(body)
      .digest("base64url");
    expect(verifikasiCookieOauth(`${body}.${sigLegacy}`)).toBeNull();
  });

  it("menolak fallback diam-diam tanpa BYOK_ENCRYPTION_KEY baik di produksi maupun non-produksi", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("BYOK_ENCRYPTION_KEY", "");
    vi.stubEnv("BYOK_ALLOW_DEV_FALLBACK", "");
    expect(() => enkripsiKunci("sk-ant-api03-rahasia-pengujian-1234567890")).toThrow(
      "Kunci enkripsi BYOK belum diatur di lingkungan produksi.",
    );

    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("BYOK_ALLOW_DEV_FALLBACK", "");
    expect(() => enkripsiKunci("sk-ant-api03-rahasia-pengujian-1234567890")).toThrow();

    vi.stubEnv("BYOK_ALLOW_DEV_FALLBACK", "1");
    const ctDev = enkripsiKunci("sk-ant-api03-rahasia-pengujian-1234567890", "uji:dev");
    expect(dekripsiKunci(ctDev, "uji:dev")).toBe("sk-ant-api03-rahasia-pengujian-1234567890");
  });

  it("memvalidasi skema simpan, uji koneksi, dan hapus pengaturan kunci termasuk openai_kompatibel", () => {
    expect(SkemaSimpanKunciAi.safeParse({ penyedia: "anthropic", modelAnthropic: "claude-sonnet-4-5" }).success).toBe(true);
    expect(SkemaSimpanKunciAi.safeParse({ penyedia: "openai", modelOpenai: "model-palsu" }).success).toBe(false);
    expect(
      SkemaSimpanKunciAi.safeParse({
        penyedia: "openai_kompatibel",
        kustomBaseUrl: "https://openrouter.ai/api/v1",
        modelKustom: "google/gemini-2.5-flash",
      }).success,
    ).toBe(true);
    expect(SkemaHapusKunciAi.safeParse({ target: "semua" }).success).toBe(true);
    expect(SkemaHapusKunciAi.safeParse({ target: "openai_kompatibel" }).success).toBe(true);

    expect(validasiFormatKunci("openai_kompatibel", "kunci-kustom-1234567890").ok).toBe(true);
    expect(validasiFormatKunci("openai_kompatibel", "pendek").ok).toBe(false);
    expect(
      SkemaUjiKunciAi.safeParse({
        penyedia: "openai_kompatibel",
        baseUrl: "https://api.river.ai/v1",
      }).success,
    ).toBe(true);
  });
});
