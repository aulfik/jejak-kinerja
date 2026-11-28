"use client";

import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import type { LangkahMulai } from "@/lib/onboarding";
import { useOnboarding } from "@/components/onboarding";

/** Daftar periksa "Mulai memakai" di Beranda; progres dihitung server dari data pengguna. */
export function DaftarMulai({ langkah }: { langkah: LangkahMulai[] }) {
  const { sudah, tandai } = useOnboarding();
  if (sudah("daftar_tutup")) return null;
  const selesai = langkah.filter((l) => l.selesai).length;
  const berikut = langkah.find((l) => !l.selesai);
  return (
    <section aria-labelledby="judul-mulai" className="rounded-lg border border-blue-200 bg-white p-4">
      <div className="flex flex-wrap items-baseline gap-2">
        <h2 id="judul-mulai" className="mr-auto text-[15px] font-semibold text-slate-900">
          Mulai memakai Jejak Kinerja
        </h2>
        <span className="text-[12px] tabular-nums text-slate-600">
          {selesai}/{langkah.length} selesai
        </span>
        <button type="button" onClick={() => tandai("daftar_tutup")} className="text-[12px] font-medium text-slate-600 hover:text-slate-900">
          Sembunyikan
        </button>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
        <div className="h-full rounded-full bg-blue-600" style={{ width: `${(selesai / langkah.length) * 100}%` }} />
      </div>
      <ol className="mt-3 grid gap-2 sm:grid-cols-2">
        {langkah.map((l) => (
          <li key={l.kunci} className={`flex gap-2.5 rounded-md p-2 ${l === berikut ? "bg-blue-50" : ""}`}>
            {l.selesai ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-green-600" aria-label="Selesai" />
            ) : (
              <Circle className="mt-0.5 size-4 shrink-0 text-slate-500" aria-label="Belum" />
            )}
            <div className="min-w-0">
              <p className={`text-[13px] font-medium ${l.selesai ? "text-slate-600 line-through decoration-slate-400" : "text-slate-900"}`}>{l.judul}</p>
              {!l.selesai && (
                <>
                  <p className="text-[12px] text-slate-600">{l.keterangan}</p>
                  <Link href={l.tautan} className="text-[12px] font-medium text-blue-700 hover:underline">
                    {l.label} →
                  </Link>
                </>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
