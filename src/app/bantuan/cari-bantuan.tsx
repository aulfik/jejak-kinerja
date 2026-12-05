"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { KATEGORI_BANTUAN, type KategoriBantuan } from "@/lib/bantuan-kategori";

type Ringkas = {
  slug: string;
  judul: string;
  ringkasan: string;
  kategori: KategoriBantuan;
  teks: string;
};

/** Daftar artikel dengan pencarian dan filter kategori di judul dan isi (semua kata harus ada). */
export function CariBantuan({ artikel }: { artikel: Ringkas[] }) {
  const [cari, setCari] = useState("");
  const [kategori, setKategori] = useState<"semua" | KategoriBantuan>("semua");

  const hitungan = useMemo(() => {
    const hitung: Record<"semua" | KategoriBantuan, number> = {
      semua: artikel.length,
      mulai: 0,
      log: 0,
      ekstensi: 0,
      akun: 0,
    };
    for (const a of artikel) {
      hitung[a.kategori] += 1;
    }
    return hitung;
  }, [artikel]);

  const tampil = useMemo(() => {
    const kata = cari.toLowerCase().split(/\s+/).filter(Boolean);
    return artikel.filter((a) => {
      if (kategori !== "semua" && a.kategori !== kategori) return false;
      if (!kata.length) return true;
      const isi = `${a.judul} ${a.ringkasan} ${a.teks}`.toLowerCase();
      return kata.every((k) => isi.includes(k));
    });
  }, [artikel, cari, kategori]);

  return (
    <div className="mt-6 space-y-4">
      <label className="relative block">
        <span className="sr-only">Cari bantuan</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
        <input
          type="search"
          value={cari}
          onChange={(e) => setCari(e.target.value)}
          placeholder="Cari, mis. kredit, ekstensi, pohon kinerja, BYOK, atau menunggu RHK"
          className="h-10 w-full rounded-md border border-slate-200 bg-white pl-9 pr-3 text-[14px] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
        />
      </label>

      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter kategori bantuan">
        {KATEGORI_BANTUAN.map((k) => {
          const aktif = kategori === k.id;
          return (
            <button
              key={k.id}
              type="button"
              aria-pressed={aktif}
              onClick={() => setKategori(k.id)}
              className={`rounded-full px-3 py-1 text-[13px] transition-colors ${
                aktif
                  ? "bg-blue-600 font-medium text-white shadow-2xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {k.label} ({hitungan[k.id]})
            </button>
          );
        })}
      </div>

      <p className="text-[12px] text-slate-600" aria-live="polite">
        {cari.trim() || kategori !== "semua" ? `${tampil.length} artikel cocok` : `${artikel.length} artikel`}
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
          Tidak ada artikel yang cocok.{" "}
          {kategori !== "semua" && (
            <button
              type="button"
              onClick={() => setKategori("semua")}
              className="font-medium text-blue-700 hover:underline"
            >
              Tampilkan semua kategori
            </button>
          )}{" "}
          Atau tanyakan langsung lewat{" "}
          <Link href="/kontak" className="font-medium text-blue-700 hover:underline">
            Kontak
          </Link>
          .
        </p>
      )}
    </div>
  );
}
