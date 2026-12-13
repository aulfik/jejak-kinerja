import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
const isLocalHttpApp = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(process.env.APP_URL || "");
const drivePickerAktif = Boolean(
  process.env.NEXT_PUBLIC_GOOGLE_PICKER_API_KEY?.trim() || process.env.GOOGLE_DRIVE_CLIENT_ID?.trim(),
);

function asalUrl(nilai: string | undefined): string | null {
  if (!nilai) return null;
  try {
    return new URL(nilai).origin;
  } catch {
    return null;
  }
}

const supabaseOrigin = asalUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
const connectSrc = Array.from(
  new Set([
    "'self'",
    "https://*.supabase.co",
    ...(supabaseOrigin && !supabaseOrigin.endsWith(".supabase.co") ? [supabaseOrigin] : []),
    ...(drivePickerAktif ? ["https://apis.google.com", "https://*.googleapis.com"] : []),
    ...(isDev ? ["http://127.0.0.1:*", "http://localhost:*"] : []),
  ]),
).join(" ");

const scriptSrc = [
  "'self'",
  "'unsafe-inline'",
  ...(isDev ? ["'unsafe-eval'"] : []),
  ...(drivePickerAktif ? ["https://apis.google.com", "https://www.gstatic.com"] : []),
].join(" ");

const csp = [
  "default-src 'self'",
  `script-src ${scriptSrc}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self'",
  `connect-src ${connectSrc}`,
  ...(drivePickerAktif ? ["frame-src 'self' https://docs.google.com https://drive.google.com https://accounts.google.com"] : []),
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  // Server uji kedua (mis. port 3002 untuk Playwright) memakai folder sendiri supaya tidak menimpa
  // berkas server dev utama: NEXT_DIST_DIR=.next-uji npx next dev -p 3002
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  // Tombol dev tools Next menutupi tombol Kirim di layar ponsel saat uji E2E di mode dev.
  devIndicators: false,
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Content-Security-Policy", value: csp },
          ...(!isDev && !isLocalHttpApp
            ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]
            : []),
        ],
      },
    ];
  },
  // File rujukan prompt dibaca dengan fs saat runtime; sertakan di bundel server (Vercel).
  outputFileTracingIncludes: {
    "/api/**": ["./prompts/**/*.md"],
  },
};

export default nextConfig;
