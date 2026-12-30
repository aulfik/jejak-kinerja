import "server-only";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

// Skill = prosedur satu alur kerja AI, ditulis di prompts/skills/<nama>/SKILL.md (frontmatter + isi),
// mengikuti pola Agent Skills (Hermes/OpenClaw). SOUL.md berisi identitas dan batas bersama semua skill.
// System prompt = SOUL + skill dasar (bila ada) + isi skill + referensi. Sama untuk semua pengguna → cache kena;
// data per pengguna (persona, ingatan) masuk di pesan.

export type NamaSkill =
  | "impor-rencana-skp"
  | "revisi-rencana"
  | "log-harian"
  | "revisi-log"
  | "realisasi-periode"
  | "revisi-realisasi"
  | "petakan-log"
  | "impor-log"
  | "rencana-aksi";

export type Skill = {
  nama: NamaSkill;
  deskripsi: string;
  versi: number;
  dasar: NamaSkill | null;
  referensi: string[];
  isi: string;
};

const AKAR = () => path.join(process.cwd(), "prompts");

/** Frontmatter sederhana: `kunci: nilai` dan `kunci: [a, b]`. */
export function bacaFrontmatter(teks: string): { data: Record<string, string | string[]>; isi: string } {
  const m = teks.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) return { data: {}, isi: teks };
  const data: Record<string, string | string[]> = {};
  for (const baris of m[1].split("\n")) {
    const i = baris.indexOf(":");
    if (i < 0) continue;
    const k = baris.slice(0, i).trim();
    const v = baris.slice(i + 1).trim();
    data[k] = v.startsWith("[") ? v.slice(1, -1).split(",").map((x) => x.trim()).filter(Boolean) : v;
  }
  return { data, isi: teks.slice(m[0].length) };
}

const cacheSkill = new Map<NamaSkill, Skill>();
const cacheReferensi = new Map<string, string>();
const cacheSystem = new Map<string, string>();
let cacheSoul: string | null = null;

export function muatSkill(nama: NamaSkill): Skill {
  const ada = cacheSkill.get(nama);
  if (ada) return ada;
  const { data, isi } = bacaFrontmatter(readFileSync(path.join(AKAR(), "skills", nama, "SKILL.md"), "utf8"));
  if (data.name !== nama) throw new Error(`SKILL.md ${nama}: name di frontmatter tidak cocok.`);
  const skill: Skill = {
    nama,
    deskripsi: String(data.description ?? ""),
    versi: Number(data.versi ?? 1),
    dasar: (data.dasar as NamaSkill) || null,
    referensi: Array.isArray(data.referensi) ? data.referensi : [],
    isi: isi.replace(/\n$/, ""),
  };
  cacheSkill.set(nama, skill);
  return skill;
}

function bacaReferensi(skill: NamaSkill, nama: string): string {
  const kunci = `${skill}:${nama}`;
  const ada = cacheReferensi.get(kunci);
  if (ada !== undefined) return ada;
  const khusus = path.join(AKAR(), "skills", skill, "referensi", `${nama}.md`);
  const teks = readFileSync(existsSync(khusus) ? khusus : path.join(AKAR(), "referensi", `${nama}.md`), "utf8");
  cacheReferensi.set(kunci, teks);
  return teks;
}

function bagianSkill(nama: NamaSkill): string {
  const s = muatSkill(nama);
  const bagian = [s.isi];
  if (s.referensi.length) {
    bagian.push(s.referensi.map((r) => `<referensi nama="${r}">\n${bacaReferensi(nama, r)}\n</referensi>`).join("\n\n"));
  }
  return bagian.filter(Boolean).join("\n\n");
}

/** Skill tanpa SOUL: dasar + isi + referensi. */
function inti(nama: NamaSkill): string {
  const s = muatSkill(nama);
  return [s.dasar ? inti(s.dasar) : null, bagianSkill(nama)].filter(Boolean).join("\n\n");
}

export function soul(): string {
  cacheSoul ??= readFileSync(path.join(AKAR(), "SOUL.md"), "utf8").trim();
  return cacheSoul;
}

// system prompt → skill, supaya rekaman Pemantau bisa mencatat nama dan versi skill tanpa mengubah pemanggil.
const indeks = new Map<string, { nama: NamaSkill; versi: number }>();
const indeksBlok = new Map<string, string[]>();

export function systemSkill(nama: NamaSkill, opsi: { tanpaSoul?: boolean } = {}): string {
  const kunci = `${nama}:${opsi.tanpaSoul ? 1 : 0}`;
  const ada = cacheSystem.get(kunci);
  if (ada !== undefined) return ada;

  const s = muatSkill(nama);
  let teks: string;
  if (!opsi.tanpaSoul && s.dasar) {
    const dasarTeks = systemSkill(s.dasar);
    const tambahan = bagianSkill(nama);
    teks = tambahan ? `${dasarTeks}\n\n${tambahan}` : dasarTeks;
    indeksBlok.set(teks, tambahan ? [dasarTeks, tambahan] : [dasarTeks]);
  } else {
    teks = opsi.tanpaSoul ? inti(nama) : `${soul()}\n\n${inti(nama)}`;
    indeksBlok.set(teks, [teks]);
  }

  cacheSystem.set(kunci, teks);
  indeks.set(teks, { nama, versi: s.versi });
  return teks;
}

export function systemBlok(system: string): string[] {
  return indeksBlok.get(system) ?? [system];
}

export function skillDariSystem(system: string): { nama: NamaSkill; versi: number } | null {
  return indeks.get(system) ?? null;
}
