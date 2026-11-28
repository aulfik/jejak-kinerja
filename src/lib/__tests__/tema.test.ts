import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { COOKIE_TEMA, bacaTemaCookie, rapikanTema, temaBerikutnya } from "@/lib/tema";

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

  it("membaca cookie skp_tema dan menyediakan skrip statis public/tema.js yang ringkas", () => {
    expect(bacaTemaCookie(`foo=bar; ${COOKIE_TEMA}=gelap; skp_tahun=2026`)).toBe("gelap");
    expect(bacaTemaCookie("foo=bar")).toBe("terang");
    const skrip = fs.readFileSync(path.join(process.cwd(), "public/tema.js"), "utf8");
    expect(skrip).toContain(COOKIE_TEMA);
    expect(Buffer.byteLength(skrip, "utf8")).toBeLessThan(300);
  });
});
