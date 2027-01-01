import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { GET as getLlmsTxt } from "@/app/llms.txt/route";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { daftarArtikel, panduanTerkait } from "@/lib/bantuan";
import { FITUR } from "@/lib/fitur";
import { DAFTAR_ISTILAH } from "@/lib/istilah";
import { uraiMarkdown } from "@/lib/markdown";
import {
  BASE_URL_SEO,
  buatMetadataPublik,
  ekstrakFaqDariMarkdown,
  jsonLdArtikel,
  jsonLdBreadcrumb,
  jsonLdContactPage,
  jsonLdFaqPage,
  jsonLdGlosarium,
  jsonLdHowTo,
  jsonLdSoftwareApplication,
  jsonLdWebSite,
  serialisasiJsonLd,
  urlPublik,
} from "@/lib/seo";

describe("helper SEO & metadata terstruktur", () => {
  const envSosialAsli = {
    ig: process.env.NEXT_PUBLIC_URL_INSTAGRAM,
  };

  afterEach(() => {
    if (envSosialAsli.ig === undefined) delete process.env.NEXT_PUBLIC_URL_INSTAGRAM;
    else process.env.NEXT_PUBLIC_URL_INSTAGRAM = envSosialAsli.ig;
  });

  it("membentuk urlPublik tanpa trailing slash kecuali root", () => {
    expect(urlPublik("/")).toBe(`${BASE_URL_SEO}/`);
    expect(urlPublik("")).toBe(`${BASE_URL_SEO}/`);
    expect(urlPublik("/fitur/catat/")).toBe(`${BASE_URL_SEO}/fitur/catat`);
    expect(urlPublik("bantuan/istilah")).toBe(`${BASE_URL_SEO}/bantuan/istilah`);
  });

  it("membuat metadata publik lengkap dengan canonical, Open Graph, dan Twitter", () => {
    const meta = buatMetadataPublik({
      judul: "Judul Uji",
      deskripsi: "Deskripsi uji",
      jalur: "/bantuan/01-memulai/",
      tipe: "article",
    });
    expect(meta.title).toBe("Judul Uji");
    expect(meta.description).toBe("Deskripsi uji");
    expect(meta.alternates?.canonical).toBe("/bantuan/01-memulai");
    expect(meta.openGraph).toMatchObject({
      title: "Judul Uji",
      description: "Deskripsi uji",
      url: "/bantuan/01-memulai",
      siteName: "Jejak Kinerja",
      locale: "id_ID",
      type: "article",
      images: [
        {
          url: "/opengraph-image",
          width: 1200,
          height: 630,
          alt: "Judul Uji",
        },
      ],
    });
    expect(meta.twitter).toMatchObject({
      card: "summary_large_image",
      title: "Judul Uji",
      description: "Deskripsi uji",
      images: ["/opengraph-image"],
    });
  });

  it("mengamankan karakter berbahaya dalam serialisasiJsonLd", () => {
    const teks = serialisasiJsonLd({
      "@context": "https://schema.org",
      name: '</script><script>alert("x")</script>',
      sep: "a\u2028b\u2029c",
    });
    expect(teks).not.toContain("<");
    expect(teks).not.toContain("\u2028");
    expect(teks).not.toContain("\u2029");
    expect(teks).toContain("\\u003c/script>");
    expect(JSON.parse(teks)).toMatchObject({
      name: '</script><script>alert("x")</script>',
      sep: "a\u2028b\u2029c",
    });
  });

  it("menghasilkan skema JSON-LD WebSite, SoftwareApplication, Breadcrumb, Artikel, Glosarium, dan HowTo yang sah", () => {
    process.env.NEXT_PUBLIC_URL_INSTAGRAM = "https://instagram.com/jejakkinerja";

    const web = jsonLdWebSite();
    expect(web["@type"]).toBe("WebSite");
    expect(web.inLanguage).toBe("id-ID");
    expect(web.publisher).toMatchObject({
      "@type": "Organization",
      sameAs: expect.arrayContaining(["https://instagram.com/jejakkinerja"]),
    });

    const app = jsonLdSoftwareApplication();
    expect(app["@type"]).toBe("SoftwareApplication");
    expect(Array.isArray(app.offers)).toBe(true);
    expect((app.offers as unknown[]).length).toBeGreaterThanOrEqual(3);

    const crumb = jsonLdBreadcrumb([
      { nama: "Beranda", jalur: "/" },
      { nama: "Fitur", jalur: "/fitur" },
    ]);
    expect(crumb["@type"]).toBe("BreadcrumbList");
    expect((crumb.itemListElement as Array<{ position: number }>)[1].position).toBe(2);

    const artikel = jsonLdArtikel({
      judul: "Memulai",
      deskripsi: "Ringkas",
      jalur: "/bantuan/01-memulai",
      diperbarui: "2026-12-19",
    });
    expect(artikel["@type"]).toBe("Article");
    expect(artikel.url).toBe(urlPublik("/bantuan/01-memulai"));
    expect(artikel.dateModified).toBe("2026-12-19");

    const artikelTanpaTanggal = jsonLdArtikel({
      judul: "Memulai",
      deskripsi: "Ringkas",
      jalur: "/bantuan/01-memulai",
    });
    expect(artikelTanpaTanggal).not.toHaveProperty("dateModified");

    const glosarium = jsonLdGlosarium(DAFTAR_ISTILAH.slice(0, 2));
    expect(glosarium["@type"]).toBe("DefinedTermSet");
    expect((glosarium.hasDefinedTerm as unknown[]).length).toBe(2);

    const howTo = jsonLdHowTo({
      nama: "Cara Catat",
      deskripsi: "Ringkas",
      jalur: "/fitur/catat",
      langkah: ["Langkah 1", "Langkah 2"],
    });
    expect(howTo["@type"]).toBe("HowTo");
    expect((howTo.step as Array<{ position: number }>)[1].position).toBe(2);

    const kontak = jsonLdContactPage("halo@jejakkinerja.id");
    expect(kontak["@type"]).toBe("ContactPage");
    expect(kontak.mainEntity).toMatchObject({
      "@type": "Organization",
      sameAs: expect.arrayContaining(["https://instagram.com/jejakkinerja"]),
      contactPoint: {
        "@type": "ContactPoint",
        email: "halo@jejakkinerja.id",
      },
    });
  });

  it("mengekstrak pasangan tanya-jawab dari konten/bantuan/10-faq.md", () => {
    const isi = readFileSync(path.join(process.cwd(), "konten", "bantuan", "10-faq.md"), "utf8");
    const tanpaFrontmatter = isi.replace(/^---[\s\S]*?---\s*/, "");
    const faq = ekstrakFaqDariMarkdown(tanpaFrontmatter);
    expect(faq.length).toBeGreaterThanOrEqual(4);
    expect(faq[0].tanya).toContain("resmi pemerintah");
    expect(faq[faq.length - 1].jawab).toContain("Kontak");
    expect(faq[faq.length - 1].jawab).not.toContain("(/kontak)");

    const skema = jsonLdFaqPage(faq);
    expect(skema["@type"]).toBe("FAQPage");
    expect((skema.mainEntity as unknown[]).length).toBe(faq.length);
  });

  it("robots.ts mengizinkan halaman publik dan melarang rute privat", () => {
    const r = robots();
    const aturan = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    const allow = Array.isArray(aturan.allow) ? aturan.allow : [aturan.allow];
    const disallow = Array.isArray(aturan.disallow) ? aturan.disallow : [aturan.disallow];

    expect(allow).toContain("/");
    expect(allow).toContain("/bantuan");
    expect(allow).toContain("/llms.txt");
    expect(disallow).toContain("/admin");
    expect(disallow).toContain("/masuk");
    expect(disallow).not.toContain("/selamat-datang");
    expect(r.sitemap).toBe(urlPublik("/sitemap.xml"));
  });

  it("sitemap.ts memuat seluruh rute publik dan mengecualikan /selamat-datang serta /masuk", () => {
    const daftar = sitemap();
    const urls = daftar.map((item) => item.url);

    expect(urls).toContain(urlPublik("/"));
    expect(urls).toContain(urlPublik("/fitur"));
    expect(urls).toContain(urlPublik("/bantuan"));
    expect(urls).toContain(urlPublik("/bantuan/istilah"));
    expect(urls).toContain(urlPublik("/tentang"));
    expect(urls).toContain(urlPublik("/kontak"));
    expect(urls).toContain(urlPublik("/privasi"));
    expect(urls).toContain(urlPublik("/syarat"));

    for (const f of FITUR) {
      expect(urls).toContain(urlPublik(`/fitur/${f.slug}`));
    }
    expect(FITUR.map((f) => f.slug)).toEqual(
      expect.arrayContaining(["telegram", "mcp"]),
    );
    expect(urls).toContain(urlPublik("/fitur/telegram"));
    expect(urls).toContain(urlPublik("/fitur/mcp"));
    expect(urls).toContain(urlPublik("/bantuan/19-panduan-realisasi-tw4-tutup-tahun-2026"));
    expect(urls).toContain(urlPublik("/bantuan/20-panduan-rencana-skp-2027"));
    expect(urls).toContain(urlPublik("/bantuan/21-panduan-ekinerja-dosen-triwulan"));
    expect(urls).toContain(urlPublik("/bantuan/22-panduan-ekinerja-bkn"));
    for (const a of daftarArtikel()) {
      expect(urls).toContain(urlPublik(`/bantuan/${a.slug}`));
    }

    expect(urls).not.toContain(urlPublik("/selamat-datang"));
    expect(urls).not.toContain(urlPublik("/masuk"));
    expect(urls).not.toContain(urlPublik("/admin"));
  });

  it("panduanTerkait dan uraiMarkdown valid untuk seluruh artikel bantuan", () => {
    const semua = daftarArtikel();
    const slugValid = new Set(semua.map((a) => a.slug));
    expect(semua.length).toBeGreaterThanOrEqual(13);

    for (const a of semua) {
      const blok = uraiMarkdown(a.isi);
      expect(blok.length).toBeGreaterThanOrEqual(1);

      const terkait = panduanTerkait(a.slug);
      expect(terkait).toHaveLength(3);
      for (const item of terkait) {
        expect(item.href).not.toBe(`/bantuan/${a.slug}`);
        if (item.href.startsWith("/bantuan/") && item.href !== "/bantuan/istilah") {
          const slugTarget = item.href.slice("/bantuan/".length);
          expect(slugValid.has(slugTarget)).toBe(true);
        }
      }
    }
  });

  it("GET /llms.txt menyajikan ringkasan GEO, daftar halaman publik, artikel baru, dan spesifikasi MCP", async () => {
    const res = await getLlmsTxt(new Request("https://jejakkinerja.id/llms.txt"));
    expect(res.status).toBe(200);
    const teks = await res.text();

    expect(teks).toContain("Harga & Akses");
    expect(teks).toContain("Halaman Publik");
    expect(teks).toContain("/demo");
    expect(teks).toContain("ekstensi Chrome pengisi portal e-Kinerja");
    expect(teks).toContain("/fitur/catat");
    expect(teks).toContain("/fitur/telegram");
    expect(teks).toContain("/fitur/mcp");
    expect(teks).toContain("/bantuan/istilah");
    expect(teks).toContain("halo@jejakkinerja.id");
    expect(teks).toContain("11-contoh-log-harian-skp");
    expect(teks).toContain("12-panduan-narasi-realisasi-triwulan");
    expect(teks).toContain("13-bukti-dukung-skp-google-drive");
    expect(teks).toContain("19-panduan-realisasi-tw4-tutup-tahun-2026");
    expect(teks).toContain("20-panduan-rencana-skp-2027");
    expect(teks).toContain("21-panduan-ekinerja-dosen-triwulan");
    expect(teks).toContain("/sitemap.xml");
    expect(teks).toContain("/api/mcp");
    expect(teks).toContain("OAuth 2.1");
    expect(teks).toContain("ambil_realisasi");
    expect(teks).toContain("ubah_log_terverifikasi");
  });
});
