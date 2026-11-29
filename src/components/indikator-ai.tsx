import React from "react";

/** Indikator mengetik 3 titik berdenyut bergantian saat menunggu balasan asisten AI. */
export function IndikatorAi({ teks = "AI sedang memproses…", ringkas = false }: { teks?: string; ringkas?: boolean }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`jk-fade-in inline-flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white text-slate-600 ${
        ringkas ? "px-3 py-1.5 text-[12px]" : "px-3.5 py-2.5 text-[13px] shadow-2xs"
      }`}
    >
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        <span className="jk-dot size-1.5 rounded-full bg-blue-600" />
        <span className="jk-dot jk-dot-2 size-1.5 rounded-full bg-blue-600" />
        <span className="jk-dot jk-dot-3 size-1.5 rounded-full bg-blue-600" />
      </span>
      <span>{teks}</span>
    </div>
  );
}
