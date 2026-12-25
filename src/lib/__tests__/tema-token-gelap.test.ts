import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const GLOBALS_PATH = path.join(ROOT, "src/app/globals.css");

function bacaBlokCss(css: string, penandaMulai: string, penandaAkhir: string): string {
  const awal = css.indexOf(penandaMulai);
  const akhir = css.indexOf(penandaAkhir, awal + penandaMulai.length);
  expect(awal, `penanda mulai "${penandaMulai}" tidak ditemukan`).toBeGreaterThanOrEqual(0);
  expect(akhir, `penanda akhir "${penandaAkhir}" tidak ditemukan`).toBeGreaterThan(awal);
  return css.slice(awal, akhir);
}

function ekstrakTokenWarna(blok: string): Map<string, string> {
  const peta = new Map<string, string>();
  for (const m of blok.matchAll(/(--(?:color-[a-z]+-\d+|bg-surface))\s*:\s*(#[0-9a-fA-F]{3,8})\s*;/g)) {
    peta.set(m[1], m[2].toLowerCase());
  }
  return peta;
}

function hexKeRgb(hex: string): [number, number, number] {
  const bersih = hex.replace("#", "");
  const penuh = bersih.length === 3 ? bersih.split("").map((c) => c + c).join("") : bersih;
  return [
    parseInt(penuh.slice(0, 2), 16),
    parseInt(penuh.slice(2, 4), 16),
    parseInt(penuh.slice(4, 6), 16),
  ];
}

function luminansiRelatif(hex: string): number {
  const [r, g, b] = hexKeRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function rasioKontras(fg: string, bg: string): number {
  const l1 = luminansiRelatif(fg);
  const l2 = luminansiRelatif(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function kumpulkanTokenDipakaiDiSrc(): string[] {
  const dipakai = new Set<string>();
  const warna =
    /(?:bg|text|border|ring|divide|from|to|via|fill|stroke|outline|decoration|accent|caret|shadow)-(slate|gray|zinc|neutral|stone|blue|indigo|sky|cyan|green|emerald|teal|lime|yellow|amber|orange|red|rose|purple|violet|fuchsia|pink)-(\d{2,3})/g;

  function telusuri(dir: string) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const penuh = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (ent.name === "__tests__") continue;
        telusuri(penuh);
      } else if (/\.(tsx?|css)$/.test(ent.name) && !/\.test\./.test(ent.name)) {
        const isi = fs.readFileSync(penuh, "utf8");
        for (const m of isi.matchAll(warna)) {
          dipakai.add(`--color-${m[1]}-${m[2]}`);
        }
      }
    }
  }

  telusuri(path.join(ROOT, "src"));
  return [...dipakai].sort();
}

function kumpulkanBerkasSumber(): string[] {
  const daftar: string[] = [];
  function telusuri(dir: string) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const penuh = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (ent.name === "__tests__") continue;
        telusuri(penuh);
      } else if (/\.(tsx?)$/.test(ent.name) && !/\.test\./.test(ent.name)) {
        daftar.push(penuh);
      }
    }
  }
  telusuri(path.join(ROOT, "src"));
  return daftar;
}

describe("token warna mode gelap di globals.css (UI-01 & UI-04)", () => {
  const css = fs.readFileSync(GLOBALS_PATH, "utf8");
  const blokGelap = bacaBlokCss(css, 'html[data-tema="gelap"]', "@media (prefers-color-scheme: dark)");
  const blokSistem = bacaBlokCss(css, "@media (prefers-color-scheme: dark)", "@theme {");
  const blokTerang = bacaBlokCss(css, "@theme {", "@layer base {");

  const tokenGelap = ekstrakTokenWarna(blokGelap);
  const tokenSistem = ekstrakTokenWarna(blokSistem);
  const tokenTerang = ekstrakTokenWarna(blokTerang);

  it("kedua blok gelap memiliki daftar token warna yang identik", () => {
    const kunciGelap = [...tokenGelap.keys()].sort();
    const kunciSistem = [...tokenSistem.keys()].sort();
    expect(kunciGelap).toEqual(kunciSistem);
  });

  it("setiap token --color-* yang dipakai di src/ dan ada di tema terang juga terdefinisi di kedua blok gelap", () => {
    const tokenWajib = [
      "--color-emerald-300",
      "--color-emerald-400",
      "--color-emerald-900",
      "--color-emerald-950",
      "--color-teal-900",
      "--color-pink-900",
    ];
    for (const t of tokenWajib) {
      expect(tokenGelap.has(t), `${t} hilang dari html[data-tema="gelap"]`).toBe(true);
      expect(tokenSistem.has(t), `${t} hilang dari html[data-tema="sistem"]`).toBe(true);
    }

    const dipakai = kumpulkanTokenDipakaiDiSrc();
    const hilangGelap = dipakai.filter((t) => tokenTerang.has(t) && !tokenGelap.has(t));
    const hilangSistem = dipakai.filter((t) => tokenTerang.has(t) && !tokenSistem.has(t));
    expect(hilangGelap, `Token hilang di html[data-tema="gelap"]`).toEqual([]);
    expect(hilangSistem, `Token hilang di html[data-tema="sistem"]`).toEqual([]);
  });

  it("pasangan warna teks dan latar gelap memenuhi kontras WCAG AA (>= 4.5:1)", () => {
    const emerald900 = tokenGelap.get("--color-emerald-900")!;
    const emerald50 = tokenGelap.get("--color-emerald-50")!;
    const bgSurface = tokenGelap.get("--bg-surface")!;
    const teal900 = tokenGelap.get("--color-teal-900")!;
    const teal50 = tokenGelap.get("--color-teal-50")!;
    const pink900 = tokenGelap.get("--color-pink-900")!;
    const pink100 = tokenGelap.get("--color-pink-100")!;

    expect(rasioKontras(emerald900, emerald50)).toBeGreaterThanOrEqual(4.5);
    expect(rasioKontras(emerald900, bgSurface)).toBeGreaterThanOrEqual(4.5);
    expect(rasioKontras(teal900, teal50)).toBeGreaterThanOrEqual(4.5);
    expect(rasioKontras(pink900, pink100)).toBeGreaterThanOrEqual(4.5);
  });

  it("komponen tidak memakai varian Tailwind dark: yang mengikuti OS alih-alih data-tema", () => {
    const berkasDenganDark = kumpulkanBerkasSumber()
      .filter((berkas) => /(?:^|[\s"'`])dark:[a-z0-9-]+/i.test(fs.readFileSync(berkas, "utf8")))
      .map((berkas) => path.relative(ROOT, berkas));

    expect(berkasDenganDark).toEqual([]);
  });
});
