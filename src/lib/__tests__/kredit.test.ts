import { afterEach, describe, expect, it } from "vitest";
import {
  adaTautanBayarLangsung,
  bersihkanUrlBayar,
  HARGA_LAYANAN_BAWAAN,
  hitungKreditDariBiaya,
  kreditDariToken,
  pesanKreditKurang,
  rupiah,
  tautanBayarPaket,
  TAUTAN_BAYAR_BAWAAN,
} from "../kredit";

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
  it("menghitung kredit dari biaya resmi + harga tambahan layanan", () => {
    // $0.001 * 16500 = Rp 16.5 dasar; +100% layanan = Rp 16.5; total Rp 33 -> ceil(33 / 20) = 2 kredit
    const res = hitungKreditDariBiaya(0.001, HARGA_LAYANAN_BAWAAN);
    expect(res).toEqual({ kredit: 2, dasarIdr: 16.5, layananIdr: 16.5 });

    // Mode pengali tetap fallback ke kreditDariToken
    const tetap = hitungKreditDariBiaya(
      0.001,
      { ...HARGA_LAYANAN_BAWAAN, mode: "pengali_tetap" },
      { model: "deepseek-ai/DeepSeek-V4.1-Flash", input: 8017, output: 569, cache: 6096 },
    );
    expect(tetap).toEqual({ kredit: 2, dasarIdr: null, layananIdr: null });
  });
});

describe("teks", () => {
  it("pesan kredit kurang", () => {
    expect(pesanKreditKurang(0, 3)).toContain("habis");
    expect(pesanKreditKurang(5, 25)).toContain("tersisa 5");
  });
  it("rupiah", () => {
    expect(rupiah(49000)).toBe("Rp49.000");
  });
});

describe("tautan pembayaran paket", () => {
  const envAsli = {
    dasar: process.env.NEXT_PUBLIC_URL_BAYAR_DASAR,
    hemat: process.env.NEXT_PUBLIC_URL_BAYAR_HEMAT,
  };

  afterEach(() => {
    if (envAsli.dasar === undefined) delete process.env.NEXT_PUBLIC_URL_BAYAR_DASAR;
    else process.env.NEXT_PUBLIC_URL_BAYAR_DASAR = envAsli.dasar;
    if (envAsli.hemat === undefined) delete process.env.NEXT_PUBLIC_URL_BAYAR_HEMAT;
    else process.env.NEXT_PUBLIC_URL_BAYAR_HEMAT = envAsli.hemat;
  });

  it("mengembalikan URL Mayar bawaan untuk Paket Dasar dan Paket Hemat", () => {
    delete process.env.NEXT_PUBLIC_URL_BAYAR_DASAR;
    delete process.env.NEXT_PUBLIC_URL_BAYAR_HEMAT;

    expect(tautanBayarPaket("Paket Dasar")).toBe(TAUTAN_BAYAR_BAWAAN["Paket Dasar"]);
    expect(tautanBayarPaket("Paket Hemat")).toBe(TAUTAN_BAYAR_BAWAAN["Paket Hemat"]);
    expect(tautanBayarPaket("Paket Lain")).toBeNull();
    expect(adaTautanBayarLangsung()).toBe(true);
  });

  it("mendukung penimpaan env, menghapus trailing slash, serta menonaktifkan lewat off atau tanda hubung", () => {
    process.env.NEXT_PUBLIC_URL_BAYAR_DASAR = "https://contoh.myr.id/pl/dasar/";
    process.env.NEXT_PUBLIC_URL_BAYAR_HEMAT = "off";

    expect(tautanBayarPaket("Paket Dasar")).toBe("https://contoh.myr.id/pl/dasar");
    expect(tautanBayarPaket("Paket Hemat")).toBeNull();
    expect(adaTautanBayarLangsung()).toBe(true);

    process.env.NEXT_PUBLIC_URL_BAYAR_DASAR = "-";
    expect(tautanBayarPaket("Paket Dasar")).toBeNull();
    expect(adaTautanBayarLangsung()).toBe(false);
  });

  it("menolak URL tidak valid atau skema non-http", () => {
    expect(bersihkanUrlBayar("javascript:alert(1)")).toBeNull();
    expect(bersihkanUrlBayar("bukan-url")).toBeNull();
    expect(bersihkanUrlBayar("", "https://contoh.myr.id/pl/hemat/")).toBe("https://contoh.myr.id/pl/hemat");
  });
});
