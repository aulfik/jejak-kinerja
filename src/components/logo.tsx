import React from "react";

export type UkuranLogo = "sm" | "md" | "lg";

const UKURAN_IKON: Record<UkuranLogo, string> = {
  sm: "size-6 rounded-[6px]",
  md: "size-7 rounded-[7px]",
  lg: "size-11 rounded-xl",
};

const UKURAN_TEKS: Record<UkuranLogo, string> = {
  sm: "text-[15px]",
  md: "text-[16px]",
  lg: "text-xl",
};

/** Logo resmi Jejak Kinerja (ikon papan jejak & centang kinerja, adaptif mode terang/gelap). */
export function LogoJejakKinerja({
  ukuran = "md",
  denganNama = true,
  className = "",
  teksClassName = "",
}: {
  ukuran?: UkuranLogo;
  denganNama?: boolean;
  className?: string;
  teksClassName?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span
        className={`inline-flex shrink-0 items-center justify-center bg-blue-600 text-white shadow-xs ${UKURAN_IKON[ukuran]}`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="size-[62%]" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <rect x="5" y="4" width="14" height="17" rx="2.5" />
          <path d="M9 4.5h6" />
          <path d="M8.5 10.5h7" />
          <path d="M8.5 14.5l2 2 4.5-4.5" />
        </svg>
      </span>
      {denganNama && (
        <span className={`font-bold tracking-tight text-slate-900 ${UKURAN_TEKS[ukuran]} ${teksClassName}`}>
          Jejak Kinerja
        </span>
      )}
    </span>
  );
}
