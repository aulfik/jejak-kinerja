import { describe, expect, it } from "vitest";
import { BATAS_SPASI_MACET, spasiUjung } from "./macet";

describe("spasiUjung", () => {
  it("menjumlah potongan yang seluruhnya spasi", () => {
    let n = spasiUjung(0, '{"a": 1,\n  ');
    expect(n).toBe(3);
    n = spasiUjung(n, "   \n ");
    expect(n).toBe(8);
  });
  it("kembali ke spasi ujung potongan bila ada isi", () => {
    expect(spasiUjung(900, '"b": 2 ')).toBe(1);
  });
  it("mendeteksi keluaran macet", () => {
    let n = spasiUjung(0, '{"a": ');
    for (let i = 0; i < 400 && n <= BATAS_SPASI_MACET; i++) n = spasiUjung(n, "     ");
    expect(n).toBeGreaterThan(BATAS_SPASI_MACET);
  });
  it("indentasi JSON wajar jauh di bawah batas", () => {
    const json = JSON.stringify({ a: { b: { c: [1, 2, { d: "x" }] } } }, null, 2);
    let n = 0;
    let maks = 0;
    for (const ch of json.match(/[\s\S]{1,3}/g) ?? []) maks = Math.max(maks, (n = spasiUjung(n, ch)));
    expect(maks).toBeLessThan(50);
  });
});
