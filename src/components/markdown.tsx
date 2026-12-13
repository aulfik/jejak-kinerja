import Link from "next/link";
import { BlokKodeSalin } from "@/components/blok-kode-salin";
import type { Blok, Inline } from "@/lib/markdown";

function Isi({ v }: { v: Inline[] }) {
  return (
    <>
      {v.map((x, i) =>
        x.t === "teks" ? (
          x.v
        ) : x.t === "tebal" ? (
          <strong key={i} className="font-semibold text-slate-900">
            <Isi v={x.v} />
          </strong>
        ) : x.t === "miring" ? (
          <em key={i}>
            <Isi v={x.v} />
          </em>
        ) : x.t === "kode" ? (
          <code key={i} className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[0.9em] text-slate-800">
            {x.v}
          </code>
        ) : x.href.startsWith("/") || x.href.startsWith("#") ? (
          <Link key={i} href={x.href} className="font-medium text-blue-700 underline-offset-2 hover:underline">
            <Isi v={x.v} />
          </Link>
        ) : (
          <a key={i} href={x.href} target="_blank" rel="noopener noreferrer" className="font-medium text-blue-700 hover:underline">
            <Isi v={x.v} />
          </a>
        ),
      )}
    </>
  );
}

export function Markdown({ blok }: { blok: Blok[] }) {
  return (
    <div className="space-y-4 text-[14px] leading-relaxed text-slate-700">
      {blok.map((b, i) =>
        b.t === "judul" ? (
          b.level === 2 ? (
            <h2 key={i} id={b.id} className="scroll-mt-20 pt-2 text-[18px] font-semibold text-slate-900">
              <Isi v={b.v} />
            </h2>
          ) : (
            <h3 key={i} id={b.id} className="scroll-mt-20 text-[15px] font-semibold text-slate-900">
              <Isi v={b.v} />
            </h3>
          )
        ) : b.t === "paragraf" ? (
          <p key={i}>
            <Isi v={b.v} />
          </p>
        ) : b.t === "catatan" ? (
          <p key={i} className="rounded-md border-l-4 border-blue-300 bg-blue-50 px-3 py-2 text-slate-800">
            <Isi v={b.v} />
          </p>
        ) : b.t === "gambar" ? (
          <figure key={i} className="my-5 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 shadow-2xs">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={b.src} alt={b.alt} loading="lazy" className="block h-auto w-full" />
            {(b.keterangan || b.alt) && (
              <figcaption className="border-t border-slate-200 bg-white px-3 py-2 text-[12px] text-slate-600">
                {b.keterangan || b.alt}
              </figcaption>
            )}
          </figure>
        ) : b.t === "kode" ? (
          <BlokKodeSalin key={i} isi={b.isi} bahasa={b.bahasa} />
        ) : b.urut ? (
          <ol key={i} className="list-decimal space-y-1 pl-5">
            {b.butir.map((x, j) => (
              <li key={j}>
                <Isi v={x} />
              </li>
            ))}
          </ol>
        ) : (
          <ul key={i} className="list-disc space-y-1 pl-5">
            {b.butir.map((x, j) => (
              <li key={j}>
                <Isi v={x} />
              </li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}
