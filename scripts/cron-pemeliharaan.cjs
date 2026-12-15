#!/usr/bin/env node
// Memanggil endpoint pemeliharaan harian (pembersihan OAuth/kode kedaluwarsa, rekonsiliasi saldo River, & pengingat hari kosong).
// Pakai:
//   CRON_TARGET_URL=http://127.0.0.1:3000 node scripts/cron-pemeliharaan.cjs [semua|bersihkan|rekonsiliasi_river|pengingat_harian]

const fs = require("node:fs");
const path = require("node:path");

function muatEnvLokal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const teks = fs.readFileSync(envPath, "utf8");
  for (const baris of teks.split(/\r?\n/)) {
    const trimmed = baris.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const kunci = trimmed.slice(0, eq).trim();
    if (process.env[kunci] !== undefined) continue;
    let nilai = trimmed.slice(eq + 1).trim();
    if (
      (nilai.startsWith('"') && nilai.endsWith('"')) ||
      (nilai.startsWith("'") && nilai.endsWith("'"))
    ) {
      nilai = nilai.slice(1, -1);
    }
    process.env[kunci] = nilai;
  }
}

async function utama() {
  muatEnvLokal();

  const secret = (process.env.CRON_SECRET || "").trim();
  if (!secret) {
    console.error("CRON_SECRET belum diatur di environment atau .env.local.");
    process.exit(1);
  }

  const target = (
    process.env.CRON_TARGET_URL ||
    process.env.APP_URL ||
    "http://127.0.0.1:3000"
  ).replace(/\/+$/, "");
  const tugas = process.argv[2] || "semua";

  const res = await fetch(`${target}/api/cron/pemeliharaan`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${secret}`,
    },
    body: JSON.stringify({ tugas }),
    signal: AbortSignal.timeout(55_000),
  });

  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }

  console.log(JSON.stringify({ httpStatus: res.status, ...json }, null, 2));
  if (!res.ok || json?.ok === false) {
    process.exit(1);
  }
}

utama().catch((err) => {
  console.error("Gagal menjalankan cron pemeliharaan:", err);
  process.exit(1);
});
