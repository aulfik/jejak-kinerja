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

test("beranda memakai masthead publikasi dan tidak menggandakan cerita unggulan di feed", () => {
  const html = readFileSync(path.join(DIST, "index.html"), "utf8");
  assert.match(html, /<header class="masthead"/);
  assert.match(html, /<nav class="masthead__nav" aria-label="Navigasi publikasi"/);
  assert.match(html, /class="cerita cerita-utama[ "]/);
  assert.match(html, /class="feed-cerita"/);

  const pilihan = html.match(/<article class="cerita cerita-utama[^>]*>[\s\S]*?<a href="(\/artikel\/[^"]+)"/);
  assert.ok(pilihan, "cerita unggulan tidak ditemukan");
  const feed = html.split('class="feed-cerita"')[1] ?? "";
  assert.equal(feed.includes(`href="${pilihan[1]}"`), false, "cerita unggulan tidak boleh muncul lagi di feed");
  assert.match(html, /href="https:\/\/jejakkinerja\.id\/\?utm_source=blog&amp;utm_medium=nav"/);
});

test("baris cerita dan halaman artikel menampilkan metadata editorial", () => {
  const home = readFileSync(path.join(DIST, "index.html"), "utf8");
  const artikel = readFileSync(path.join(DIST, "artikel", "cara-mengisi-log-harian-skp-ekinerja", "index.html"), "utf8");
  assert.match(home, /class="metadata-cerita"/);
  assert.match(home, /<time datetime="\d{4}-\d{2}-\d{2}">/);
  assert.match(home, /Tim Jejak Kinerja/);
  assert.match(artikel, /class="header-artikel"/);
  assert.match(artikel, /<h1[^>]*>Cara Mengisi Log Harian/);
  assert.match(artikel, /± [0-9]+ menit baca/);
  assert.match(artikel, /Buka Demo Jejak Kinerja/);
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
