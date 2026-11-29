"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useToast } from "@/components/toast";

/** Tombol salin satu nilai ke clipboard, untuk ditempel per kolom di form e-SKP. */
export function TombolSalin({ nilai, label }: { nilai: string; label: string }) {
  const [tersalin, setTersalin] = useState(false);
  const { tampilToast } = useToast();

  async function salin() {
    try {
      await navigator.clipboard.writeText(nilai);
      setTersalin(true);
      tampilToast(`Teks ${label} disalin ke papan klip.`);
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
      className={`shrink-0 inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs transition-colors ${
        tersalin
          ? "border-blue-300 bg-blue-50 text-blue-700 font-medium"
          : "border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
      }`}
    >
      {tersalin ? <Check className="jk-pop-in size-3" /> : <Copy className="size-3" />}
      <span>{tersalin ? "Tersalin" : "Salin"}</span>
    </button>
  );
}
