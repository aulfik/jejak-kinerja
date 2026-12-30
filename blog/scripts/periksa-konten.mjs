import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import YAML from "yaml";

const AKAR = path.resolve(import.meta.dirname, "..");
const FOLDER = path.join(AKAR, "konten", "artikel");
const KATEGORI = ["jejak-kinerja", "simer", "dosen", "pengumuman"];
const KANAL = ["langsung", "jejak-kinerja", "instagram", "telegram", "youtube"];
const PENULIS_SAH = ["Si Mer", "Tim Jejak Kinerja"];
const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;
const POLA_RAHASIA = /(phc_[A-Za-z0-9]{16,}|sk-[A-Za-z0-9_-]{16,}|eyJ[A-Za-z0-9_-]{20,})/;

function uraiFrontmatter(teks) {
  const m = teks.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { data: null, isi: teks };
  return { data: YAML.parse(m[1]), isi: m[2] };
}

export function periksa(folder = FOLDER) {
  const galat = [];
  const artikel = [];
  for (const f of readdirSync(folder).filter((x) => x.endsWith(".md")).sort()) {
    const slug = f.replace(/\.md$/, "");
    const mentah = readFileSync(path.join(folder, f), "utf8");
    const { data, isi } = uraiFrontmatter(mentah);
    if (!data) { galat.push(`${f}: frontmatter YAML tidak ditemukan`); continue; }
    const cek = (syarat, pesan) => { if (!syarat) galat.push(`${f}: ${pesan}`); };
    cek(typeof data.judul === "string" && data.judul.length >= 5 && data.judul.length <= 90, "judul harus 5-90 karakter");
    cek(typeof data.ringkasan === "string" && data.ringkasan.length >= 20 && data.ringkasan.length <= 160, "ringkasan harus 20-160 karakter");
    cek(typeof data.tanggal === "string" && POLA_TANGGAL.test(data.tanggal), "tanggal harus YYYY-MM-DD");
    cek(data.diperbarui === undefined || POLA_TANGGAL.test(data.diperbarui), "diperbarui harus YYYY-MM-DD");
    cek(KATEGORI.includes(data.kategori), `kategori tidak dikenal: ${data.kategori}`);
    cek(Array.isArray(data.tag ?? []) && new Set(data.tag ?? []).size === (data.tag ?? []).length, "tag harus array tanpa duplikat");
    if (data.kategori === "jejak-kinerja") cek(data.penulis === "Tim Jejak Kinerja", 'penulis kategori jejak-kinerja wajib "Tim Jejak Kinerja"');
    else if (data.kategori === "simer") cek(data.penulis === "Si Mer", 'penulis kategori simer wajib "Si Mer"');
    else cek(PENULIS_SAH.includes(data.penulis), `penulis tidak dikenal: ${data.penulis}`);
    if (data.sumber) {
      cek(KANAL.includes(data.sumber.kanal), "sumber.kanal tidak dikenal");
      cek(/^https:\/\//.test(data.sumber.url ?? ""), "sumber.url harus https");
    } else if (["simer", "pengumuman"].includes(data.kategori) && !data.draf) {
      cek(false, `kategori ${data.kategori} yang terbit wajib punya sumber.url https`);
    }
    cek(!POLA_RAHASIA.test(mentah), "terdeteksi pola token/rahasia di dalam berkas artikel");
    artikel.push({ slug, data, isi });
  }
  const slugTerbit = new Set(artikel.filter((a) => !a.data.draf).map((a) => a.slug));
  const judul = new Map();
  const ringkasan = new Map();
  for (const a of artikel) {
    if (judul.has(a.data.judul)) galat.push(`${a.slug}: judul kembar dengan ${judul.get(a.data.judul)}`);
    judul.set(a.data.judul, a.slug);
    if (ringkasan.has(a.data.ringkasan)) galat.push(`${a.slug}: ringkasan kembar dengan ${ringkasan.get(a.data.ringkasan)}`);
    ringkasan.set(a.data.ringkasan, a.slug);
    for (const m of a.isi.matchAll(/\]\((\/artikel\/[^)#]+)/g)) {
      const target = m[1].replace(/^\/artikel\//, "").replace(/\/$/, "");
      if (!slugTerbit.has(target)) galat.push(`${a.slug}: tautan internal mati atau draf: ${m[1]}`);
    }
  }
  return { galat, artikel };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { galat, artikel } = periksa();
  if (galat.length > 0) {
    console.error("Konten blog tidak valid:");
    for (const g of galat) console.error(" -", g);
    process.exit(1);
  }
  const terbit = artikel.filter((a) => !a.data.draf).length;
  console.log(`OK: ${artikel.length} artikel (${terbit} terbit, ${artikel.length - terbit} draf)`);
}
