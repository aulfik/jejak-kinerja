import { existsSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

export const SIMER_DIR = process.env.SIMER_DIR || path.join(os.homedir(), "Documents", "_projects", "SiMerKorsel", "out");

function yamlString(s) {
  return JSON.stringify(String(s ?? ""));
}

function tanggalDariSlug(slug) {
  const m = slug.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return new Date().toISOString().slice(0, 10);
  return `${m[1]}-${m[2]}-${m[3]}`;
}

export function buatArtikel(folder) {
  const slug = path.basename(folder);
  const copy = JSON.parse(readFileSync(path.join(folder, "copy.json"), "utf8"));
  const hasil = existsSync(path.join(folder, "upload-result.json"))
    ? JSON.parse(readFileSync(path.join(folder, "upload-result.json"), "utf8"))
    : {};
  const igUrl = hasil.url_post || (hasil.href_sebelum ? `https://www.instagram.com${hasil.href_sebelum}` : null);

  const cover = (copy.slides ?? []).find((s) => s.tipe === "cover") ?? {};
  const judul = cover.judul || copy.slug || slug;
  const ringkasanMentah = String(copy.caption ?? "").split("\n").find((b) => b.trim().length > 0) ?? judul;
  const ringkasan = ringkasanMentah.length <= 160 ? ringkasanMentah : `${ringkasanMentah.slice(0, 157).trimEnd()}...`;

  const tagMentah = [...(copy.hashtag ?? "").match(/#[^#\s]+/g) ?? []].map((t) => t.replace(/^#/, ""));
  if (copy.audiens) tagMentah.unshift(String(copy.audiens));
  const tag = [...new Set(tagMentah)].slice(0, 7);

  const bagian = [];
  for (const s of copy.slides ?? []) {
    if (s.tipe === "poin") {
      bagian.push(`## ${s.judul ?? "Poin penting"}`, "", ...(s.isi ?? []).map((b) => `- ${b}`), "");
      if (s.catatan) bagian.push(`> ${s.catatan}`, "");
    } else if (s.tipe === "tabel") {
      const kolom = s.kolom ?? [];
      const baris = s.baris ?? [];
      bagian.push(`## ${s.judul ?? "Rincian"}`, "");
      bagian.push(`| ${kolom.join(" | ")} |`);
      bagian.push(`| ${kolom.map(() => "---").join(" | ")} |`);
      for (const b of baris) bagian.push(`| ${b.map((x) => String(x).replace(/\|/g, "\\|")).join(" | ")} |`);
      bagian.push("");
      if (s.catatan) bagian.push(`> ${s.catatan}`, "");
    } else if (s.tipe === "dampak") {
      bagian.push(`## ${s.judul ?? "Dampak"}`, "", ...(s.kartu ?? []).map((k) => `- **${k.label}:** ${k.teks}`), "");
    }
  }

  const sumberUrl = copy.link || igUrl || "https://t.me/simer_id";
  const frontmatter = [
    "---",
    `judul: ${yamlString(judul)}`,
    `ringkasan: ${yamlString(ringkasan)}`,
    `tanggal: ${yamlString(tanggalDariSlug(slug))}`,
    `kategori: "simer"`,
    `tag: [${tag.map(yamlString).join(", ")}]`,
    `penulis: "Si Mer"`,
    "sumber:",
    `  kanal: "instagram"`,
    `  url: ${yamlString(igUrl || sumberUrl)}`,
    `  akun: "@simer_id"`,
    `  label: "Instagram @simer_id"`,
    "draf: true",
    "---",
    "",
  ];

  const isi = [
    ...frontmatter,
    String(copy.caption ?? "").trim(),
    "",
    ...bagian,
    "---",
    "",
    `**Sumber resmi:** [${copy.asal_website ?? "Pengumuman"}](${sumberUrl})`,
    "",
    `**Tayang di kanal Si Mer:** ${igUrl ? `[Instagram](${igUrl})` : "Instagram @simer_id"} · [Telegram @simer_id](https://t.me/simer_id) · [YouTube Si Mer](https://www.youtube.com/channel/UChrFJMlH5kz_ShYwGY0el7Q)`,
    "",
  ].join("\n");

  return { slug, judul, isi };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = process.argv.slice(2);
  const tulis = arg.includes("--tulis");
  const timpa = arg.includes("--timpa");
  const slug = arg.find((a) => !a.startsWith("--"));
  if (!slug) {
    console.error("Pemakaian: node scripts/dari-simer.mjs <slug-folder> [--tulis] [--timpa]");
    process.exit(1);
  }
  const { isi } = buatArtikel(path.join(SIMER_DIR, slug));
  if (!tulis) { process.stdout.write(isi); }
  else {
    const tujuan = path.resolve(import.meta.dirname, "..", "konten", "artikel", `${slug}.md`);
    if (existsSync(tujuan) && !timpa) {
      console.error(`Dilewati (sudah ada; pakai --timpa untuk menimpa): ${tujuan}`);
      process.exit(1);
    }
    writeFileSync(tujuan, isi, "utf8");
    console.log(`Ditulis: ${tujuan}`);
  }
}
