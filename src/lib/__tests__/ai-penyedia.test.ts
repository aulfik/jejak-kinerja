import { describe, expect, it } from "vitest";
import {
  SkemaKonfigAiGlobal,
  SkemaSimpanPenyediaAi,
  adalahIpPrivat,
  samarkanKunciAdmin,
  validasiBaseUrlAman,
} from "../ai-penyedia";

describe("ai-penyedia", () => {
  it("menyamarkan API key tanpa membocorkan bagian tengah", () => {
    expect(samarkanKunciAdmin("rv_live_1234567890abcdef")).toBe("rv_live_••••cdef");
    expect(samarkanKunciAdmin("sk-ant-api03-abcdef9999")).toBe("sk-ant-••••9999");
    expect(samarkanKunciAdmin("tokenpanjangsekali1234")).toBe("toke••••1234");
  });

  it("menolak IP privat, loopback di produksi, dan metadata cloud (SSRF)", () => {
    expect(adalahIpPrivat("169.254.169.254")).toBe(true);
    expect(adalahIpPrivat("10.0.0.5")).toBe(true);
    expect(adalahIpPrivat("172.16.5.1")).toBe(true);
    expect(adalahIpPrivat("192.168.1.1")).toBe(true);
    expect(adalahIpPrivat("127.0.0.1", false)).toBe(true);
    expect(adalahIpPrivat("127.0.0.1", true)).toBe(false);
    expect(adalahIpPrivat("::1", false)).toBe(true);
    expect(adalahIpPrivat("fe80::1")).toBe(true);
    expect(adalahIpPrivat("::ffff:7f00:1")).toBe(true);
    expect(adalahIpPrivat("::ffff:a9fe:a9fe")).toBe(true);
    expect(adalahIpPrivat("::127.0.0.1")).toBe(true);
    expect(adalahIpPrivat("64:ff9b::169.254.169.254")).toBe(true);
    expect(adalahIpPrivat("64:ff9b:1::1")).toBe(true);
    expect(adalahIpPrivat("fec0::1")).toBe(true);
    expect(adalahIpPrivat("::ffff:0:127.0.0.1")).toBe(true);
    expect(adalahIpPrivat("2001:0000:4136:e378:8000:63bf:3fff:fdd2")).toBe(true);
    expect(adalahIpPrivat("2002:0a00:0001::1")).toBe(true);
    expect(adalahIpPrivat("fd12:3456::1")).toBe(true);
    expect(adalahIpPrivat("8.8.8.8")).toBe(false);
    expect(adalahIpPrivat("2606:4700:4700::1111")).toBe(false);
  });

  it("memvalidasi Base URL secara ketat di produksi dan melonggarkan localhost di lokal", () => {
    expect(validasiBaseUrlAman("", { produksi: true })).toEqual({ ok: true, url: null });
    expect(validasiBaseUrlAman("https://api.river.ai/v1/", { produksi: true })).toEqual({
      ok: true,
      url: "https://api.river.ai/v1",
    });

    expect(validasiBaseUrlAman("http://api.river.ai/v1", { produksi: true }).ok).toBe(false);
    expect(validasiBaseUrlAman("https://169.254.169.254/latest", { produksi: true }).ok).toBe(false);
    expect(validasiBaseUrlAman("https://192.168.1.10/v1", { produksi: true }).ok).toBe(false);
    expect(validasiBaseUrlAman("https://localhost:11434/v1", { produksi: true }).ok).toBe(false);
    expect(validasiBaseUrlAman("https://metadata.google.internal/v1", { produksi: true }).ok).toBe(false);
    expect(validasiBaseUrlAman("https://user:pass@api.river.ai/v1", { produksi: true }).ok).toBe(false);

    expect(validasiBaseUrlAman("http://localhost:11434/v1", { produksi: false })).toEqual({
      ok: true,
      url: "http://localhost:11434/v1",
    });
    expect(validasiBaseUrlAman("http://192.168.1.10/v1", { produksi: false }).ok).toBe(false);
  });

  it("memvalidasi skema penyimpanan penyedia dan konfigurasi global", () => {
    const valid = SkemaSimpanPenyediaAi.safeParse({
      peran: "utama",
      label: "River Utama",
      penyedia: "river",
      baseUrl: "https://api.river.ai/v1",
      apiKey: "rv_live_1234567890",
      modelLog: "deepseek-ai/DeepSeek-V4.1-Flash",
      reasoningEffort: "low",
      aktif: true,
    });
    expect(valid.success).toBe(true);

    const global = SkemaKonfigAiGlobal.safeParse({
      penyediaAktif: "river",
      failoverAktif: true,
    });
    expect(global.success).toBe(true);
  });
});
