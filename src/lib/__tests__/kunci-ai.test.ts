import { describe, expect, it, vi } from "vitest";
import {
  SkemaHapusKunciAi,
  SkemaSimpanKunciAi,
  SkemaUjiKunciAi,
  samarkanKunci,
  validasiFormatKunci,
} from "@/lib/kunci-ai";
import { dekripsiKunci, enkripsiKunci } from "@/lib/kunci-ai-kripto";

describe("kunci API pribadi (BYOK) & kripto AES-256-GCM", () => {
  it("memvalidasi awalan sk-ant- vs sk- dan menyamarkan hint", () => {
    const okAnthropic = validasiFormatKunci("anthropic", "  sk-ant-api03-abcdef1234567890xyz  ");
    expect(okAnthropic.ok).toBe(true);
    if (okAnthropic.ok) expect(okAnthropic.hint).toBe("sk-ant-...0xyz");

    expect(validasiFormatKunci("anthropic", "sk-proj-1234567890abcdef").ok).toBe(false);
    expect(validasiFormatKunci("openai", "sk-ant-api03-1234567890abcdef").ok).toBe(false);
    expect(validasiFormatKunci("openai", "sk-proj-1234567890abcd").ok).toBe(true);
    expect(samarkanKunci("sk-proj-1234567890abcd")).toBe("sk-...abcd");
  });

  it("melakukan enkripsi dan dekripsi round-trip serta menolak ciphertext terubah", () => {
    const rahasia = "sk-ant-api03-rahasia-pengujian-1234567890";
    const ct = enkripsiKunci(rahasia);
    expect(ct.startsWith("v1.")).toBe(true);
    expect(ct).not.toContain("rahasia");
    expect(dekripsiKunci(ct)).toBe(rahasia);

    const bagian = ct.split(".");
    const rusak = `${bagian[0]}.${bagian[1]}.${bagian[2]}.${bagian[3].slice(0, -2)}AA`;
    expect(() => dekripsiKunci(rusak)).toThrow();

    // v2 terikat AAD gagal bila tanpa AAD atau AAD berbeda konteks/user
    const ctV2 = enkripsiKunci(rahasia, "pengguna_kunci_ai:user-a");
    expect(ctV2.startsWith("v2.")).toBe(true);
    expect(dekripsiKunci(ctV2, "pengguna_kunci_ai:user-a")).toBe(rahasia);
    expect(() => dekripsiKunci(ctV2)).toThrow();
    expect(() => dekripsiKunci(ctV2, "pengguna_kunci_ai:user-b")).toThrow();

    // Auth tag pendek tidak sah ditolak
    const p = ctV2.split(".");
    const tagPendek = `${p[0]}.${p[1]}.${Buffer.from("abcd").toString("base64url")}.${p[3]}`;
    expect(() => dekripsiKunci(tagPendek, "pengguna_kunci_ai:user-a")).toThrow();
  });

  it("menolak fallback lokal saat produksi VPS tanpa BYOK_ENCRYPTION_KEY", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("BYOK_ENCRYPTION_KEY", "");
    vi.stubEnv("BYOK_ALLOW_DEV_FALLBACK", "");
    try {
      expect(() => enkripsiKunci("sk-ant-api03-rahasia-pengujian-1234567890")).toThrow(
        "Kunci enkripsi BYOK belum diatur di lingkungan produksi.",
      );
    } finally {
      vi.unstubAllEnvs();
    }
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
