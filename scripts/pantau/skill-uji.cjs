#!/usr/bin/env node
// Uji satu skill terhadap kasus yang sudah Anda nilai di pemantau. MEMAKAI KREDIT AI.
//   npm run skill:uji -- log-harian            semua rekaman log yang punya penilaian
//   npm run skill:uji -- log-harian --batas 5  paling banyak 5 kasus
// Setiap kasus dijalankan ulang dengan SKILL.md terkini, lalu dinilai juri AI:
//   - kasus "kurang/salah": apakah hasil baru sudah memenuhi komentar/harapan Anda?
//   - kasus "bagus": apakah hasil baru tidak lebih buruk (regresi)?
// Laporan: jejak-ai/laporan/uji-skill-<skill>-<waktu>.md. Hasil ulang tampil di pemantau seperti pantau:ulang.
const fs = require("node:fs");
const path = require("node:path");
const { z } = require("zod");
const data = require("./data.cjs");
const ai = require("./ai.cjs");

const args = process.argv.slice(2);
const skill = args.find((a) => !a.startsWith("--") && !/^\d+$/.test(a));
const batas = Number(args[args.indexOf("--batas") + 1]) || Infinity;
const fitur = ai.fiturDariSkill(skill);
if (!fitur) {
  console.log(`Sebutkan skill: ${Object.values(ai.FITUR).map((f) => f[0]).join(", ")}`);
  process.exit(1);
}
ai.siapkanEnv();

const catatan = data.bacaCatatan();
const kasus = data
  .bacaRekaman()
  .filter((r) => r.sumber === "aplikasi" && r.fitur === fitur && catatan[r.id]?.nilai && r.masukan && !/^\[PDF \d+ KB\]$/m.test(r.masukan))
  .slice(0, batas);
if (!kasus.length) {
  console.log(`Belum ada rekaman ${fitur} yang dinilai. Nilai dulu di pemantau (npm run pantau).`);
  process.exit(0);
}

const SkemaVonis = z.object({
  lulus: z.boolean(),
  alasan: z.string().describe("1–2 kalimat"),
});
const SYSTEM_JURI = `Anda juri mutu keluaran asisten AI aplikasi Jejak Kinerja (log harian, Rencana SKP, realisasi e-SKP dosen).
Anda menerima: penilaian penguji atas hasil LAMA (nilai, tag, komentar, harapan), hasil LAMA, dan hasil BARU.
- Bila nilai lama "kurang" atau "salah": lulus bila hasil BARU sudah memperbaiki masalah yang disebut penguji
  dan tidak menimbulkan masalah baru yang jelas.
- Bila nilai lama "bagus": lulus bila hasil BARU setara atau lebih baik; gagal bila ada regresi nyata
  (fakta hilang/dikarang, format rusak, pertanyaan tidak perlu).
Nilai isi, bukan perbedaan kata. Jawab ringkas dalam bahasa Indonesia.`;

(async () => {
  console.log(`Skill ${skill}: ${kasus.length} kasus (${kasus.map((r) => catatan[r.id].nilai).join(", ")}).`);
  if (!(await ai.konfirmasi(args, `Perkiraan ${kasus.length * 2} panggilan AI.`))) process.exit(0);
  const modul = await ai.muatModul();
  const hasil = [];
  for (const r of kasus) {
    const c = catatan[r.id];
    process.stdout.write(`${r.id.slice(0, 8)} (${c.nilai}) … `);
    let baru = null;
    let galat = null;
    try {
      baru = await ai.ulangi(modul, r);
    } catch (e) {
      galat = e.message;
    }
    let vonis = { lulus: false, alasan: `Galat: ${galat}` };
    if (baru) {
      const teks = [
        `<penilaian>${JSON.stringify({ nilai: c.nilai, tag: c.tag ?? [], komentar: c.komentar ?? "", harapan: c.harapan ?? "" })}</penilaian>`,
        `<masukan_pengguna>${ai.potong(ai.masukanAsli(r).slice(-3000), 3000)}</masukan_pengguna>`,
        `<hasil_lama>${ai.potong(JSON.stringify(r.hasil), 6000)}</hasil_lama>`,
        `<hasil_baru>${ai.potong(JSON.stringify(baru), 6000)}</hasil_baru>`,
      ].join("\n");
      try {
        vonis = await ai.panggilBantu(modul, { system: SYSTEM_JURI, konten: [{ type: "text", text: teks }], skema: SkemaVonis, effort: "low" });
      } catch (e) {
        vonis = { lulus: false, alasan: `Juri gagal: ${e.message}` };
      }
    }
    console.log(vonis.lulus ? "LULUS" : "GAGAL", "-", vonis.alasan);
    hasil.push({ r, c, vonis });
  }

  const lulus = hasil.filter((h) => h.vonis.lulus).length;
  const L = [
    `# Uji skill ${skill}`,
    "",
    `Waktu: ${new Date().toISOString()} · penyedia ${process.env.AI_PROVIDER || "anthropic"} · ${lulus}/${hasil.length} lulus`,
    "",
    "| Rekaman | Nilai lama | Vonis | Alasan |",
    "|---|---|---|---|",
    ...hasil.map((h) => `| \`${h.r.id.slice(0, 8)}\` | ${h.c.nilai} | ${h.vonis.lulus ? "lulus" : "**gagal**"} | ${h.vonis.alasan.replace(/\|/g, "/").replace(/\n/g, " ")} |`),
  ];
  const dir = path.join(data.DIR, "laporan");
  fs.mkdirSync(dir, { recursive: true });
  const berkas = path.join(dir, `uji-skill-${skill}-${new Date().toISOString().replace(/[:.]/g, "-")}.md`);
  fs.writeFileSync(berkas, L.join("\n") + "\n");
  console.log(`\n${lulus}/${hasil.length} lulus. Laporan: ${berkas}`);
  process.exit(lulus === hasil.length ? 0 : 2);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
