import { ImageResponse } from "next/og";

export const alt = "Jejak Kinerja — Asisten AI Log Harian & Realisasi SKP Dosen ASN";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#ffffff",
          padding: "70px 80px",
          fontFamily: "system-ui, -apple-system, sans-serif",
          border: "16px solid #f1f5f9",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "60px",
              height: "60px",
              borderRadius: "12px",
              backgroundColor: "#2563eb",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#ffffff",
            }}
          >
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
              <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
              <path d="M9 12h6" />
              <path d="M9 16h6" />
            </svg>
          </div>
          <span style={{ fontSize: "34px", fontWeight: "bold", color: "#0f172a", letterSpacing: "-0.02em" }}>
            Jejak Kinerja
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div
            style={{
              fontSize: "52px",
              fontWeight: "800",
              color: "#0f172a",
              lineHeight: 1.2,
              letterSpacing: "-0.03em",
              maxWidth: "1000px",
            }}
          >
            Ceritakan Kegiatan Harian, AI Susun Log SKP & Realisasi Siap Salin.
          </div>
          <div
            style={{
              fontSize: "24px",
              color: "#475569",
              lineHeight: 1.5,
              maxWidth: "960px",
            }}
          >
            Asisten cerdas dosen ASN: merapikan cerita menjadi entri log baku dan narasi realisasi per RHK tanpa mengarang angka atau bukti.
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "2px solid #e2e8f0", paddingTop: "24px" }}>
          <span style={{ fontSize: "20px", color: "#64748b", fontWeight: "500" }}>
            Format e-SKP PermenPANRB No. 6/2022
          </span>
          <span style={{ fontSize: "20px", color: "#2563eb", fontWeight: "bold" }}>
            Coba Gratis di jejakkinerja.id
          </span>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
