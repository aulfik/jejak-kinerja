"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Activity, ArrowRight, Sparkles } from "lucide-react";
import { Tag } from "@/components/notion/ui";
import type { RingkasanCerminKinerja, StatusCerminRhk } from "@/lib/cermin-kinerja";

type FilterCermin = "semua" | "sibuk_belum_berdampak" | "utama_kurang_energi";

const WARNA_STATUS: Record<StatusCerminRhk, "yellow" | "green" | "red" | "gray"> = {
  sibuk_belum_berdampak: "yellow",
  seimbang: "green",
  utama_kurang_energi: "red",
  belum_aktif: "gray",
};

/** Widget Cermin Kinerja mingguan & periodik: membandingkan energi aktivitas vs dampak terukur per RHK. */
export function PanelCerminKinerja({ ringkasan }: { ringkasan: RingkasanCerminKinerja }) {
  const [filter, setFilter] = useState<FilterCermin>("semua");

  const daftarTampil = ringkasan.daftarRhk.filter((r) => {
    if (filter === "sibuk_belum_berdampak") return r.status === "sibuk_belum_berdampak";
    if (filter === "utama_kurang_energi") return r.status === "utama_kurang_energi";
    return true;
  });

  return (
    <section
      aria-label="Cermin kinerja mingguan dan periodik"
      className="rounded-lg border border-slate-200 bg-white p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Activity className="size-4 text-blue-600 shrink-0" aria-hidden="true" />
            <h2 className="text-[15px] font-semibold text-slate-900">
              Cermin Kinerja · {ringkasan.labelPeriode} {ringkasan.tahun}
            </h2>
            {ringkasan.jumlahSibukBelumBerdampak > 0 && (
              <Tag color="yellow">{ringkasan.jumlahSibukBelumBerdampak} sibuk belum utuh</Tag>
            )}
            {ringkasan.jumlahUtamaKurangEnergi > 0 && (
              <Tag color="red">{ringkasan.jumlahUtamaKurangEnergi} Utama kosong</Tag>
            )}
          </div>
          <p className="text-[12.5px] text-slate-600">{ringkasan.sorotanUtama}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-700 tabular-nums">
            <strong className="text-slate-900">{ringkasan.totalLogPeriode}</strong> log periode
          </span>
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-700 tabular-nums">
            <strong className="text-slate-900">{ringkasan.totalLogMingguIni}</strong> minggu ini
          </span>
          {ringkasan.kreditAiPeriode !== null && (
            <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-700 tabular-nums">
              <Sparkles className="size-3 text-blue-600" aria-hidden="true" />
              <strong className="text-slate-900">{ringkasan.kreditAiPeriode}</strong> kredit AI
              {ringkasan.jumlahPanggilanAi > 0 ? ` (${ringkasan.jumlahPanggilanAi}x)` : ""}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
        <button
          type="button"
          onClick={() => setFilter("semua")}
          className={`rounded-full px-2.5 py-1 transition-colors ${
            filter === "semua" ? "bg-blue-50 font-medium text-blue-800" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          Semua RHK ({ringkasan.daftarRhk.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter("sibuk_belum_berdampak")}
          className={`rounded-full px-2.5 py-1 transition-colors ${
            filter === "sibuk_belum_berdampak"
              ? "bg-amber-50 font-medium text-amber-900"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          Sibuk belum utuh ({ringkasan.jumlahSibukBelumBerdampak})
        </button>
        <button
          type="button"
          onClick={() => setFilter("utama_kurang_energi")}
          className={`rounded-full px-2.5 py-1 transition-colors ${
            filter === "utama_kurang_energi"
              ? "bg-red-50 font-medium text-red-800"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          Utama belum tersentuh ({ringkasan.jumlahUtamaKurangEnergi})
        </button>
      </div>

      {daftarTampil.length === 0 ? (
        <p className="rounded-md border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-[12.5px] text-slate-600">
          Tidak ada RHK pada kategori filter ini.
        </p>
      ) : (
        <div className="space-y-2.5">
          {daftarTampil.map((item) => (
            <div
              key={item.rhkId}
              className="rounded-md border border-slate-200/90 bg-slate-50/40 p-3 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <Tag color={item.jenis === "Utama" ? "green" : "orange"}>{item.code}</Tag>
                  <span className="font-medium text-[13px] text-slate-900">{item.shortTitle}</span>
                  <Tag color={WARNA_STATUS[item.status]}>{item.labelStatus}</Tag>
                </div>

                <Link
                  href={item.tautanAksi}
                  className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-blue-700 hover:underline"
                >
                  <span>{item.labelAksi}</span>
                  <ArrowRight className="size-3" aria-hidden="true" />
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-[11.5px]">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Energi aktivitas</span>
                    <span className="font-medium text-slate-800 tabular-nums">
                      {item.jumlahLog} log ({item.porsiEnergiPersen}%) · {item.jumlahHariAktif} hari ·{" "}
                      {item.jumlahLogMingguIni} minggu ini
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full bg-blue-600 transition-all"
                      style={{ width: `${item.porsiEnergiPersen}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Dampak terukur (narasi, bukti, portal)</span>
                    <span className="font-medium text-slate-800 tabular-nums">
                      {item.skorDampak}/100 · {item.narasiTersimpan ? "Narasi ✓" : "Narasi belum"} · Bukti{" "}
                      {item.persenBuktiLengkap}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full transition-all ${
                        item.skorDampak >= 80
                          ? "bg-green-600"
                          : item.skorDampak >= 45
                            ? "bg-amber-500"
                            : "bg-red-400"
                      }`}
                      style={{ width: `${item.skorDampak}%` }}
                    />
                  </div>
                </div>
              </div>

              <p className="text-[11.5px] text-slate-600">{item.catatan}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
