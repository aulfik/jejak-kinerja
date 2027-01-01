import "server-only";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { bacaFrontmatter } from "@/lib/ai/skill";
import { FITUR } from "@/lib/fitur";
import { teksPolos } from "@/lib/markdown";
import { KATEGORI_BANTUAN, type KategoriBantuan } from "@/lib/bantuan-kategori";

export { KATEGORI_BANTUAN, type KategoriBantuan };

// Artikel pusat bantuan: konten/bantuan/<urutan>-<slug>.md dengan frontmatter judul dan ringkasan.
// Dibaca saat build (halaman statis), jadi tidak perlu disertakan di berkas fungsi server.

const KATEGORI_ARTIKEL: Record<string, KategoriBantuan> = {
  "01-memulai": "mulai",
  "02-impor-rencana-skp": "mulai",
  "08-pergantian-tahun": "mulai",
  "14-pohon-kinerja-dan-arsip": "mulai",
  "20-panduan-rencana-skp-2027": "mulai",
  "03-mencatat-kegiatan": "log",
  "04-log-dan-salin-berurutan": "log",
  "05-realisasi": "log",
  "15-impor-log-dan-petakan-rhk": "log",
  "19-panduan-realisasi-tw4-tutup-tahun-2026": "log",
  "07-ekstensi-portal": "ekstensi",
  "13-bukti-dukung-skp-google-drive": "ekstensi",
  "16-integrasi-telegram-drive-mcp": "ekstensi",
  "18-panduan-mcp-asisten-ai": "ekstensi",
  "22-panduan-ekinerja-bkn": "ekstensi",
  "06-kredit-dan-paket": "akun",
  "09-privasi-data": "akun",
  "10-faq": "akun",
  "11-contoh-log-harian-skp": "akun",
  "12-panduan-narasi-realisasi-triwulan": "akun",
  "17-pengaturan-asisten-dan-byok": "akun",
  "21-panduan-ekinerja-dosen-triwulan": "akun",
};

export type Artikel = {
  slug: string;
  judul: string;
  ringkasan: string;
  diperbarui?: string;
  kategori: KategoriBantuan;
  isi: string;
  teks: string;
};
export type TautanTerkait = { judul: string; ringkasan: string; href: string };

const FOLDER = () => path.join(process.cwd(), "konten", "bantuan");

export function daftarArtikel(): Artikel[] {
  return readdirSync(FOLDER())
    .filter((f) => f.endsWith(".md"))
    .sort()
    .map((f) => {
      const slug = f.replace(/\.md$/, "");
      const { data, isi } = bacaFrontmatter(readFileSync(path.join(FOLDER(), f), "utf8"));
      const diperbarui = typeof data.diperbarui === "string" && /^\d{4}-\d{2}-\d{2}$/.test(data.diperbarui.trim())
        ? data.diperbarui.trim()
        : undefined;
      return {
        slug,
        judul: String(data.judul ?? f),
        ringkasan: String(data.ringkasan ?? ""),
        ...(diperbarui ? { diperbarui } : {}),
        kategori: KATEGORI_ARTIKEL[slug] ?? "akun",
        isi,
        teks: teksPolos(isi),
      };
    });
}

export function ambilArtikel(slug: string): Artikel | null {
  return daftarArtikel().find((a) => a.slug === slug) ?? null;
}

const PETA_TERKAIT: Record<string, readonly string[]> = {
  "01-memulai": ["02-impor-rencana-skp", "03-mencatat-kegiatan", "/fitur/catat"],
  "02-impor-rencana-skp": ["14-pohon-kinerja-dan-arsip", "08-pergantian-tahun", "/bantuan/istilah"],
  "03-mencatat-kegiatan": ["11-contoh-log-harian-skp", "04-log-dan-salin-berurutan", "17-pengaturan-asisten-dan-byok"],
  "04-log-dan-salin-berurutan": ["15-impor-log-dan-petakan-rhk", "07-ekstensi-portal", "/fitur/ekstensi"],
  "05-realisasi": ["12-panduan-narasi-realisasi-triwulan", "14-pohon-kinerja-dan-arsip", "/fitur/realisasi"],
  "06-kredit-dan-paket": ["17-pengaturan-asisten-dan-byok", "07-ekstensi-portal", "/fitur"],
  "07-ekstensi-portal": ["22-panduan-ekinerja-bkn", "04-log-dan-salin-berurutan", "/fitur/ekstensi"],
  "08-pergantian-tahun": ["20-panduan-rencana-skp-2027", "02-impor-rencana-skp", "14-pohon-kinerja-dan-arsip"],
  "09-privasi-data": ["13-bukti-dukung-skp-google-drive", "17-pengaturan-asisten-dan-byok", "/privasi"],
  "10-faq": ["01-memulai", "06-kredit-dan-paket", "/bantuan/istilah"],
  "11-contoh-log-harian-skp": ["03-mencatat-kegiatan", "12-panduan-narasi-realisasi-triwulan", "/fitur/catat"],
  "12-panduan-narasi-realisasi-triwulan": ["19-panduan-realisasi-tw4-tutup-tahun-2026", "05-realisasi", "13-bukti-dukung-skp-google-drive"],
  "13-bukti-dukung-skp-google-drive": ["16-integrasi-telegram-drive-mcp", "09-privasi-data", "/bantuan/istilah"],
  "14-pohon-kinerja-dan-arsip": ["02-impor-rencana-skp", "05-realisasi", "08-pergantian-tahun"],
  "15-impor-log-dan-petakan-rhk": ["04-log-dan-salin-berurutan", "02-impor-rencana-skp", "08-pergantian-tahun"],
  "16-integrasi-telegram-drive-mcp": ["18-panduan-mcp-asisten-ai", "/fitur/mcp", "07-ekstensi-portal"],
  "17-pengaturan-asisten-dan-byok": ["03-mencatat-kegiatan", "06-kredit-dan-paket", "09-privasi-data"],
  "18-panduan-mcp-asisten-ai": ["16-integrasi-telegram-drive-mcp", "/fitur/mcp", "17-pengaturan-asisten-dan-byok"],
  "19-panduan-realisasi-tw4-tutup-tahun-2026": ["12-panduan-narasi-realisasi-triwulan", "05-realisasi", "14-pohon-kinerja-dan-arsip"],
  "20-panduan-rencana-skp-2027": ["02-impor-rencana-skp", "08-pergantian-tahun", "13-bukti-dukung-skp-google-drive"],
  "21-panduan-ekinerja-dosen-triwulan": ["11-contoh-log-harian-skp", "12-panduan-narasi-realisasi-triwulan", "07-ekstensi-portal"],
  "22-panduan-ekinerja-bkn": ["07-ekstensi-portal", "18-panduan-mcp-asisten-ai", "/fitur/ekstensi"],
};

const TAUTAN_STATIS: Record<string, TautanTerkait> = {
  "/fitur": {
    judul: "Ringkasan Fitur Jejak Kinerja",
    ringkasan: "Alur catat harian, realisasi per RHK, Bot Telegram, ekstensi portal, dan Server MCP.",
    href: "/fitur",
  },
  "/bantuan/istilah": {
    judul: "Daftar Istilah Kinerja",
    ringkasan: "Glosarium RHK, IKI, triwulan, satuan, dan bahasa hasil SKP.",
    href: "/bantuan/istilah",
  },
  "/privasi": {
    judul: "Kebijakan Privasi",
    ringkasan: "Isolasi data RLS, redaksi NIP otomatis, dan izin minimal Google Drive.",
    href: "/privasi",
  },
};

function selesaikanTautan(target: string, semua: readonly Artikel[]): TautanTerkait | null {
  if (target.startsWith("/")) {
    if (TAUTAN_STATIS[target]) return TAUTAN_STATIS[target];
    if (target.startsWith("/fitur/")) {
      const slugFitur = target.slice("/fitur/".length);
      const f = FITUR.find((x) => x.slug === slugFitur);
      if (f) {
        return {
          judul: `Fitur: ${f.nama}`,
          ringkasan: f.ringkasan,
          href: `/fitur/${f.slug}`,
        };
      }
    }
    return null;
  }

  const a = semua.find((x) => x.slug === target);
  if (!a) return null;
  return {
    judul: a.judul,
    ringkasan: a.ringkasan,
    href: `/bantuan/${a.slug}`,
  };
}

export function panduanTerkait(slugSekarang: string): TautanTerkait[] {
  const semua = daftarArtikel();
  const kandidat = PETA_TERKAIT[slugSekarang] ?? ["01-memulai", "/fitur", "/bantuan/istilah"];
  const hasil: TautanTerkait[] = [];
  const sudah = new Set<string>([`/bantuan/${slugSekarang}`]);

  for (const target of [...kandidat, "01-memulai", "/fitur", "/bantuan/istilah"]) {
    if (hasil.length >= 3) break;
    const item = selesaikanTautan(target, semua);
    if (!item || sudah.has(item.href)) continue;
    sudah.add(item.href);
    hasil.push(item);
  }

  return hasil;
}
