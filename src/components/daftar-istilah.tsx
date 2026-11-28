"use client";

import { useMemo, useState } from "react";
import { BookOpen, Search, X } from "lucide-react";
import { Pill, Tag, inputClass } from "@/components/notion/ui";
import {
  KATEGORI_ISTILAH,
  LABEL_KATEGORI_ISTILAH,
  WARNA_KATEGORI_ISTILAH,
  saringIstilah,
  type IstilahKinerja,
  type KategoriIstilah,
} from "@/lib/istilah";

export function DaftarIstilah({ daftar }: { daftar: IstilahKinerja[] }) {
  const [kataKunci, setKataKunci] = useState("");
  const [kategori, setKategori] = useState<"semua" | KategoriIstilah>("semua");

  const hasil = useMemo(() => saringIstilah(daftar, { kataKunci, kategori }), [daftar, kataKunci, kategori]);

  return (
    <div className="space-y-5">
      <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
          <input
            type="search"
            value={kataKunci}
            onChange={(e) => setKataKunci(e.target.value)}
            placeholder="Cari istilah, mis. RHK, triwulan, bukti dukung, bahasa hasil…"
            aria-label="Cari istilah kinerja"
            className={`${inputClass} pl-9 pr-9 bg-white`}
          />
          {kataKunci && (
            <button
              type="button"
              onClick={() => setKataKunci("")}
              aria-label="Hapus pencarian"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <div role="group" aria-label="Filter kategori istilah" className="flex flex-wrap gap-1.5">
          {KATEGORI_ISTILAH.map((k) => (
            <Pill key={k.id} active={kategori === k.id} onClick={() => setKategori(k.id)}>
              {k.label}
            </Pill>
          ))}
        </div>
      </div>

      <p aria-live="polite" className="text-[13px] text-slate-600">
        Menampilkan <strong className="text-slate-900 tabular-nums">{hasil.length}</strong> dari {daftar.length} istilah.
      </p>

      {hasil.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-6 text-center space-y-3">
          <BookOpen className="mx-auto size-7 text-slate-400" aria-hidden="true" />
          <p className="text-[14px] font-medium text-slate-800">Tidak ada istilah yang cocok.</p>
          <p className="text-[13px] text-slate-600">Coba kata kunci lain atau pilih kategori Semua.</p>
          <button
            type="button"
            onClick={() => {
              setKataKunci("");
              setKategori("semua");
            }}
            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
          >
            Tampilkan semua istilah
          </button>
        </div>
      ) : (
        <dl className="space-y-3">
          {hasil.map((item) => (
            <div key={item.id} id={item.id} className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
              <dt className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[16px] font-semibold text-slate-900">{item.istilah}</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Tag color={WARNA_KATEGORI_ISTILAH[item.kategori]}>{LABEL_KATEGORI_ISTILAH[item.kategori]}</Tag>
                  {item.rujukan && <Tag color="default">{item.rujukan}</Tag>}
                </div>
              </dt>
              <dd className="space-y-2">
                <p className="text-[14px] font-medium text-slate-800">{item.ringkas}</p>
                <p className="text-[13px] leading-relaxed text-slate-600">{item.penjelasan}</p>
                <p className="rounded-md border border-slate-200/80 bg-slate-50 px-3 py-2 text-[12px] leading-relaxed text-slate-700">
                  <strong className="text-slate-800">Contoh:</strong> {item.contoh}
                </p>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
