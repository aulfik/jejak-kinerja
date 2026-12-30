#!/usr/bin/env node
// Bangun ekstensi Jejak Kinerja ke ekstensi/dist/<target>/ (atau --keluar <folder>).
//   node scripts/bangun-ekstensi.cjs                          → target lokal, semua portal
//   node scripts/bangun-ekstensi.cjs --portal osdm            → ekstensi/dist/lokal-osdm
//   node scripts/bangun-ekstensi.cjs --portal bkn             → ekstensi/dist/lokal-bkn
//   node scripts/bangun-ekstensi.cjs --zip                    → sekaligus paketkan .zip
//   JK_APP_URL=http://localhost:3002 node scripts/bangun-ekstensi.cjs --keluar test-results/ekstensi
//   JK_APP_URL=https://... node scripts/bangun-ekstensi.cjs --target produksi --portal semua --zip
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
const portal = arg("--portal") || "semua";
const buatZip = punyaFlag("--zip");
const izinkanHttp = punyaFlag("--izinkan-http");
if (!["lokal", "produksi"].includes(target)) throw new Error("--target harus lokal atau produksi");
if (!["semua", "osdm", "bkn"].includes(portal)) throw new Error("--portal harus semua, osdm, atau bkn");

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
const namaFolderDefault = portal === "semua" ? target : `${target}-${portal}`;
const keluar = path.resolve(akar, arg("--keluar") || path.join("ekstensi", "dist", namaFolderDefault));
fs.rmSync(keluar, { recursive: true, force: true });
fs.cpSync(sumber, keluar, { recursive: true });

// Gabungkan ui.css + panel.css lalu suntikkan ke panel-inti.js agar Shadow DOM terisolasi tanpa web_accessible_resources.
const uiCss = fs.readFileSync(path.join(sumber, "ui.css"), "utf-8");
const panelCss = fs.readFileSync(path.join(sumber, "panel.css"), "utf-8");
const intiPath = path.join(keluar, "panel-inti.js");
const intiSrc = fs.readFileSync(intiPath, "utf-8");
if (!intiSrc.includes('"__JK_PANEL_CSS__"')) {
  throw new Error('Placeholder "__JK_PANEL_CSS__" tidak ditemukan di panel-inti.js');
}
const gabungCss = `${uiCss}\n${panelCss}`;
fs.writeFileSync(intiPath, intiSrc.replace('"__JK_PANEL_CSS__"', () => JSON.stringify(gabungCss)));
fs.rmSync(path.join(keluar, "panel.css"), { force: true });

// Buang adaptor portal yang tidak termasuk varian build.
if (portal === "osdm") {
  fs.rmSync(path.join(keluar, "adaptor-bkn.js"), { force: true });
} else if (portal === "bkn") {
  fs.rmSync(path.join(keluar, "adaptor-osdm.js"), { force: true });
  fs.rmSync(path.join(keluar, "page-bridge-osdm.js"), { force: true });
}

const PORTAL_OSDM = "https://osdm.kemdiktisaintek.go.id/skp/*";
const PORTAL_BKN = "https://kinerja.bkn.go.id/*";
const manifest = JSON.parse(fs.readFileSync(path.join(sumber, "manifest.json"), "utf-8"));

const izinkanHost = (h) => {
  if (portal === "osdm" && h === "__PORTAL_BKN__") return false;
  if (portal === "bkn" && h === "__PORTAL_OSDM__") return false;
  return true;
};
const izinkanCs = (c) => {
  if (portal === "osdm" && c.matches.every((m) => m === "__PORTAL_BKN__")) return false;
  if (portal === "bkn" && c.matches.every((m) => m === "__PORTAL_OSDM__")) return false;
  return true;
};

const ganti = (s) =>
  s
    .replace("__PORTAL_OSDM__", PORTAL_OSDM)
    .replace("__PORTAL_BKN__", PORTAL_BKN)
    .replace("__APP__", `${appUrl}/*`)
    .replace("__SUPABASE__", `${supabaseUrl}/*`);

manifest.host_permissions = manifest.host_permissions.filter(izinkanHost).map(ganti);
manifest.content_scripts = manifest.content_scripts
  .filter(izinkanCs)
  .map((c) => ({ ...c, matches: c.matches.filter(izinkanHost).map(ganti) }));
if (target === "lokal") manifest.name += " [lokal]";
fs.writeFileSync(path.join(keluar, "manifest.json"), JSON.stringify(manifest, null, 2));
fs.writeFileSync(
  path.join(keluar, "config.js"),
  `// Dibuat oleh scripts/bangun-ekstensi.cjs (${target}, portal: ${portal}). Jangan diubah manual.\nglobalThis.JK_KONFIG = ${JSON.stringify({ appUrl, supabaseUrl, supabaseKey, produksi: target === "produksi", portal })};\n`,
);

// Pastikan tidak ada sisa placeholder di berkas teks keluaran mana pun.
const placeholderWajib = ["__JK_PANEL_CSS__", "__PORTAL_OSDM__", "__PORTAL_BKN__", "__PORTAL__", "__APP__", "__SUPABASE__"];
function periksaSisaPlaceholder(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const penuh = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      periksaSisaPlaceholder(penuh);
      continue;
    }
    if (!/\.(js|json|html|css|txt|md)$/i.test(ent.name)) continue;
    const isi = fs.readFileSync(penuh, "utf-8");
    for (const ph of placeholderWajib) {
      if (isi.includes(ph)) {
        throw new Error(`Sisa placeholder ${ph} ditemukan di ${path.relative(akar, penuh)}`);
      }
    }
  }
}
periksaSisaPlaceholder(keluar);

console.log(`Ekstensi (${target}, portal: ${portal}) dibangun di ${path.relative(akar, keluar)} → Jejak Kinerja: ${appUrl}`);

if (buatZip) {
  const akhiranPortal = portal === "semua" ? "" : `-${portal}`;
  const fileZip = path.join(path.dirname(keluar), `jejak-kinerja-ekstensi-${target}${akhiranPortal}.zip`);
  fs.rmSync(fileZip, { force: true });
  execFileSync("zip", ["-rq", fileZip, "."], { cwd: keluar });
  console.log(`Paket .zip dibuat di ${path.relative(akar, fileZip)}`);
}
