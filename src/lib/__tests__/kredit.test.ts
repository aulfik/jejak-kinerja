import { describe, expect, it } from "vitest";
import { kreditDariToken, pesanKreditKurang, rupiah } from "../kredit";

describe("kreditDariToken (cermin SQL kredit_dari_token)", () => {
  it("rata-rata pemakaian DeepSeek di lokal", () => {
    expect(kreditDariToken("deepseek-ai/DeepSeek-V4.1-Flash", 8017, 569, 6096)).toBe(2);
    expect(kreditDariToken("x", 9287, 6298, 5907)).toBe(8);
    expect(kreditDariToken("x", 9821, 17066, 8231)).toBe(18);
  });
  it("Anthropic: input tanpa cache dan pengali harga", () => {
    expect(kreditDariToken("claude-haiku-5-5", 2000, 600, 6000)).toBe(12);
    expect(kreditDariToken("claude-sonnet-5-5", 1000, 1000, 0)).toBe(32);
  });
  it("tanpa token → 0; sedikit token → 1", () => {
    expect(kreditDariToken("palsu", 0, 0, 0)).toBe(0);
    expect(kreditDariToken("palsu", 10, 5, 0)).toBe(1);
  });
});

describe("teks", () => {
  it("pesan kredit kurang", () => {
    expect(pesanKreditKurang(0, 3)).toContain("habis");
    expect(pesanKreditKurang(5, 25)).toContain("tersisa 5");
  });
  it("rupiah", () => {
    expect(rupiah(49000)).toBe("Rp 49.000");
  });
});
