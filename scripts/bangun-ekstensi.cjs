#!/usr/bin/env node
// Bangun ekstensi Jejak Kinerja ke ekstensi/dist/<target>/ (atau --keluar <folder>).
//   node scripts/bangun-ekstensi.cjs                 → target lokal (http://localhost:3000)
//   node scripts/bangun-ekstensi.cjs --zip           → sekaligus paketkan .zip
//   JK_APP_URL=http://localhost:3002 node scripts/bangun-ekstensi.cjs --keluar test-results/ekstensi
//   JK_APP_URL=https://... node scripts/bangun-ekstensi.cjs --target produksi --zip
// Alamat Supabase dan publishable key (memang publik) diambil dari env atau .env.local tanpa dicetak.
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const akar = path.resolve(__dirname, "..");
const arg = (nama) => {
  const i = process.argv.indexOf(nama);
  return i === -1 ? null : process.argv[i + 1];
};
const punyaFlag = (nama) => process.argv.includes(nama);
const target = arg("--target") || "lokal";
const buatZip = punyaFlag("--zip");
const izinkanHttp = punyaFlag("--izinkan-http");
if (!["lokal", "produksi"].includes(target)) throw new Error("--target harus lokal atau produksi");

function bacaEnvLokal() {
  const p = path.join(akar, ".env.local");
  const peta = {};
  if (!fs.existsSync(p)) return peta;
  for (const baris of fs.readFileSync(p, "utf-8").split("\n")) {
    const t = baris.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const i = t.indexOf("=");
    peta[t.slice(0, i)] = t.slice(i + 1);
  }
  return peta;
}
const env = { ...bacaEnvLokal(), ...process.env };
const appUrl = (env.JK_APP_URL || (target === "lokal" ? "http://localhost:3000" : "")).replace(/\/$/, "");
const supabaseUrl = (env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
const supabaseKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";
if (!appUrl || !supabaseUrl || !supabaseKey) {
  throw new Error("JK_APP_URL, NEXT_PUBLIC_SUPABASE_URL, dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY wajib ada.");
}
if (target === "produksi" && !izinkanHttp && (!appUrl.startsWith("https://") || !supabaseUrl.startsWith("https://"))) {
  throw new Error("Target produksi wajib memakai https untuk Jejak Kinerja dan Supabase (gunakan --izinkan-http untuk staging).");
}

const sumber = path.join(akar, "ekstensi", "src");
const keluar = path.resolve(akar, arg("--keluar") || path.join("ekstensi", "dist", target));
fs.rmSync(keluar, { recursive: true, force: true });
fs.cpSync(sumber, keluar, { recursive: true });

// Gabungkan ui.css + panel.css lalu suntikkan ke content.js agar Shadow DOM terisolasi tanpa web_accessible_resources.
const uiCss = fs.readFileSync(path.join(sumber, "ui.css"), "utf-8");
const panelCss = fs.readFileSync(path.join(sumber, "panel.css"), "utf-8");
const contentPath = path.join(keluar, "content.js");
const contentSrc = fs.readFileSync(contentPath, "utf-8");
if (contentSrc.includes('"__JK_PANEL_CSS__"')) {
  const gabungCss = `${uiCss}\n${panelCss}`;
  fs.writeFileSync(contentPath, contentSrc.replace('"__JK_PANEL_CSS__"', () => JSON.stringify(gabungCss)));
}
fs.rmSync(path.join(keluar, "panel.css"), { force: true });

const PORTAL = "https://osdm.kemdiktisaintek.go.id/skp/*";
const manifest = JSON.parse(fs.readFileSync(path.join(sumber, "manifest.json"), "utf-8"));
const ganti = (s) => s.replace("__PORTAL__", PORTAL).replace("__APP__", `${appUrl}/*`).replace("__SUPABASE__", `${supabaseUrl}/*`);
manifest.host_permissions = manifest.host_permissions.map(ganti);
manifest.content_scripts = manifest.content_scripts.map((c) => ({ ...c, matches: c.matches.map(ganti) }));
if (target === "lokal") manifest.name += " [lokal]";
fs.writeFileSync(path.join(keluar, "manifest.json"), JSON.stringify(manifest, null, 2));
fs.writeFileSync(
  path.join(keluar, "config.js"),
  `// Dibuat oleh scripts/bangun-ekstensi.cjs (${target}). Jangan diubah manual.\nglobalThis.JK_KONFIG = ${JSON.stringify({ appUrl, supabaseUrl, supabaseKey, produksi: target === "produksi" })};\n`,
);
console.log(`Ekstensi (${target}) dibangun di ${path.relative(akar, keluar)} → Jejak Kinerja: ${appUrl}`);

if (buatZip) {
  const fileZip = path.join(path.dirname(keluar), `jejak-kinerja-ekstensi-${target}.zip`);
  fs.rmSync(fileZip, { force: true });
  execFileSync("zip", ["-rq", fileZip, "."], { cwd: keluar });
  console.log(`Paket .zip dibuat di ${path.relative(akar, fileZip)}`);
}
