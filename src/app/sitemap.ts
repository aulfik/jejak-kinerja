import type { MetadataRoute } from "next";
import { daftarArtikel } from "@/lib/bantuan";
import { FITUR } from "@/lib/fitur";
import { urlPublik } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const artikel = daftarArtikel().map((a) => ({
    url: urlPublik(`/bantuan/${a.slug}`),
    ...(a.diperbarui ? { lastModified: new Date(`${a.diperbarui}T00:00:00Z`) } : {}),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const fitur = FITUR.map((f) => ({
    url: urlPublik(`/fitur/${f.slug}`),
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }));

  return [
    { url: urlPublik("/"), changeFrequency: "weekly", priority: 1 },
    { url: urlPublik("/fitur"), changeFrequency: "monthly", priority: 0.9 },
    ...fitur,
    { url: urlPublik("/bantuan"), changeFrequency: "weekly", priority: 0.8 },
    { url: urlPublik("/bantuan/istilah"), changeFrequency: "monthly", priority: 0.8 },
    ...artikel,
    { url: urlPublik("/tentang"), changeFrequency: "monthly", priority: 0.6 },
    { url: urlPublik("/kontak"), changeFrequency: "monthly", priority: 0.6 },
    { url: urlPublik("/privasi"), changeFrequency: "yearly", priority: 0.4 },
    { url: urlPublik("/syarat"), changeFrequency: "yearly", priority: 0.4 },
  ];
}
