import type { Metadata, Viewport } from "next";
import { BASE_URL_SEO } from "@/lib/seo";
import { SKRIP_TEMA_AWAL } from "@/lib/tema-awal";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL_SEO),
  applicationName: "Jejak Kinerja",
  title: "Jejak Kinerja",
  description:
    "Asisten AI untuk ASN dan dosen: ceritakan kegiatan harian, dapatkan log SKP dan narasi realisasi siap salin.",
  openGraph: {
    siteName: "Jejak Kinerja",
    locale: "id_ID",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
  },
};

export const viewport: Viewport = {
  themeColor: "#37352f",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" data-tema="terang" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SKRIP_TEMA_AWAL }} />
      </head>
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
