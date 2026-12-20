import type { Metadata } from "next";
import { KREDIT_AWAL, PAKET_KREDIT } from "@/lib/kredit";
import { bacaTautanSosial } from "@/lib/sosial";

const FALLBACK_BASE_URL = "https://jejakkinerja.id";

function tentukanBaseUrl(): string {
  const raw = process.env.APP_URL?.trim();
  if (!raw) return FALLBACK_BASE_URL;
  try {
    return new URL(raw).origin;
  } catch {
    return FALLBACK_BASE_URL;
  }
}

export const BASE_URL_SEO = tentukanBaseUrl();

export function urlPublik(jalur: string): string {
  const bersih = jalur.trim();
  if (!bersih || bersih === "/") {
    return `${BASE_URL_SEO}/`;
  }
  const denganSlash = bersih.startsWith("/") ? bersih : `/${bersih}`;
  return `${BASE_URL_SEO}${denganSlash.replace(/\/+$/, "")}`;
}

function daftarSameAs(): string[] {
  return bacaTautanSosial().map((s) => s.url);
}

export function buatMetadataPublik({
  judul,
  deskripsi,
  jalur,
  tipe = "website",
}: {
  judul: string;
  deskripsi: string;
  jalur: string;
  tipe?: "website" | "article";
}): Metadata {
  const kanonis = jalur === "/" ? "/" : jalur.startsWith("/") ? jalur.replace(/\/+$/, "") : `/${jalur.replace(/\/+$/, "")}`;
  return {
    title: judul,
    description: deskripsi,
    alternates: { canonical: kanonis },
    openGraph: {
      title: judul,
      description: deskripsi,
      url: kanonis,
      siteName: "Jejak Kinerja",
      locale: "id_ID",
      type: tipe,
      images: [
        {
          url: "/opengraph-image",
          width: 1200,
          height: 630,
          alt: judul,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: judul,
      description: deskripsi,
      images: ["/opengraph-image"],
    },
  };
}

export function serialisasiJsonLd(data: Record<string, unknown> | Record<string, unknown>[]): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function jsonLdWebSite(): Record<string, unknown> {
  const sameAs = daftarSameAs();
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Jejak Kinerja",
    url: urlPublik("/"),
    inLanguage: "id-ID",
    description:
      "Asisten AI untuk ASN dan dosen: ceritakan kegiatan harian, dapatkan draf log harian SKP dan narasi realisasi per RHK siap salin ke e-Kinerja.",
    publisher: {
      "@type": "Organization",
      name: "Jejak Kinerja",
      url: urlPublik("/"),
      ...(sameAs.length > 0 ? { sameAs } : {}),
    },
  };
}

export function jsonLdSoftwareApplication(): Record<string, unknown> {
  const offers: Record<string, unknown>[] = [
    {
      "@type": "Offer",
      name: `Mulai gratis (${KREDIT_AWAL} kredit awal)`,
      price: 0,
      priceCurrency: "IDR",
      availability: "https://schema.org/InStock",
    },
    ...PAKET_KREDIT.map((p) => ({
      "@type": "Offer",
      name: `${p.nama} (${p.kredit} kredit)`,
      price: p.harga,
      priceCurrency: "IDR",
      availability: "https://schema.org/InStock",
    })),
  ];

  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Jejak Kinerja",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web, Chrome",
    inLanguage: "id-ID",
    url: urlPublik("/"),
    license: "https://www.gnu.org/licenses/agpl-3.0.html",
    description:
      "Asisten AI open-source untuk menyusun log harian SKP dan draf narasi realisasi per RHK sesuai PermenPANRB No. 6/2022.",
    offers: offers,
  };
}

export function jsonLdFaqPage(items: readonly { tanya: string; jawab: string }[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.tanya,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.jawab,
      },
    })),
  };
}

export function jsonLdBreadcrumb(items: readonly { nama: string; jalur: string }[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.nama,
      item: urlPublik(item.jalur),
    })),
  };
}

export function jsonLdContactPage(email?: string | null): Record<string, unknown> {
  const sameAs = daftarSameAs();
  const contactPoint = email
    ? {
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "customer support",
          email,
          availableLanguage: "Indonesian",
        },
      }
    : {};

  return {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: "Kontak Jejak Kinerja",
    url: urlPublik("/kontak"),
    inLanguage: "id-ID",
    mainEntity: {
      "@type": "Organization",
      name: "Jejak Kinerja",
      url: urlPublik("/"),
      ...(sameAs.length > 0 ? { sameAs } : {}),
      ...contactPoint,
    },
  };
}

export function jsonLdArtikel({
  judul,
  deskripsi,
  jalur,
  diperbarui,
}: {
  judul: string;
  deskripsi: string;
  jalur: string;
  diperbarui?: string;
}): Record<string, unknown> {
  const url = urlPublik(jalur);
  const sameAs = daftarSameAs();
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: judul,
    description: deskripsi,
    inLanguage: "id-ID",
    url,
    mainEntityOfPage: url,
    ...(diperbarui ? { dateModified: diperbarui } : {}),
    author: {
      "@type": "Organization",
      name: "Jejak Kinerja",
      url: urlPublik("/"),
    },
    publisher: {
      "@type": "Organization",
      name: "Jejak Kinerja",
      url: urlPublik("/"),
      ...(sameAs.length > 0 ? { sameAs } : {}),
    },
  };
}

export function jsonLdGlosarium(
  daftar: readonly { id: string; istilah: string; penjelasan: string }[],
): Record<string, unknown> {
  const base = urlPublik("/bantuan/istilah");
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTermSet",
    name: "Daftar Istilah Kinerja",
    url: base,
    inLanguage: "id-ID",
    hasDefinedTerm: daftar.map((item) => ({
      "@type": "DefinedTerm",
      name: item.istilah,
      description: item.penjelasan,
      url: `${base}#${item.id}`,
    })),
  };
}

export function jsonLdHowTo({
  nama,
  deskripsi,
  jalur,
  langkah,
}: {
  nama: string;
  deskripsi: string;
  jalur: string;
  langkah: readonly string[];
}): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: nama,
    description: deskripsi,
    url: urlPublik(jalur),
    inLanguage: "id-ID",
    step: langkah.map((teks, idx) => ({
      "@type": "HowToStep",
      position: idx + 1,
      text: teks,
    })),
  };
}

function bersihkanTautanMarkdown(teks: string): string {
  return teks
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function ekstrakFaqDariMarkdown(isi: string): { tanya: string; jawab: string }[] {
  const baris = isi.split(/\r?\n/);
  const hasil: { tanya: string; jawab: string }[] = [];
  let tanyaSekarang: string | null = null;
  let bufferJawab: string[] = [];

  const simpan = () => {
    if (!tanyaSekarang) return;
    const jawab = bersihkanTautanMarkdown(bufferJawab.join(" "));
    if (jawab) {
      hasil.push({ tanya: bersihkanTautanMarkdown(tanyaSekarang), jawab });
    }
    tanyaSekarang = null;
    bufferJawab = [];
  };

  for (const b of baris) {
    const cocok = b.match(/^##\s+(.+)$/);
    if (cocok) {
      simpan();
      tanyaSekarang = cocok[1].trim();
    } else if (tanyaSekarang) {
      const rapih = b.trim();
      if (rapih) bufferJawab.push(rapih);
    }
  }
  simpan();
  return hasil;
}
