"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Tag, inputClass } from "@/components/notion/ui";
import { IsianFolder } from "@/components/isian-folder";
import { saringRhk, type FilterJenisRhk } from "@/lib/rencana";

export interface ItemRhkDaftar {
  id: string;
  code: string;
  jenis: string;
  title: string;
  short_title?: string | null;
  indikator?: string[] | null;
  target_deskripsi?: string | null;
  default_satuan?: string | null;
  penugasan_dari?: string[] | null;
  link_bukti?: string | null;
}

const PILIHAN_JENIS: { id: FilterJenisRhk; label: string }[] = [
  { id: "semua", label: "Semua" },
  { id: "Utama", label: "Utama" },
  { id: "Tambahan", label: "Tambahan" },
];

function sinkronUrlRencana(cari: string, jenis: FilterJenisRhk) {
  const q = new URLSearchParams(window.location.search);
  q.delete("tampilan");
  if (cari.trim()) q.set("cari", cari.trim());
  else q.delete("cari");
  if (jenis !== "semua") q.set("jenis", jenis);
  else q.delete("jenis");
  const query = q.toString();
  window.history.replaceState(null, "", query ? `${window.location.pathname}?${query}` : window.location.pathname);
}

/** Daftar RHK dengan pencarian & filter Semua/Utama/Tambahan instan di sisi klien. */
export function DaftarRhk({
  daftarRhk,
  cariAwal = "",
  jenisAwal = "semua",
}: {
  daftarRhk: ItemRhkDaftar[];
  cariAwal?: string;
  jenisAwal?: FilterJenisRhk;
}) {
  const [cari, setCari] = useState(cariAwal);
  const [jenis, setJenis] = useState<FilterJenisRhk>(jenisAwal);

  const hitungan = useMemo(() => {
    const utama = daftarRhk.filter((r) => (r.jenis ?? "").toLowerCase() === "utama").length;
    const tambahan = daftarRhk.filter((r) => (r.jenis ?? "").toLowerCase() === "tambahan").length;
    return { semua: daftarRhk.length, Utama: utama, Tambahan: tambahan };
  }, [daftarRhk]);

  const tampil = useMemo(() => saringRhk(daftarRhk, cari, jenis), [daftarRhk, cari, jenis]);

  function ubahCari(nilai: string) {
    setCari(nilai);
    sinkronUrlRencana(nilai, jenis);
  }

  function ubahJenis(baru: FilterJenisRhk) {
    setJenis(baru);
    sinkronUrlRencana(cari, baru);
  }

  function reset() {
    setCari("");
    setJenis("semua");
    sinkronUrlRencana("", "semua");
  }

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1" role="search">
          <Search className="pointer-events-none absolute left-2.5 top-2 size-4 text-slate-400" />
          <input
            type="search"
            value={cari}
            onChange={(e) => ubahCari(e.target.value)}
            placeholder="Cari kode, judul, atau target RHK…"
            aria-label="Cari RHK"
            className={`${inputClass} h-8 pl-8 text-[13px]`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[13px]" role="group" aria-label="Filter jenis RHK">
          {PILIHAN_JENIS.map((p) => {
            const aktif = jenis === p.id;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={aktif}
                onClick={() => ubahJenis(p.id)}
                className={`rounded-full px-3 py-1 transition-colors ${
                  aktif
                    ? "bg-blue-600 font-medium text-white shadow-2xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {p.label} ({hitungan[p.id]})
              </button>
            );
          })}
        </div>
      </div>

      {(cari.trim() || jenis !== "semua") && (
        <p className="-mt-3 px-1 text-[13px] text-slate-500">
          Menampilkan <strong className="text-slate-800">{tampil.length}</strong> dari {daftarRhk.length} RHK
          {cari.trim() ? <> untuk &ldquo;{cari.trim()}&rdquo;</> : null}.{" "}
          <button type="button" onClick={reset} className="text-blue-600 hover:underline">
            Hapus filter
          </button>
        </p>
      )}

      {tampil.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-[13px] text-slate-600">
          Tidak ada RHK yang cocok dengan saringan saat ini.{" "}
          <button type="button" onClick={reset} className="font-medium text-blue-600 hover:underline">
            Tampilkan semua RHK
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {tampil.map((r) => (
            <div
              key={r.id}
              className="rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
            >
              <div className="flex flex-wrap items-baseline gap-2">
                <Tag color={r.jenis === "Tambahan" ? "orange" : "default"}>{r.code}</Tag>
                <span className="font-semibold text-[14px] text-slate-800">{r.short_title || r.title}</span>
              </div>

              {r.title && r.title !== r.short_title && <p className="mt-1 text-[13px] text-slate-700">{r.title}</p>}

              {r.indikator && r.indikator.length > 0 && (
                <div className="mt-2 space-y-1">
                  <p className="text-[11px] font-medium text-slate-500">Output / Indikator SKP:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {r.indikator.map((ind, idx) => (
                      <span
                        key={`${r.id}-ind-${idx}`}
                        className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[12px] text-slate-700"
                      >
                        {ind}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {r.target_deskripsi && (
                <p className="mt-1.5 text-[12px] leading-relaxed text-slate-500">Target: {r.target_deskripsi}</p>
              )}

              {r.default_satuan && <p className="mt-1 text-[11px] text-slate-500">Satuan bawaan: {r.default_satuan}</p>}

              <div className="mt-2.5 border-t border-slate-100 pt-2.5">
                <IsianFolder
                  awal={r.link_bukti ?? null}
                  endpoint={`/api/rhk/${r.id}`}
                  kunci="linkBukti"
                  label={`Folder bukti ${r.code}`}
                  petunjukKosong="Belum ada folder bukti. Log tanpa tautan akan memakai folder utama."
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
