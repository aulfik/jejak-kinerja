#!/usr/bin/env node
// Hasilkan semua aset ikon PNG dan favicon.ico dari satu sumber SVG kanonis (src/app/icon.svg).
// Pemakaian: node scripts/buat-ikon.cjs
// Memakai rsvg-convert bila tersedia, atau Playwright Chromium bawaan repo + Python 3 (Pillow) untuk favicon.ico.
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const akar = path.resolve(__dirname, "..");
const svgSumber = path.join(akar, "src", "app", "icon.svg");

if (!fs.existsSync(svgSumber)) {
  throw new Error(`Sumber SVG tidak ditemukan: ${svgSumber}`);
}

function cekPerintah(cmd) {
  try {
    execFileSync("which", [cmd], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

async function renderSemuaPng(daftar) {
  if (cekPerintah("rsvg-convert")) {
    for (const item of daftar) {
      fs.mkdirSync(path.dirname(item.tujuan), { recursive: true });
      if (item.penuh) {
        const tmpSvg = path.join(path.dirname(item.tujuan), ".tmp-penuh.svg");
        fs.writeFileSync(tmpSvg, fs.readFileSync(svgSumber, "utf-8").replace('rx="7"', 'rx="0"'));
        try {
          execFileSync("rsvg-convert", ["-w", String(item.ukuran), "-h", String(item.ukuran), "-o", item.tujuan, tmpSvg], {
            stdio: "ignore",
          });
        } finally {
          fs.rmSync(tmpSvg, { force: true });
        }
      } else {
        execFileSync("rsvg-convert", ["-w", String(item.ukuran), "-h", String(item.ukuran), "-o", item.tujuan, svgSumber], {
          stdio: "ignore",
        });
      }
    }
    return;
  }

  const { chromium } = require("playwright");
  const svgTeks = fs.readFileSync(svgSumber, "utf-8");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const item of daftar) {
      fs.mkdirSync(path.dirname(item.tujuan), { recursive: true });
      const svgDipakai = item.penuh ? svgTeks.replace('rx="7"', 'rx="0"') : svgTeks;
      await page.setViewportSize({ width: item.ukuran, height: item.ukuran });
      await page.setContent(
        `<!doctype html><html><body style="margin:0;padding:0;width:${item.ukuran}px;height:${item.ukuran}px;overflow:hidden;background:transparent;">${svgDipakai.replace("<svg ", `<svg width="${item.ukuran}" height="${item.ukuran}" style="display:block;" `)}</body></html>`,
      );
      await page.screenshot({ path: item.tujuan, omitBackground: !item.penuh });
    }
  } finally {
    await browser.close();
  }
}

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "jk-ikon-"));
  try {
    const png16 = path.join(tmpDir, "16.png");
    const png32 = path.join(tmpDir, "32.png");
    const png48 = path.join(tmpDir, "48.png");

    const daftar = [
      // Apple Touch Icon iOS memotong sudut otomatis; latar penuh mencegah sudut hitam.
      { ukuran: 180, tujuan: path.join(akar, "src", "app", "apple-icon.png"), penuh: true },
      { ukuran: 192, tujuan: path.join(akar, "public", "icon-192.png") },
      { ukuran: 512, tujuan: path.join(akar, "public", "icon-512.png") },
      { ukuran: 16, tujuan: path.join(akar, "ekstensi", "src", "icons", "icon16.png") },
      { ukuran: 48, tujuan: path.join(akar, "ekstensi", "src", "icons", "icon48.png") },
      { ukuran: 128, tujuan: path.join(akar, "ekstensi", "src", "icons", "icon128.png") },
      { ukuran: 16, tujuan: png16 },
      { ukuran: 32, tujuan: png32 },
      { ukuran: 48, tujuan: png48 },
    ];

    await renderSemuaPng(daftar);
    for (const item of daftar.slice(0, 6)) {
      console.log(`Dibuat: ${path.relative(akar, item.tujuan)} (${item.ukuran}x${item.ukuran})`);
    }

    const faviconTujuan = path.join(akar, "src", "app", "favicon.ico");
    const skripPy = [
      "import sys",
      "from PIL import Image",
      "imgs = [Image.open(p).convert('RGBA') for p in sys.argv[1:4]]",
      "imgs[2].save(sys.argv[4], format='ICO', append_images=[imgs[0], imgs[1]])",
    ].join("\n");
    execFileSync("python3", ["-c", skripPy, png16, png32, png48, faviconTujuan], { stdio: "inherit" });
    console.log(`Dibuat: ${path.relative(akar, faviconTujuan)} (16x16, 32x32, 48x48)`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
