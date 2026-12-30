import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { periksa } from "../scripts/periksa-konten.mjs";

const DIST = path.resolve(import.meta.dirname, "..", "dist");

test("dist/ memuat berkas inti SEO, RSS, dan halaman 404 setelah build", () => {
  assert.ok(existsSync(DIST), "dist/ belum ada; jalankan npm run build lebih dulu");
  for (const berkas of [
    "index.html",
    "404.html",
    "rss.xml",
    "robots.txt",
    "llms.txt",
    "sitemap-index.xml",
  ]) {
    assert.ok(existsSync(path.join(DIST, berkas)), `berkas hilang di dist/: ${berkas}`);
  }
  const robots = readFileSync(path.join(DIST, "robots.txt"), "utf8");
  assert.match(robots, /Sitemap: https:\/\/blog\.jejakkinerja\.id\/sitemap-index\.xml/);
});

test("artikel terbit masuk dist/ dengan JSON-LD BlogPosting, artikel draf dikecualikan", () => {
  const { artikel } = periksa();
  for (const a of artikel) {
    const htmlPath = path.join(DIST, "artikel", a.slug, "index.html");
    if (a.data.draf) {
      assert.equal(existsSync(htmlPath), false, `artikel draf tidak boleh terbit: ${a.slug}`);
    } else {
      assert.ok(existsSync(htmlPath), `artikel terbit tidak ditemukan di dist/: ${a.slug}`);
      const html = readFileSync(htmlPath, "utf8");
      assert.match(html, /"@type":"BlogPosting"/);
    }
  }
});
