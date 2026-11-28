#!/usr/bin/env node
// Minta AI mengusulkan perbaikan SKILL.md dari kasus yang Anda nilai "kurang"/"salah". MEMAKAI KREDIT AI.
//   npm run skill:usul -- log-harian
// Tidak mengubah prompts/. Hasil: jejak-ai/usulan-skill/<skill>-<waktu>/SKILL.md (salinan dengan perubahan),
// usulan.md (alasan + diff). Bila setuju: salin ke prompts/skills/<skill>/SKILL.md, naikkan `versi`,
// lalu jalankan npm run skill:uji -- <skill>.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { z } = require("zod");
const data = require("./data.cjs");
const ai = require("./ai.cjs");

const args = process.argv.slice(2);
const skill = args.find((a) => !a.startsWith("--"));
const fitur = ai.fiturDariSkill(skill);
if (!fitur) {
  console.log(`Sebutkan skill: ${Object.values(ai.FITUR).map((f) => f[0]).join(", ")}`);
  process.exit(1);
}
ai.siapkanEnv();

const berkasSkill = path.join(data.REPO, "prompts", "skills", skill, "SKILL.md");
const isiSkill = fs.readFileSync(berkasSkill, "utf8");
const catatan = data.bacaCatatan();
const kasus = data
  .bacaRekaman()
  .filter((r) => r.sumber === "aplikasi" && r.fitur === fitur && ["kurang", "salah"].includes(catatan[r.id]?.nilai))
  .slice(0, 12);
if (!kasus.length) {
  console.log(`Belum ada rekaman ${fitur} yang dinilai kurang/salah. Nilai dulu di pemantau (npm run pantau).`);
  process.exit(0);
}

const SkemaUsulan = z.object({
  ringkasan: z.string().describe("Pola masalah yang ditemukan, 2–4 kalimat"),
  perubahan: z.array(
    z.object({
      cari: z.string().describe("Potongan teks PERSIS dari SKILL.md yang diganti (unik, minimal satu baris utuh)"),
      ganti: z.string().describe("Teks pengganti"),
      alasan: z.string().describe("Kasus mana yang diperbaiki dan mengapa"),
    }),
  ),
});
const SYSTEM_PENGUSUL = `Anda merawat prompt (SKILL.md) asisten AI aplikasi Jejak Kinerja untuk dosen ASN.
Anda menerima isi SKILL.md dan beberapa kasus yang dinilai penguji "kurang" atau "salah" (masukan, keluaran,
komentar, harapan). Usulkan perubahan SEKECIL mungkin pada SKILL.md yang memperbaiki pola masalah, bukan kasus
satu per satu. Jangan melonggarkan batas mutlak (tidak mengarang, aturan Permen). Jangan mengubah frontmatter.
Bila masalah bukan dari prompt (mis. galat teknis), sebutkan di ringkasan dan jangan buat perubahan.`;

(async () => {
  console.log(`Skill ${skill}: ${kasus.length} kasus kurang/salah.`);
  if (!(await ai.konfirmasi(args, "Satu panggilan AI."))) process.exit(0);
  const modul = await ai.muatModul();
  const teks = [
    `<skill_md>\n${isiSkill}\n</skill_md>`,
    ...kasus.map((r, i) => {
      const c = catatan[r.id];
      return `<kasus nomor="${i + 1}">\n<penilaian>${JSON.stringify({ nilai: c.nilai, tag: c.tag ?? [], komentar: c.komentar ?? "", harapan: c.harapan ?? "" })}</penilaian>\n<masukan>${ai.potong(ai.masukanAsli(r).slice(-2500), 2500)}</masukan>\n<keluaran>${ai.potong(JSON.stringify(r.hasil ?? r.galat), 3000)}</keluaran>\n</kasus>`;
    }),
  ].join("\n\n");
  const usulan = await ai.panggilBantu(modul, { system: SYSTEM_PENGUSUL, konten: [{ type: "text", text: teks }], skema: SkemaUsulan, effort: "high", maxTokens: 16000 });

  let baru = isiSkill;
  const catatanUbah = [];
  for (const p of usulan.perubahan) {
    const n = baru.split(p.cari).length - 1;
    if (n === 1) {
      baru = baru.replace(p.cari, p.ganti);
      catatanUbah.push(`- ✔ ${p.alasan}`);
    } else {
      catatanUbah.push(`- ✘ tidak diterapkan (teks dicari ${n === 0 ? "tidak ditemukan" : "tidak unik"}): ${p.alasan}`);
    }
  }
  const dir = path.join(data.DIR, "usulan-skill", `${skill}-${new Date().toISOString().replace(/[:.]/g, "-")}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "SKILL.md"), baru);
  let diff = "";
  try {
    execFileSync("git", ["diff", "--no-index", "--no-color", berkasSkill, path.join(dir, "SKILL.md")], { encoding: "utf8" });
  } catch (e) {
    diff = e.stdout ?? "";
  }
  fs.writeFileSync(
    path.join(dir, "usulan.md"),
    [`# Usulan perbaikan ${skill}`, "", usulan.ringkasan, "", "## Perubahan", "", ...catatanUbah, "", "## Diff", "", "```diff", diff, "```", ""].join("\n"),
  );
  console.log(`\n${usulan.ringkasan}\n\n${catatanUbah.join("\n")}\n\nTersimpan di ${dir}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
