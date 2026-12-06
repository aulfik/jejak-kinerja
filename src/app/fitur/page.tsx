import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { HalamanPublik } from "@/components/halaman-publik";
import { JsonLd } from "@/components/json-ld";
import { FITUR } from "@/lib/fitur";
import { buatMetadataPublik, jsonLdBreadcrumb } from "@/lib/seo";

export const metadata = buatMetadataPublik({
  judul: "Fitur Jejak Kinerja · Catat AI, Realisasi, Telegram, Ekstensi & MCP",
  deskripsi:
    "Ringkasan fitur Jejak Kinerja untuk ASN dan dosen: mencatat kegiatan lewat web, Bot Telegram, dan Server MCP, menyusun narasi realisasi per RHK, serta mengisi portal e-Kinerja dengan Ekstensi Chrome.",
  jalur: "/fitur",
});

export default function HalamanRingkasanFitur() {
  return (
    <HalamanPublik lebar="max-w-4xl">
      <JsonLd
        data={jsonLdBreadcrumb([
          { nama: "Beranda", jalur: "/" },
          { nama: "Fitur", jalur: "/fitur" },
        ])}
      />
      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Fitur Jejak Kinerja</h1>
        <p className="max-w-2xl text-[15px] leading-relaxed text-slate-600">
          Alur lengkap dokumentasi SKP dari catatan harian lewat AI, Bot Telegram, dan Server MCP hingga narasi realisasi triwulan serta pengisian portal e-Kinerja dengan Ekstensi Chrome.
        </p>
      </header>

      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {FITUR.map((f) => (
          <Link
            key={f.slug}
            href={`/fitur/${f.slug}`}
            className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-blue-300 hover:bg-blue-50/30"
          >
            <div className="space-y-2">
              <h2 className="text-[17px] font-semibold text-slate-900 group-hover:text-blue-700">{f.nama}</h2>
              <p className="text-[13px] font-medium text-slate-700">{f.judul}</p>
              <p className="text-[13px] leading-relaxed text-slate-600">{f.ringkasan}</p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1 text-[13px] font-medium text-blue-700">
              <span>Lihat detail</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap gap-3 text-[14px]">
        <Link href="/masuk" className="rounded-md bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700">
          Coba gratis (100 kredit)
        </Link>
        <Link href="/bantuan" className="rounded-md border border-slate-200 px-4 py-2 font-medium text-slate-700 hover:bg-slate-50">
          Pusat Bantuan
        </Link>
      </div>
    </HalamanPublik>
  );
}
