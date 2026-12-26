"use client";

import { Check, Copy, Terminal } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface BlokKodeSalinProps {
  isi: string;
  bahasa?: string;
}

const LABEL_BAHASA: Record<string, string> = {
  bash: "Perintah",
  sh: "Perintah",
  json: "JSON",
  toml: "TOML",
};

/**
 * Menampilkan blok prompt agen AI atau cuplikan kode/perintah dengan tombol salin satu klik.
 */
export function BlokKodeSalin({ isi, bahasa }: BlokKodeSalinProps) {
  const [tersalin, setTersalin] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const adalahPrompt = bahasa === "prompt";

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function salin() {
    try {
      if (!navigator.clipboard?.writeText) return;
      await navigator.clipboard.writeText(isi);
      setTersalin(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setTersalin(false), 2000);
    } catch {
      // Clipboard bisa ditolak di konteks non-aman; biarkan pengguna menyalin manual.
    }
  }

  const labelKiri = adalahPrompt
    ? "Prompt untuk agen AI"
    : (bahasa && LABEL_BAHASA[bahasa]) || (bahasa ? bahasa.toUpperCase() : "Kode");

  const labelTombol = tersalin ? "Tersalin" : adalahPrompt ? "Salin prompt" : "Salin";

  if (adalahPrompt) {
    return (
      <div className="my-4 overflow-hidden rounded-lg border border-blue-200 bg-blue-50/40">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200/80 bg-white px-3.5 py-2">
          <span className="inline-flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-blue-900">
            <Terminal className="size-3.5 shrink-0 text-blue-700" aria-hidden="true" />
            <span>{labelKiri}</span>
          </span>
          <button
            type="button"
            onClick={() => void salin()}
            className="inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-[5px] border border-blue-200 bg-blue-50/70 px-2.5 text-[12px] font-medium text-blue-800 hover:bg-blue-100"
          >
            {tersalin ? (
              <>
                <Check className="size-3.5" aria-hidden="true" />
                <span>{labelTombol}</span>
              </>
            ) : (
              <>
                <Copy className="size-3.5" aria-hidden="true" />
                <span>{labelTombol}</span>
              </>
            )}
          </button>
        </div>
        <pre className="whitespace-pre-wrap break-words px-4 py-3 font-sans text-[13px] leading-relaxed text-slate-800">
          {isi}
        </pre>
      </div>
    );
  }

  return (
    <div className="my-4 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-3.5 py-1.5">
        <span className="text-[11px] font-semibold tracking-wide text-slate-600">{labelKiri}</span>
        <button
          type="button"
          onClick={() => void salin()}
          className="inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-[5px] border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
        >
          {tersalin ? (
            <>
              <Check className="size-3" aria-hidden="true" />
              <span>{labelTombol}</span>
            </>
          ) : (
            <>
              <Copy className="size-3" aria-hidden="true" />
              <span>{labelTombol}</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto px-4 py-3 font-mono text-[12px] leading-relaxed text-slate-800">
        <code>{isi}</code>
      </pre>
    </div>
  );
}
