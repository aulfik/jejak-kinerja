"use client";

import React, { useEffect, useId, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Calendar, Check, ChevronDown, Loader2, Plus } from "lucide-react";
import { usePenjagaPerubahan } from "@/components/penjaga-perubahan";
import { tujuanSetelahPindahTahun } from "@/lib/tahun";
import { COOKIE_TAHUN } from "@/lib/tata-letak";

/** Simpan tahun yang dibuka di cookie lalu muat ulang data halaman dari server. */
export function usePindahTahun() {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const [sibuk, mulai] = useTransition();
  const { navigasiDenganPenjaga } = usePenjagaPerubahan({ aktif: false });

  const pindah = (tahunBaru: number) => {
    const search = typeof window !== "undefined" ? window.location.search : "";
    const { tujuan, perluReplace } = tujuanSetelahPindahTahun(pathname, search, tahunBaru);
    const urlPenjaga = `/tahun?tahun=${tahunBaru}&ke=${encodeURIComponent(tujuan)}`;

    navigasiDenganPenjaga(urlPenjaga, () => {
      const secure =
        typeof window !== "undefined" && window.location.protocol === "https:" ? "; secure" : "";
      document.cookie = `${COOKIE_TAHUN}=${tahunBaru}; path=/; max-age=31536000; samesite=lax${secure}`;
      mulai(() => {
        if (perluReplace) router.replace(tujuan);
        router.refresh();
      });
    });
  };

  return { pindah, sibuk };
}

export interface PilihTahunProps {
  tahun: number;
  pilihan: number[];
  pilihanTambahan?: number[];
  denganRencana?: number[];
  denganLog?: number[];
}

function statusTahun(
  t: number,
  setRencana: Set<number>,
  setLog: Set<number>,
): { label: string; kelas: string } {
  if (setRencana.has(t)) {
    return { label: "Aktif", kelas: "bg-blue-50 text-blue-700" };
  }
  if (setLog.has(t)) {
    return { label: "Hanya log", kelas: "bg-amber-50 text-amber-800" };
  }
  return { label: "Belum ada SKP", kelas: "bg-slate-100 text-slate-600" };
}

/** Dropdown pemilih tahun SKP di topbar (selalu interaktif termasuk saat baru ada satu tahun). */
export function PilihTahun({
  tahun,
  pilihan,
  pilihanTambahan = [],
  denganRencana = [],
  denganLog = [],
}: PilihTahunProps) {
  const { pindah, sibuk } = usePindahTahun();
  const [buka, setBuka] = useState(false);
  const wadahRef = useRef<HTMLDivElement>(null);
  const tombolRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!buka) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!wadahRef.current?.contains(e.target as Node)) setBuka(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setBuka(false);
        tombolRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [buka]);

  const setRencana = new Set(denganRencana);
  const setLog = new Set(denganLog);
  const daftarUtama = pilihan.length > 0 ? pilihan : [tahun];

  const pilih = (t: number) => {
    setBuka(false);
    if (t === tahun) return;
    pindah(t);
  };

  const renderOpsi = (t: number) => {
    const aktif = t === tahun;
    const status = statusTahun(t, setRencana, setLog);
    return (
      <button
        key={t}
        type="button"
        role="menuitemradio"
        aria-checked={aktif}
        onClick={() => pilih(t)}
        className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] transition-colors hover:bg-slate-50 ${
          aktif ? "bg-blue-50/50 font-medium text-slate-900" : "text-slate-700"
        }`}
      >
        <span className="flex size-3.5 shrink-0 items-center justify-center text-blue-600">
          {aktif && <Check className="size-3.5" aria-hidden="true" />}
        </span>
        <span className="flex-1 tabular-nums">SKP {t}</span>
        <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${status.kelas}`}>
          {status.label}
        </span>
      </button>
    );
  };

  return (
    <div ref={wadahRef} className="relative">
      <button
        ref={tombolRef}
        type="button"
        disabled={sibuk}
        aria-haspopup="menu"
        aria-expanded={buka}
        aria-controls={buka ? menuId : undefined}
        aria-label={`Pilih tahun SKP ${tahun}`}
        title="Ganti tahun SKP"
        onClick={() => setBuka((v) => !v)}
        className="inline-flex h-7 items-center gap-1 rounded-sm border border-slate-200/80 bg-white px-2 text-[13px] font-medium text-slate-700 transition-colors hover:bg-default/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 disabled:opacity-50"
      >
        {sibuk ? (
          <Loader2 className="size-3.5 animate-spin text-slate-500" aria-hidden="true" />
        ) : (
          <Calendar className="size-3.5 text-slate-500" aria-hidden="true" />
        )}
        <span>
          <span className="hidden sm:inline">SKP </span>
          <span className="tabular-nums">{tahun}</span>
        </span>
        <ChevronDown
          className={`size-3 text-slate-400 transition-transform ${buka ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {buka && (
        <div
          id={menuId}
          role="menu"
          aria-label="Daftar tahun SKP"
          className="fixed inset-x-3 top-[52px] z-50 max-h-[calc(100dvh-64px)] overflow-y-auto rounded-lg border border-slate-200 bg-white py-1.5 shadow-md sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-1 sm:max-h-[70vh] sm:w-60"
        >
          <div className="px-3 pb-1 text-[11px] font-medium text-slate-600">Tahun SKP</div>
          {daftarUtama.map(renderOpsi)}

          {pilihanTambahan.length > 0 && (
            <>
              <div className="my-1 border-t border-slate-100" />
              <div className="px-3 pb-1 pt-0.5 text-[11px] font-medium text-slate-600">
                Buka tahun lain
              </div>
              {pilihanTambahan.map(renderOpsi)}
            </>
          )}

          <div className="my-1 border-t border-slate-100" />
          <Link
            href="/rencana/impor"
            role="menuitem"
            onClick={() => setBuka(false)}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-[13px] font-medium text-blue-700 transition-colors hover:bg-blue-50/60"
          >
            <Plus className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Impor SKP tahun lain</span>
          </Link>
        </div>
      )}
    </div>
  );
}

/** Tombol pindah ke tahun lain (mis. dari layar "Rencana SKP belum ada"). */
export function TombolTahun({ tahun, children }: { tahun: number; children: React.ReactNode }) {
  const { pindah, sibuk } = usePindahTahun();
  return (
    <button
      type="button"
      onClick={() => pindah(tahun)}
      disabled={sibuk}
      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-[13px] text-slate-700 hover:bg-slate-50 disabled:opacity-50"
    >
      {children}
    </button>
  );
}
