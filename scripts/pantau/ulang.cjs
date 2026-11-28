#!/usr/bin/env node
// Uji ulang rekaman AI dengan system prompt TERKINI (prompts/SOUL.md + prompts/skills). MEMAKAI KREDIT AI.
//   npm run pantau:ulang -- <id> [<id> …]      rekaman tertentu
//   npm run pantau:ulang -- --bertanda          semua yang dinilai kurang/salah atau galat
//   npm run pantau:ulang -- --fitur log --terakhir 5
// Tambah --ya untuk melewati konfirmasi. Hasil direkam sebagai "uji ulang" dan tampil di pemantau
// tepat di bawah rekaman asalnya, lengkap dengan perbandingan sebelum dan sesudah.
// Pemeriksaan kelengkapan otomatis milik route tidak ikut dijalankan.
const data = require("./data.cjs");

const args = process.argv.slice(2);
const arg = (nama) => {
  const i = args.indexOf(nama);
  return i >= 0 ? args[i + 1] : undefined;
};

const ai = require("./ai.cjs");
ai.siapkanEnv();

const semua = data.bacaRekaman().filter((r) => r.sumber === "aplikasi");
const catatan = data.bacaCatatan();
let pilih;
const ids = args.filter((a) => /^[0-9a-f-]{36}$/i.test(a));
if (ids.length) {
  pilih = ids.map((id) => semua.find((r) => r.id === id)).filter(Boolean);
} else if (args.includes("--bertanda")) {
  pilih = semua.filter((r) => ["kurang", "salah"].includes(catatan[r.id]?.nilai) || r.galat);
} else {
  pilih = semua;
}
if (arg("--fitur")) pilih = pilih.filter((r) => r.fitur === arg("--fitur"));
if (arg("--terakhir")) pilih = pilih.slice(0, Number(arg("--terakhir")));
if (!ids.length && !args.includes("--bertanda") && !arg("--terakhir")) {
  console.log("Pilih rekaman: berikan id, --bertanda, atau --terakhir <n>. Lihat komentar di awal berkas ini.");
  process.exit(1);
}
pilih = pilih.filter((r) => r.masukan && !/^\[PDF \d+ KB\]$/m.test(r.masukan));
if (!pilih.length) {
  console.log("Tidak ada rekaman yang bisa diuji ulang.");
  process.exit(0);
}

(async () => {
  console.log(`Penyedia: ${process.env.AI_PROVIDER || "anthropic"}. Akan menguji ulang ${pilih.length} rekaman:`);
  for (const r of pilih) console.log(`  ${r.id}  ${r.fitur}  ${r.waktu}`);
  if (!(await ai.konfirmasi(args, ""))) process.exit(0);
  const modul = await ai.muatModul();

  let gagal = 0;
  for (const r of pilih) {
    if (!ai.FITUR[r.fitur]) continue;
    const t0 = Date.now();
    process.stdout.write(`${r.fitur} ${r.id.slice(0, 8)} … `);
    try {
      await ai.ulangi(modul, r);
      console.log(`selesai ${((Date.now() - t0) / 1000).toFixed(1)} dtk`);
    } catch (e) {
      gagal++;
      console.log(`GAGAL: ${e.message}`);
    }
  }
  console.log(`\nSelesai: ${pilih.length - gagal} berhasil, ${gagal} gagal. Bandingkan di pemantau (npm run pantau).`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
