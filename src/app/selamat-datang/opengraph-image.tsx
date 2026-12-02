import { ImageResponse } from "next/og";

export const alt = "Jejak Kinerja — Asisten AI Log Harian & Realisasi SKP ASN dan Dosen";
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
              borderRadius: "13px",
              backgroundColor: "#2563eb",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#ffffff",
            }}
          >
            <svg width="60" height="60" viewBox="0 0 32 32" fill="none">
              <rect x="8" y="6" width="16" height="20" rx="3" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M13 7h6" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M12 12.5h8" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M12 18.5l2.5 2.5 5.5-5.5" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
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
            Asisten cerdas ASN &amp; dosen: merapikan cerita menjadi entri log baku dan narasi realisasi per RHK tanpa mengarang angka atau bukti.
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
