"use client";

import React, { useEffect, useState } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import {
  COOKIE_LEBAR,
  LABEL_LEBAR,
  PILIHAN_LEBAR,
  bacaLebarCookie,
  type ModeLebar,
} from "@/lib/tata-letak";

export const ACARA_UBAH_LEBAR = "jejak-lebar-ubah";

export function pasangLebar(mode: ModeLebar) {
  document.documentElement.dataset.lebar = mode;
  document.cookie = `${COOKIE_LEBAR}=${mode}; path=/; max-age=31536000; samesite=lax`;
  window.dispatchEvent(new CustomEvent<ModeLebar>(ACARA_UBAH_LEBAR, { detail: mode }));
}

function useLebar(bawaan: ModeLebar): [ModeLebar, (m: ModeLebar) => void] {
  const [mode, setMode] = useState<ModeLebar>(bawaan);

  useEffect(() => {
    const awal = bacaLebarCookie(document.cookie, bawaan);
    setMode(awal);
    if (document.cookie.includes(`${COOKIE_LEBAR}=`)) {
      document.documentElement.dataset.lebar = awal;
    }
    const onUbah = (e: Event) => {
      const custom = e as CustomEvent<ModeLebar>;
      if (custom.detail === "penuh" || custom.detail === "boxed") {
        setMode(custom.detail);
      }
    };
    window.addEventListener(ACARA_UBAH_LEBAR, onUbah);
    return () => window.removeEventListener(ACARA_UBAH_LEBAR, onUbah);
  }, [bawaan]);

  return [
    mode,
    (baru: ModeLebar) => {
      setMode(baru);
      pasangLebar(baru);
    },
  ];
}

/** Tombol ringkas Boxed / Layar Penuh untuk header halaman publik (mis. Pusat Bantuan). */
export function TombolLebar({ className = "" }: { className?: string }) {
  const [mode, ubahMode] = useLebar("boxed");
  const penuh = mode === "penuh";
  const berikut: ModeLebar = penuh ? "boxed" : "penuh";

  return (
    <button
      type="button"
      onClick={() => ubahMode(berikut)}
      aria-label={penuh ? "Beralih ke tampilan Boxed" : "Beralih ke tampilan Layar Penuh"}
      title={penuh ? "Beralih ke tampilan normal (boxed)" : "Beralih ke tampilan layar penuh"}
      className={`inline-flex h-7 items-center gap-1.5 rounded-sm px-2 text-[13px] text-slate-600 transition-colors hover:bg-default/5 ${className}`}
    >
      {penuh ? (
        <Minimize2 className="size-3.5" aria-hidden="true" />
      ) : (
        <Maximize2 className="size-3.5" aria-hidden="true" />
      )}
      <span className="hidden md:inline">{penuh ? "Boxed" : "Layar Penuh"}</span>
    </button>
  );
}

/** Pemilih 2-segmen Layar Penuh / Boxed untuk halaman Pengaturan. */
export function PemilihLebar({ bawaan = "penuh" }: { bawaan?: ModeLebar }) {
  const [mode, ubahMode] = useLebar(bawaan);
  return (
    <div role="group" aria-label="Pilih lebar tampilan" className="inline-flex flex-wrap gap-1.5">
      {PILIHAN_LEBAR.map((m) => {
        const aktif = mode === m;
        return (
          <button
            key={m}
            type="button"
            aria-pressed={aktif}
            onClick={() => ubahMode(m)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-[13px] transition-colors ${
              aktif
                ? "border-blue-600 bg-blue-50 font-medium text-blue-800"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {m === "penuh" ? (
              <Maximize2 className="size-3.5" aria-hidden="true" />
            ) : (
              <Minimize2 className="size-3.5" aria-hidden="true" />
            )}
            <span>{LABEL_LEBAR[m]}</span>
          </button>
        );
      })}
    </div>
  );
}
