"use client";

import React, { useEffect, useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import {
  COOKIE_TEMA,
  LABEL_TEMA,
  PILIHAN_TEMA,
  bacaTemaCookie,
  temaBerikutnya,
  type Tema,
} from "@/lib/tema";

const ACARA_UBAH_TEMA = "jejak-tema-ubah";

function pasangTema(tema: Tema) {
  const root = document.documentElement;
  root.classList.add("jk-ganti-tema");
  root.dataset.tema = tema;
  // Terapkan gaya tema baru secara serentak tanpa jeda transisi warna antar-elemen.
  void root.offsetHeight;
  requestAnimationFrame(() => root.classList.remove("jk-ganti-tema"));
  document.cookie = `${COOKIE_TEMA}=${tema}; path=/; max-age=31536000; samesite=lax`;
  window.dispatchEvent(new CustomEvent<Tema>(ACARA_UBAH_TEMA, { detail: tema }));
}

function subscribeTema(cb: () => void) {
  window.addEventListener(ACARA_UBAH_TEMA, cb);
  return () => window.removeEventListener(ACARA_UBAH_TEMA, cb);
}

function useTema(): [Tema, (t: Tema) => void] {
  const tema = useSyncExternalStore(
    subscribeTema,
    () => bacaTemaCookie(document.cookie),
    () => "terang" as Tema,
  );

  useEffect(() => {
    document.documentElement.dataset.tema = tema;
  }, [tema]);

  return [tema, pasangTema];
}

function IkonTema({ tema, className = "size-4" }: { tema: Tema; className?: string }) {
  if (tema === "gelap") return <Moon className={className} aria-hidden="true" />;
  if (tema === "sistem") return <Monitor className={className} aria-hidden="true" />;
  return <Sun className={className} aria-hidden="true" />;
}

/** Tombol ikon ringkas untuk Topbar aplikasi dan header halaman publik. */
export function TombolTema({ className = "" }: { className?: string }) {
  const [tema, ubahTema] = useTema();
  const berikut = temaBerikutnya(tema);
  return (
    <button
      type="button"
      onClick={() => ubahTema(berikut)}
      aria-label={`Tema: ${LABEL_TEMA[tema]}. Klik untuk ganti ke ${LABEL_TEMA[berikut]}`}
      title={`Tema ${LABEL_TEMA[tema]} — ganti ke ${LABEL_TEMA[berikut]}`}
      className={`inline-flex h-7 items-center gap-1.5 rounded-sm px-2 text-[13px] text-slate-600 hover:bg-default/5 transition-colors ${className}`}
    >
      <IkonTema tema={tema} className="size-3.5" />
      <span className="sr-only">Tema {LABEL_TEMA[tema]}</span>
    </button>
  );
}

/** Pemilih 3-segmen untuk halaman Pengaturan. */
export function PemilihTema() {
  const [tema, ubahTema] = useTema();
  return (
    <div role="group" aria-label="Pilih tema tampilan" className="inline-flex flex-wrap gap-1.5">
      {PILIHAN_TEMA.map((t) => {
        const aktif = tema === t;
        return (
          <button
            key={t}
            type="button"
            aria-pressed={aktif}
            onClick={() => ubahTema(t)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-[13px] transition-colors ${
              aktif
                ? "border-blue-600 bg-blue-50 font-medium text-blue-800"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <IkonTema tema={t} className="size-3.5" />
            <span>{LABEL_TEMA[t]}</span>
          </button>
        );
      })}
    </div>
  );
}
