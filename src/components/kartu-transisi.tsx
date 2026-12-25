import Link from "next/link";
import { CheckCircle2, Circle, ArrowRight } from "lucide-react";
import type { KartuTransisi as Kartu, LangkahTransisi, MasaTransisi } from "@/lib/transisi";

/** Daftar langkah pergantian tahun SKP di Beranda (Desember–Februari). */
export function KartuTransisi({ kartu }: { kartu: Kartu & { masa: MasaTransisi } }) {
  const { lama, baru } = kartu.masa;
  return (
    <section aria-label="Pergantian tahun SKP" className="grid gap-3 md:grid-cols-2">
      <Kelompok judul={`Mulai SKP ${baru}`} langkah={kartu.mulai} />
      <Kelompok judul={`Tutup SKP ${lama}`} langkah={kartu.tutup} />
    </section>
  );
}

function Kelompok({ judul, langkah }: { judul: string; langkah: LangkahTransisi[] }) {
  const selesai = langkah.filter((l) => l.selesai === true).length;
  const berstatus = langkah.filter((l) => l.selesai !== null).length;
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3.5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[14px] font-semibold text-slate-800">{judul}</h2>
        <span className="text-[12px] text-slate-600 tabular-nums">
          {selesai}/{berstatus} selesai
        </span>
      </div>
      <ol className="mt-2 space-y-2.5">
        {langkah.map((l) => (
          <li key={l.kunci} className="flex gap-2.5">
            {l.selesai ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-green-600" aria-label="Selesai" />
            ) : (
              <Circle
                className={`mt-0.5 size-4 shrink-0 ${l.selesai === null ? "text-slate-300" : "text-slate-400"}`}
                aria-label={l.selesai === null ? "Opsional" : "Belum"}
              />
            )}
            <div className="min-w-0">
              <p className={`text-[13px] font-medium ${l.selesai ? "text-slate-600" : "text-slate-800"}`}>{l.judul}</p>
              <p className="text-[12px] text-slate-600">{l.keterangan}</p>
              {l.tautan &&
                (/^\/tahun\b/.test(l.tautan) ? (
                  <form method="post" action={l.tautan} className="inline">
                    <button
                      type="submit"
                      className="mt-0.5 inline-flex items-center gap-1 text-[12px] font-medium text-blue-700 hover:underline"
                    >
                      {l.label} <ArrowRight className="size-3" />
                    </button>
                  </form>
                ) : /^\/api\b/.test(l.tautan) ? (
                  <a href={l.tautan} className="mt-0.5 inline-flex items-center gap-1 text-[12px] font-medium text-blue-700 hover:underline">
                    {l.label} <ArrowRight className="size-3" />
                  </a>
                ) : (
                  <Link href={l.tautan} className="mt-0.5 inline-flex items-center gap-1 text-[12px] font-medium text-blue-700 hover:underline">
                    {l.label} <ArrowRight className="size-3" />
                  </Link>
                ))}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
