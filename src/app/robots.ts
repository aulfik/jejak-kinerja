import type { MetadataRoute } from "next";
import { BASE_URL_SEO, urlPublik } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/fitur", "/bantuan", "/tentang", "/kontak", "/privasi", "/syarat", "/llms.txt"],
      disallow: [
        "/admin",
        "/api",
        "/auth",
        "/masuk",
        "/catat",
        "/log",
        "/realisasi",
        "/rencana",
        "/pohon",
        "/pengaturan",
        "/langganan",
        "/aktivitas",
        "/integrasi",
        "/mcp",
        "/tahun",
      ],
    },
    sitemap: urlPublik("/sitemap.xml"),
    host: BASE_URL_SEO,
  };
}
