"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";

export const ACARA_NOTIFIKASI_UBAH = "jejak-notifikasi-ubah";

export function pancarkanJumlahNotifikasi(belumDibaca: number) {
  window.dispatchEvent(new CustomEvent<number>(ACARA_NOTIFIKASI_UBAH, { detail: belumDibaca }));
}

export function LoncengNotifikasi({ awalBelumDibaca = 0 }: { awalBelumDibaca?: number }) {
  const [belumDibaca, setBelumDibaca] = useState(awalBelumDibaca);
  const [prevAwal, setPrevAwal] = useState(awalBelumDibaca);
  if (prevAwal !== awalBelumDibaca) {
    setPrevAwal(awalBelumDibaca);
    setBelumDibaca(awalBelumDibaca);
  }

  useEffect(() => {
    const onUbah = (e: Event) => {
      const custom = e as CustomEvent<number>;
      if (typeof custom.detail === "number") setBelumDibaca(custom.detail);
    };
    window.addEventListener(ACARA_NOTIFIKASI_UBAH, onUbah);
    return () => window.removeEventListener(ACARA_NOTIFIKASI_UBAH, onUbah);
  }, []);

  const label =
    belumDibaca > 0
      ? `Aktivitas & notifikasi (${belumDibaca} belum dibaca)`
      : "Aktivitas & notifikasi";

  return (
    <Link
      href="/aktivitas"
      aria-label={label}
      title={label}
      className="relative inline-flex h-7 items-center justify-center rounded-sm px-2 text-[13px] text-slate-600 hover:bg-default/5 transition-colors"
    >
      <Bell className="size-3.5" aria-hidden="true" />
      {belumDibaca > 0 && (
        <span className="ml-1 inline-flex min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold leading-4 text-white tabular-nums">
          {belumDibaca > 99 ? "99+" : belumDibaca}
        </span>
      )}
    </Link>
  );
}
