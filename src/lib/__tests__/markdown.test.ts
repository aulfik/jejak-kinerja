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

  it("mendukung gambar lokal /bantuan/ yang aman dan menolak jalur berisiko", () => {
    const b = uraiMarkdown(
      'Teks pembuka.\n\n![Beranda Jejak Kinerja](/bantuan/beranda.webp "Tampilan beranda")\n\n![Tanpa keterangan](/bantuan/log-harian.png)\n\n![Traversal](/bantuan/../secret.png)\n\n![Eksternal](https://evil.example/a.png)\n\n![XSS](javascript:alert(1))',
    );
    expect(b[0]).toEqual({ t: "paragraf", v: [{ t: "teks", v: "Teks pembuka." }] });
    expect(b[1]).toEqual({
      t: "gambar",
      alt: "Beranda Jejak Kinerja",
      src: "/bantuan/beranda.webp",
      keterangan: "Tampilan beranda",
    });
    expect(b[2]).toEqual({
      t: "gambar",
      alt: "Tanpa keterangan",
      src: "/bantuan/log-harian.png",
    });
    expect(b.filter((x) => x.t === "gambar")).toHaveLength(2);
  });

  it("mengurai blok kode berpagar (prompt, bash, tanpa bahasa, serta pagar belum tertutup)", () => {
    const b = uraiMarkdown(
      [
        "Pengantar.",
        "",
        "```prompt",
        "Baris prompt satu",
        "# Bukan heading",
        "- Bukan daftar",
        "```",
        "",
        "```bash",
        "agy mcp add jejak-kinerja https://jejakkinerja.id/api/mcp",
        "```",
        "",
        "```",
        "teks polos",
      ].join("\n"),
    );

    expect(b).toEqual([
      { t: "paragraf", v: [{ t: "teks", v: "Pengantar." }] },
      { t: "kode", bahasa: "prompt", isi: "Baris prompt satu\n# Bukan heading\n- Bukan daftar" },
      { t: "kode", bahasa: "bash", isi: "agy mcp add jejak-kinerja https://jejakkinerja.id/api/mcp" },
      { t: "kode", isi: "teks polos" },
    ]);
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
    expect(teksPolos("## Judul\n**tebal** ![Alt gambar](/bantuan/uji.webp) [tautan](/x)")).toBe("Judul tebal Alt gambar tautan");
    expect(teksPolos("```prompt\nPasang MCP\n```\n```bash\necho ok\n```")).toBe("Pasang MCP echo ok");
  });
});
