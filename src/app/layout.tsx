import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
  title: "Jejak Kinerja",
  description:
    "Asisten AI untuk ASN dan dosen: ceritakan kegiatan harian, dapatkan log SKP dan narasi realisasi siap salin.",
};

export const viewport: Viewport = {
  themeColor: "#37352f",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" data-tema="terang" suppressHydrationWarning>
      <body className="antialiased">
        {children}
        <Script src="/tema.js" strategy="beforeInteractive" />
      </body>
    </html>
  );
}
