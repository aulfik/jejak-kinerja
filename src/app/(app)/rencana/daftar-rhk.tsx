"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Search } from "lucide-react";
import { Tag, inputClass } from "@/components/notion/ui";
import { IsianFolder } from "@/components/isian-folder";
import { adalahPotonganJudul, judulTampilRhk, saringRhk, type FilterJenisRhk } from "@/lib/rencana";

import type { IndikatorTerstrukturRhk } from "@/lib/data";

export interface ItemRhkDaftar {
  id: string;
  code: string;
  jenis: string;
  title: string;
  short_title?: string | null;
  rhk_pimpinan?: string | null;
  indikator?: string[] | null;
  indikator_terstruktur?: IndikatorTerstrukturRhk[];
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
  const router = useRouter();
  const [cari, setCari] = useState(cariAwal);
  const [jenis, setJenis] = useState<FilterJenisRhk>(jenisAwal);
  const [judulLokal, setJudulLokal] = useState<Record<string, string>>({});
  const [editId, setEditId] = useState<string | null>(null);
  const [nilaiJudul, setNilaiJudul] = useState("");
  const [menyimpanJudul, setMenyimpanJudul] = useState(false);
  const [galatJudul, setGalatJudul] = useState<string | null>(null);

  const daftarDenganLokal = useMemo(
    () =>
      daftarRhk.map((r) =>
        judulLokal[r.id] !== undefined ? { ...r, short_title: judulLokal[r.id] } : r,
      ),
    [daftarRhk, judulLokal],
  );

  const hitungan = useMemo(() => {
    const utama = daftarDenganLokal.filter((r) => (r.jenis ?? "").toLowerCase() === "utama").length;
    const tambahan = daftarDenganLokal.filter((r) => (r.jenis ?? "").toLowerCase() === "tambahan").length;
    return { semua: daftarDenganLokal.length, Utama: utama, Tambahan: tambahan };
  }, [daftarDenganLokal]);

  const tampil = useMemo(() => saringRhk(daftarDenganLokal, cari, jenis), [daftarDenganLokal, cari, jenis]);

  function mulaiEditJudul(r: ItemRhkDaftar) {
    setEditId(r.id);
    setNilaiJudul(adalahPotonganJudul(r.title, r.short_title) ? "" : (r.short_title ?? ""));
    setGalatJudul(null);
  }

  function batalEditJudul() {
    setEditId(null);
    setNilaiJudul("");
    setGalatJudul(null);
  }

  async function simpanJudulSingkat(e: React.FormEvent, rId: string) {
    e.preventDefault();
    const bersih = nilaiJudul.replace(/\s+/g, " ").trim();
    if (!bersih) {
      setGalatJudul("Judul singkat wajib diisi.");
      return;
    }
    setMenyimpanJudul(true);
    setGalatJudul(null);
    try {
      const res = await fetch(`/api/rhk/${rId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shortTitle: bersih }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGalatJudul(data.galat ?? "Gagal menyimpan judul singkat.");
        return;
      }
      const tersimpan = (data.shortTitle as string | undefined) ?? bersih;
      setJudulLokal((prev) => ({ ...prev, [rId]: tersimpan }));
      setEditId(null);
      setNilaiJudul("");
      router.refresh();
    } catch {
      setGalatJudul("Koneksi terputus. Coba lagi.");
    } finally {
      setMenyimpanJudul(false);
    }
  }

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
          {tampil.map((r) => {
            const { utama, subjudul } = judulTampilRhk(r.title, r.short_title);
            const sedangEdit = editId === r.id;
            return (
              <div
                key={r.id}
                className="rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-2">
                    <Tag color={r.jenis === "Tambahan" ? "orange" : "default"}>{r.code}</Tag>
                    <span className="font-semibold text-[14px] leading-snug text-slate-800">{utama}</span>
                  </div>
                  {!sedangEdit && (
                    <button
                      type="button"
                      onClick={() => mulaiEditJudul(r)}
                      aria-label={`Ubah judul singkat ${r.code}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded border border-slate-200 px-2 py-0.5 text-[11.5px] text-slate-600 hover:bg-slate-50"
                    >
                      <Pencil className="size-3" aria-hidden />
                      <span>{subjudul ? "Ubah judul singkat" : "Buat judul singkat"}</span>
                    </button>
                  )}
                </div>

                {sedangEdit && (
                  <form onSubmit={(e) => simpanJudulSingkat(e, r.id)} className="mt-2 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={nilaiJudul}
                        maxLength={100}
                        onChange={(e) => setNilaiJudul(e.target.value)}
                        placeholder="Judul singkat, mis. Pembelajaran Mata Kuliah"
                        aria-label={`Judul singkat ${r.code}`}
                        disabled={menyimpanJudul}
                        className={`${inputClass} h-8 max-w-md flex-1 text-[13px]`}
                        autoFocus
                      />
                      <button
                        type="submit"
                        disabled={menyimpanJudul}
                        className="rounded bg-blue-600 px-2.5 py-1 text-[12px] font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        {menyimpanJudul ? "Menyimpan…" : "Simpan"}
                      </button>
                      <button
                        type="button"
                        onClick={batalEditJudul}
                        disabled={menyimpanJudul}
                        className="rounded border border-slate-200 px-2.5 py-1 text-[12px] text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Batal
                      </button>
                    </div>
                    {galatJudul && <p className="text-[12px] text-red-600">{galatJudul}</p>}
                  </form>
                )}

                {subjudul && <p className="mt-1 text-[13px] text-slate-700">{subjudul}</p>}

                {r.rhk_pimpinan && (
                  <p className="mt-1.5 rounded bg-slate-50 px-2.5 py-1 text-[12px] text-slate-600">
                    <span className="font-medium text-slate-700">RHK Pimpinan:</span> {r.rhk_pimpinan}
                  </p>
                )}

                {r.indikator_terstruktur && r.indikator_terstruktur.length > 0 ? (
                  <div className="mt-2 space-y-1.5">
                    <p className="text-[11px] font-medium text-slate-500">Output / Indikator SKP:</p>
                    <ul className="space-y-1">
                      {r.indikator_terstruktur.map((ind, idx) => {
                        const labelTarget =
                          ind.targetTeks?.trim() ||
                          (ind.target && ind.target.nilai != null
                            ? `${ind.target.operator === "=" ? "" : `${ind.target.operator ?? ""} `}${ind.target.nilai} ${ind.target.satuan ?? ""}${ind.target.per ? `/${ind.target.per}` : ""}`.trim()
                            : null);
                        return (
                          <li
                            key={`${r.id}-ind-${idx}`}
                            className="flex flex-wrap items-baseline gap-1.5 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[12px] text-slate-700"
                          >
                            {ind.aspek && ind.aspek.length > 0 && (
                              <span className="rounded bg-white px-1.5 py-0.5 text-[10.5px] font-medium uppercase tracking-wide text-slate-600 border border-slate-200">
                                {ind.aspek.join(", ")}
                              </span>
                            )}
                            <span>{ind.teks}</span>
                            {labelTarget && (
                              <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[11px] font-medium text-teal-800">
                                Target: {labelTarget}
                              </span>
                            )}
                            {ind.perspektif && (
                              <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[11px] text-blue-700">
                                {ind.perspektif}
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : (
                  r.indikator &&
                  r.indikator.length > 0 && (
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
                  )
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
            );
          })}
        </div>
      )}
    </>
  );
}
