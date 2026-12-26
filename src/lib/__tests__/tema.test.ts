// @vitest-environment jsdom
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { COOKIE_TEMA, bacaTemaCookie, rapikanTema, temaBerikutnya } from "@/lib/tema";

async function ambilSkripTemaAwal(): Promise<string> {
  const modul = await import("@/lib/tema-awal");
  return modul.SKRIP_TEMA_AWAL;
}

describe("tema aplikasi", () => {
  it("menormalkan nilai tema dengan bawaan terang", () => {
    expect(rapikanTema(undefined)).toBe("terang");
    expect(rapikanTema("GELAP")).toBe("gelap");
    expect(rapikanTema("sistem")).toBe("sistem");
    expect(rapikanTema("tidak-sah")).toBe("terang");
  });

  it("memutar pilihan tema berurutan", () => {
    expect(temaBerikutnya("terang")).toBe("gelap");
    expect(temaBerikutnya("gelap")).toBe("sistem");
    expect(temaBerikutnya("sistem")).toBe("terang");
  });

  it("membaca cookie skp_tema dan menyediakan SKRIP_TEMA_AWAL yang ringkas (UI-F01)", async () => {
    expect(bacaTemaCookie(`foo=bar; ${COOKIE_TEMA}=gelap; skp_tahun=2026`)).toBe("gelap");
    expect(bacaTemaCookie("foo=bar")).toBe("terang");
    const skrip = await ambilSkripTemaAwal();
    expect(skrip).toContain(COOKIE_TEMA);
    expect(skrip).toContain("skp_lebar");
    expect(Buffer.byteLength(skrip, "utf8")).toBeLessThan(300);
  });

  it("menyetel dataset.tema dan dataset.lebar dari cookie serta mengabaikan nilai tidak sah (UI-F01)", async () => {
    const skrip = await ambilSkripTemaAwal();
    document.documentElement.dataset.tema = "terang";
    delete document.documentElement.dataset.lebar;

    document.cookie = "skp_tema=gelap; path=/";
    document.cookie = "skp_lebar=boxed; path=/";
    new Function(skrip)();
    expect(document.documentElement.dataset.tema).toBe("gelap");
    expect(document.documentElement.dataset.lebar).toBe("boxed");

    document.documentElement.dataset.tema = "terang";
    delete document.documentElement.dataset.lebar;
    document.cookie = "skp_tema=xxx; path=/";
    document.cookie = "skp_lebar=acak; path=/";
    new Function(skrip)();
    expect(document.documentElement.dataset.tema).toBe("terang");
    expect(document.documentElement.dataset.lebar).toBeUndefined();
  });

  it("merender SKRIP_TEMA_AWAL sebagai inline script di <head> sebelum <body> tanpa /tema.js (UI-F01)", () => {
    const isiLayout = fs.readFileSync(path.join(process.cwd(), "src/app/layout.tsx"), "utf8");
    const posisiHead = isiLayout.indexOf("<head>");
    const posisiTutupHead = isiLayout.indexOf("</head>");
    const posisiBody = isiLayout.indexOf("<body");
    expect(posisiHead).toBeGreaterThan(-1);
    expect(posisiTutupHead).toBeGreaterThan(posisiHead);
    expect(posisiBody).toBeGreaterThan(posisiTutupHead);

    const blokHead = isiLayout.slice(posisiHead, posisiTutupHead);
    expect(blokHead).toContain("<script dangerouslySetInnerHTML={{ __html: SKRIP_TEMA_AWAL }} />");
    expect(isiLayout).not.toContain('src="/tema.js"');
  });
});
