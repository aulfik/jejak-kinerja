import React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, CircleAlert, Gauge } from "lucide-react";
import { Tag } from "@/components/notion/ui";
import type { SkorKelengkapanData } from "@/lib/kesiapan";

const WARNA_TINGKAT: Record<SkorKelengkapanData["tingkat"], "green" | "yellow" | "red"> = {
  sangat_lengkap: "green",
  cukup: "yellow",
  perlu_lengkapi: "red",
};

/** Kartu skor kelengkapan data kinerja (0 sampai 100) di Beranda beserta rincian item yang belum lengkap. */
export function KartuSkorKelengkapan({ data }: { data: SkorKelengkapanData }) {
  return (
    <section
      aria-label="Skor kelengkapan data kinerja"
      className="rounded-lg border border-slate-200 bg-white p-4 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Gauge className="size-4 text-blue-600 shrink-0" aria-hidden="true" />
            <h2 className="text-[14px] font-semibold text-slate-900">
              Skor Kelengkapan Data Kinerja
            </h2>
            <Tag color={WARNA_TINGKAT[data.tingkat]}>{data.labelTingkat}</Tag>
          </div>
          <p className="text-[12.5px] text-slate-600">
            Gabungan profil, RHK, catatan harian, bukti dukung, narasi realisasi, dan status portal pada{" "}
            {data.labelPeriode} {data.tahun}.
          </p>
        </div>

        <div className="text-right">
          <span className="text-[28px] font-bold leading-none text-slate-900 tabular-nums">
            {data.skor}
          </span>
          <span className="text-[14px] font-medium text-slate-500">/100</span>
        </div>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full transition-all ${
            data.tingkat === "sangat_lengkap"
              ? "bg-green-600"
              : data.tingkat === "cukup"
                ? "bg-amber-500"
                : "bg-red-500"
          }`}
          style={{ width: `${data.skor}%` }}
        />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {data.butir.map((b) => (
          <div
            key={b.kode}
            className="rounded-md border border-slate-200/80 bg-slate-50/70 px-2.5 py-2 space-y-1"
          >
            <div className="flex items-center justify-between gap-1 text-[11px] text-slate-600">
              <span className="truncate font-medium">{b.label}</span>
              <span className="shrink-0 font-semibold text-slate-800 tabular-nums">
                {b.skor}/{b.skorMaks}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
              <div
                className={`h-full ${
                  b.lengkap ? "bg-green-600" : b.persen >= 50 ? "bg-amber-500" : "bg-red-400"
                }`}
                style={{ width: `${b.persen}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {data.belumLengkap.length === 0 ? (
        <div className="flex items-center gap-2 rounded-md border border-green-200 bg-green-50/70 px-3 py-2 text-[12.5px] text-green-900">
          <CheckCircle2 className="size-4 shrink-0 text-green-600" aria-hidden="true" />
          <span>Seluruh data dan bukti kinerja pada periode ini sudah terbaca lengkap oleh sistem.</span>
        </div>
      ) : (
        <div className="space-y-2 border-t border-slate-100 pt-3">
          <p className="text-[12.5px] font-medium text-slate-800">
            Item yang belum lengkap ({data.belumLengkap.length})
          </p>
          <ul className="divide-y divide-slate-100 rounded-md border border-slate-200">
            {data.belumLengkap.map((item) => (
              <li
                key={item.kode}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[12.5px]"
              >
                <div className="flex min-w-0 items-start gap-2">
                  <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                  <div className="min-w-0">
                    <span className="font-medium text-slate-900">{item.label}</span>
                    <span className="ml-1.5 text-[11px] font-medium text-slate-500 tabular-nums">
                      ({item.skor}/{item.skorMaks})
                    </span>
                    <p className="text-[11.5px] text-slate-600">{item.ringkasan}</p>
                  </div>
                </div>
                <Link
                  href={item.tautan}
                  className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-blue-700 hover:underline"
                >
                  <span>{item.labelAksi}</span>
                  <ArrowRight className="size-3" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
