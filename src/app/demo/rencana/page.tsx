"use client";

import React, { useMemo, useState } from "react";
import { Search, Upload, Sparkles } from "lucide-react";
import { Button, PageHeader, Tag, inputClass } from "@/components/notion/ui";
import { useDemo } from "@/components/demo/demo-provider";
import { TAHUN_DEMO } from "@/lib/demo-data";
import { saringRhk, type FilterJenisRhk } from "@/lib/rencana";

const PILIHAN_JENIS: { id: FilterJenisRhk; label: string }[] = [
  { id: "semua", label: "Semua" },
  { id: "Utama", label: "Utama" },
  { id: "Tambahan", label: "Tambahan" },
];

export default function HalamanRencanaDemo() {
  const { dataset, tampilkanBatasan } = useDemo();
  const [cari, setCari] = useState("");
  const [jenis, setJenis] = useState<FilterJenisRhk>("semua");

  const hitungan = useMemo(() => {
    const utama = dataset.rhk.filter((r) => r.jenis === "Utama").length;
    const tambahan = dataset.rhk.filter((r) => r.jenis === "Tambahan").length;
    return { semua: dataset.rhk.length, Utama: utama, Tambahan: tambahan };
  }, [dataset.rhk]);

  const tampil = useMemo(() => saringRhk(dataset.rhk, cari, jenis), [dataset.rhk, cari, jenis]);

  return (
    <div className="space-y-5">
      <PageHeader
        icon="🎯"
        title={`Rencana SKP ${TAHUN_DEMO} (Demo)`}
        description="Daftar RHK Utama dan Tambahan beserta indikator keberhasilan yang menjadi acuan AI."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="hint"
              size="sm"
              onClick={() =>
                tampilkanBatasan(
                  "Revisi Rencana SKP lewat chat tersedia di akun penuh",
                  "Di akun terdaftar, Anda dapat mengobrol untuk menambah RHK baru, mengubah target, atau memindahkan log ke versi SKP terbaru.",
                )
              }
            >
              <Sparkles className="size-3.5" />
              <span>Revisi SKP (AI)</span>
            </Button>
            <Button
              variant="blue"
              size="sm"
              onClick={() =>
                tampilkanBatasan(
                  "Impor PDF Rencana SKP tersedia di akun penuh",
                  "Unggah PDF Rencana SKP resmi dari e-Kinerja atau tempel teksnya saat mendaftar gratis dengan 100 kredit awal.",
                )
              }
            >
              <Upload className="size-3.5" />
              <span>Impor Rencana PDF</span>
            </Button>
          </div>
        }
      />

      <div data-tur-demo="daftar-rhk" className="space-y-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-slate-400" />
            <input
              type="search"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari kode, judul RHK, atau indikator…"
              className={`${inputClass} pl-8`}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PILIHAN_JENIS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setJenis(p.id)}
                className={`rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors ${
                  jenis === p.id
                    ? "bg-blue-600 text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {p.label} ({hitungan[p.id]})
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {tampil.length === 0 ? (
            <p className="rounded-lg border border-slate-200 bg-white p-6 text-center text-[13px] text-slate-500">
              Tidak ada RHK yang cocok dengan pencarian Anda.
            </p>
          ) : (
            tampil.map((r) => (
              <div key={r.id} className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag color={r.jenis === "Tambahan" ? "orange" : "default"}>{r.code}</Tag>
                    <Tag color={r.jenis === "Tambahan" ? "yellow" : "blue"}>{r.jenis}</Tag>
                    <h2 className="text-[14.5px] font-semibold text-slate-900">{r.short_title}</h2>
                  </div>
                  <span className="text-[12px] font-medium text-slate-600">
                    Target: {r.target_deskripsi || "-"} · Satuan: {r.default_satuan || "Kegiatan"}
                  </span>
                </div>

                <p className="text-[13px] leading-relaxed text-slate-700">{r.title}</p>

                {r.indikator.length > 0 && (
                  <div className="rounded-md bg-slate-50 p-3">
                    <p className="text-[11.5px] font-semibold uppercase tracking-wider text-slate-500">
                      Indikator Keberhasilan
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[12.5px] text-slate-700">
                      {r.indikator.map((ind) => (
                        <li key={ind}>{ind}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {r.penugasan_dari.length > 0 && (
                  <p className="text-[11.5px] text-slate-500">Penugasan dari: {r.penugasan_dari.join(", ")}</p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
