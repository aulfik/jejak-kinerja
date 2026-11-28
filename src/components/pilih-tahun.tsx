"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { COOKIE_TAHUN } from "@/lib/tata-letak";

/** Simpan tahun yang dibuka di cookie lalu muat ulang data halaman dari server. */
export function usePindahTahun() {
  const router = useRouter();
  const [sibuk, mulai] = useTransition();
  const pindah = (tahun: number) => {
    document.cookie = `${COOKIE_TAHUN}=${tahun}; path=/; max-age=31536000; samesite=lax`;
    mulai(() => router.refresh());
  };
  return { pindah, sibuk };
}

/** Pemilih tahun SKP di topbar. */
export function PilihTahun({ tahun, pilihan }: { tahun: number; pilihan: number[] }) {
  const { pindah, sibuk } = usePindahTahun();
  if (pilihan.length < 2) {
    return <span className="hidden px-2 text-[13px] text-slate-500 lg:inline">SKP {tahun}</span>;
  }
  return (
    <select
      value={tahun}
      onChange={(e) => pindah(Number(e.target.value))}
      disabled={sibuk}
      aria-label="Tahun SKP yang dibuka"
      title="Ganti tahun SKP"
      className="h-7 rounded-sm border-0 bg-transparent px-1.5 text-[13px] text-slate-600 hover:bg-default/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 disabled:opacity-50"
    >
      {pilihan.map((t) => (
        <option key={t} value={t}>
          SKP {t}
        </option>
      ))}
    </select>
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
