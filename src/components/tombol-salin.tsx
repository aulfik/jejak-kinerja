"use client";

import { useState } from "react";
import { AlertTriangle, Check, Copy } from "lucide-react";
import { useToast } from "@/components/toast";
import {
  periksaFormatBidangPortal,
  type JenisBidangPortal,
  type PeringatanFormatPortal,
} from "@/lib/portal";

/** Tombol salin satu nilai ke clipboard, dengan badge peringatan jika format berisiko ditolak portal. */
export function TombolSalin({
  nilai,
  label,
  jenisPortal,
  wajibPortal,
  peringatanFormat,
}: {
  nilai: string;
  label: string;
  jenisPortal?: JenisBidangPortal;
  wajibPortal?: boolean;
  peringatanFormat?: PeringatanFormatPortal[];
}) {
  const [tersalin, setTersalin] = useState(false);
  const { tampilToast } = useToast();

  const daftarPeringatan =
    peringatanFormat ??
    (jenisPortal
      ? periksaFormatBidangPortal(nilai, {
          jenis: jenisPortal,
          wajib: wajibPortal,
          labelBidang: label,
        }).peringatan
      : []);
  const adaPeringatan = daftarPeringatan.length > 0;
  const adaKritis = daftarPeringatan.some((p) => p.tingkat === "kritis");
  const ringkasanPeringatan = adaPeringatan
    ? daftarPeringatan.map((p) => p.pesan).join(" · ")
    : undefined;

  async function salin() {
    try {
      await navigator.clipboard.writeText(nilai);
      setTersalin(true);
      tampilToast(
        adaPeringatan
          ? `Teks ${label} disalin (periksa format portal: ${daftarPeringatan[0].pesan})`
          : `Teks ${label} disalin ke papan klip.`,
      );
      setTimeout(() => setTersalin(false), 1500);
    } catch {
      // Clipboard bisa ditolak browser (mis. bukan HTTPS); pengguna masih bisa memblok teks manual.
    }
  }

  return (
    <button
      type="button"
      onClick={salin}
      aria-label={`Salin ${label}`}
      title={ringkasanPeringatan}
      className={`shrink-0 inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs transition-colors ${
        tersalin
          ? "border-blue-300 bg-blue-50 text-blue-700 font-medium"
          : adaKritis
            ? "border-red-300 bg-red-50/70 text-red-700 hover:bg-red-50"
            : adaPeringatan
              ? "border-amber-300 bg-amber-50/70 text-amber-800 hover:bg-amber-50"
              : "border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
      }`}
    >
      {tersalin ? <Check className="jk-pop-in size-3" /> : <Copy className="size-3" />}
      <span>{tersalin ? "Tersalin" : "Salin"}</span>
      {!tersalin && adaPeringatan && (
        <span
          data-peringatan-portal={daftarPeringatan.length}
          className={`inline-flex items-center gap-0.5 rounded px-1 text-[10px] font-semibold ${
            adaKritis ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-900"
          }`}
        >
          <AlertTriangle className="size-2.5 shrink-0" aria-hidden="true" />
          <span>{daftarPeringatan.length}</span>
        </span>
      )}
    </button>
  );
}
