"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";

type Ringkas = { slug: string; judul: string; ringkasan: string; teks: string };

/** Daftar artikel dengan pencarian di judul dan isi (semua kata harus ada). */
export function CariBantuan({ artikel }: { artikel: Ringkas[] }) {
  const [cari, setCari] = useState("");
  const tampil = useMemo(() => {
    const kata = cari.toLowerCase().split(/\s+/).filter(Boolean);
    if (!kata.length) return artikel;
    return artikel.filter((a) => {
      const isi = `${a.judul} ${a.ringkasan} ${a.teks}`.toLowerCase();
      return kata.every((k) => isi.includes(k));
    });
  }, [artikel, cari]);

  return (
    <div className="mt-6 space-y-4">
      <label className="relative block">
        <span className="sr-only">Cari bantuan</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
        <input
          type="search"
          value={cari}
          onChange={(e) => setCari(e.target.value)}
          placeholder="Cari, mis. kredit, ekstensi, menunggu RHK"
          className="h-10 w-full rounded-md border border-slate-200 bg-white pl-9 pr-3 text-[14px] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
        />
      </label>
      <p className="text-[12px] text-slate-600" aria-live="polite">
        {cari.trim() ? `${tampil.length} artikel cocok` : `${artikel.length} artikel`}
      </p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {tampil.map((a) => (
          <li key={a.slug}>
            <Link href={`/bantuan/${a.slug}`} className="block h-full rounded-lg border border-slate-200 p-4 hover:border-slate-300 hover:bg-slate-50">
              <span className="block text-[15px] font-semibold text-slate-900">{a.judul}</span>
              <span className="mt-1 block text-[13px] text-slate-600">{a.ringkasan}</span>
            </Link>
          </li>
        ))}
      </ul>
      {!tampil.length && (
        <p className="text-[13px] text-slate-600">
          Tidak ada artikel yang cocok. Tanyakan langsung lewat <Link href="/kontak" className="font-medium text-blue-700 hover:underline">Kontak</Link>.
        </p>
      )}
    </div>
  );
}
