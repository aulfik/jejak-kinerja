import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { buatArtikel } from "../scripts/dari-simer.mjs";

test("mengubah copy.json korsel menjadi markdown draf", () => {
  const folder = path.join(import.meta.dirname, "fixtures", "simer-contoh");
  const { judul, isi } = buatArtikel(folder);
  assert.ok(judul.length > 0);
  assert.match(isi, /^---\njudul: /);
  assert.match(isi, /kategori: "simer"/);
  assert.match(isi, /penulis: "Si Mer"/);
  assert.match(isi, /draf: true/);
  assert.match(isi, /sumber:/);
  assert.match(isi, /https:\/\/www\.instagram\.com\/simer_id\/p\/DhP2FGaE9Qm\//);
  assert.match(isi, /## Syarat Utama/);
  assert.match(isi, /\| Pengajuan \| 1-26 Des 2026 \|/);
});
