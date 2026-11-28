import { describe, expect, it } from "vitest";
import { slug, teksPolos, uraiInline, uraiMarkdown } from "../markdown";

describe("uraiMarkdown", () => {
  it("judul, paragraf, daftar, catatan", () => {
    const b = uraiMarkdown("## Mulai Cepat\n\nBaris satu\nbaris dua.\n\n- a\n- b\n\n1. satu\n2. dua\n\n> Penting");
    expect(b.map((x) => x.t)).toEqual(["judul", "paragraf", "daftar", "daftar", "catatan"]);
    expect(b[0]).toMatchObject({ level: 2, id: "mulai-cepat" });
    expect(b[1]).toEqual({ t: "paragraf", v: [{ t: "teks", v: "Baris satu baris dua." }] });
    expect(b[2]).toMatchObject({ urut: false, butir: [[{ t: "teks", v: "a" }], [{ t: "teks", v: "b" }]] });
    expect(b[3]).toMatchObject({ urut: true });
  });
});

describe("uraiInline", () => {
  it("tebal, kode, tautan", () => {
    expect(uraiInline("Buka **Catat** lalu `ingat:` di [Log](/log)")).toEqual([
      { t: "teks", v: "Buka " },
      { t: "tebal", v: [{ t: "teks", v: "Catat" }] },
      { t: "teks", v: " lalu " },
      { t: "kode", v: "ingat:" },
      { t: "teks", v: " di " },
      { t: "tautan", href: "/log", v: [{ t: "teks", v: "Log" }] },
    ]);
  });
  it("tautan berskema berbahaya menjadi teks", () => {
    expect(uraiInline("[klik](javascript:alert(1))")[0]).toEqual({ t: "teks", v: "klik" });
    expect(uraiInline("[x](//jahat.test)")[0]).toEqual({ t: "teks", v: "x" });
  });
});

describe("pembantu", () => {
  it("slug dan teks polos", () => {
    expect(slug("Kredit & Paket?")).toBe("kredit-paket");
    expect(teksPolos("## Judul\n**tebal** [tautan](/x)")).toBe("Judul tebal tautan");
  });
});
