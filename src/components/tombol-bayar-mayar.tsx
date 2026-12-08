"use client";

import { useState } from "react";

export function TombolBayarMayar({
  paket,
  fallbackUrl,
}: {
  paket: string;
  fallbackUrl?: string | null;
}) {
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  async function mulaiCheckout() {
    setSibuk(true);
    setGalat(null);
    try {
      const res = await fetch("/api/pembayaran/mayar/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paket }),
      });
      const json = (await res.json().catch(() => ({}))) as { url?: string; galat?: string };
      const tujuan = json.url || fallbackUrl;
      if (!res.ok && !tujuan) {
        throw new Error(json.galat || "Gagal membuka halaman pembayaran Mayar.");
      }
      if (tujuan) {
        window.location.assign(tujuan);
        return;
      }
      throw new Error("Tautan pembayaran tidak tersedia.");
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal membuka halaman pembayaran Mayar.");
      setSibuk(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={mulaiCheckout}
        disabled={sibuk}
        className="inline-block rounded-md bg-blue-600 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-blue-700 disabled:opacity-60"
      >
        {sibuk ? "Menyiapkan tagihan..." : "Bayar via Mayar"}
      </button>
      {galat && <span className="text-[11px] text-red-700">{galat}</span>}
    </span>
  );
}
