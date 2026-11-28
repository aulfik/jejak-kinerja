import "server-only";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { bacaFrontmatter } from "@/lib/ai/skill";
import { teksPolos } from "@/lib/markdown";

// Artikel pusat bantuan: konten/bantuan/<urutan>-<slug>.md dengan frontmatter judul dan ringkasan.
// Dibaca saat build (halaman statis), jadi tidak perlu disertakan di berkas fungsi server.

export type Artikel = { slug: string; judul: string; ringkasan: string; isi: string; teks: string };

const FOLDER = () => path.join(process.cwd(), "konten", "bantuan");

export function daftarArtikel(): Artikel[] {
  return readdirSync(FOLDER())
    .filter((f) => f.endsWith(".md"))
    .sort()
    .map((f) => {
      const { data, isi } = bacaFrontmatter(readFileSync(path.join(FOLDER(), f), "utf8"));
      return {
        slug: f.replace(/\.md$/, ""),
        judul: String(data.judul ?? f),
        ringkasan: String(data.ringkasan ?? ""),
        isi,
        teks: teksPolos(isi),
      };
    });
}

export function ambilArtikel(slug: string): Artikel | null {
  return daftarArtikel().find((a) => a.slug === slug) ?? null;
}
