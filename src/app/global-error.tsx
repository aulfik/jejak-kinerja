"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="id">
      <body
        style={{
          margin: 0,
          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
          backgroundColor: "#ffffff",
          color: "#1e293b",
        }}
      >
        <title>Terjadi gangguan · Jejak Kinerja</title>
        <main
          style={{
            display: "flex",
            minHeight: "100dvh",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
          }}
        >
          <div style={{ maxWidth: "420px", textAlign: "center" }}>
            <p style={{ fontSize: "48px", lineHeight: 1, margin: 0 }} aria-hidden="true">
              ⚠️
            </p>
            <h1 style={{ marginTop: "16px", fontSize: "24px", fontWeight: 700 }}>
              Terjadi gangguan tak terduga
            </h1>
            <p style={{ marginTop: "8px", fontSize: "14px", lineHeight: 1.6, color: "#475569" }}>
              Aplikasi mengalami kesalahan sementara. Data log, rencana, dan realisasi Anda tetap aman.
            </p>
            <div
              style={{
                marginTop: "24px",
                display: "flex",
                justifyContent: "center",
                gap: "8px",
                flexWrap: "wrap",
              }}
            >
              <button
                type="button"
                onClick={() => reset()}
                style={{
                  height: "36px",
                  padding: "0 16px",
                  borderRadius: "6px",
                  border: "none",
                  backgroundColor: "#2563eb",
                  color: "#ffffff",
                  fontSize: "14px",
                  fontWeight: 500,
                  cursor: "pointer",
                }}
              >
                Coba lagi
              </button>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- global-error mengganti root layout sehingga memakai navigasi dokumen penuh */}
              <a
                href="/"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  height: "36px",
                  padding: "0 16px",
                  borderRadius: "6px",
                  border: "1px solid #cbd5e1",
                  color: "#334155",
                  fontSize: "14px",
                  textDecoration: "none",
                }}
              >
                Ke Beranda
              </a>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
