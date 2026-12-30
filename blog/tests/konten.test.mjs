import { test } from "node:test";
import assert from "node:assert/strict";
import { periksa } from "../scripts/periksa-konten.mjs";

test("semua konten artikel lolos validasi", () => {
  const { galat, artikel } = periksa();
  assert.deepEqual(galat, []);
  assert.ok(artikel.length >= 1);
});
