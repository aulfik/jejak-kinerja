import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { HalamanPublik } from "@/components/halaman-publik";
import { Markdown } from "@/components/markdown";
import { ambilArtikel, daftarArtikel } from "@/lib/bantuan";
import { uraiMarkdown } from "@/lib/markdown";

export const dynamicParams = false;

export function generateStaticParams() {
  return daftarArtikel().map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const a = ambilArtikel((await params).slug);
  return a ? { title: `${a.judul} — Bantuan Jejak Kinerja`, description: a.ringkasan } : {};
}

export default async function HalamanArtikel({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = ambilArtikel(slug);
  if (!a) notFound();
  const semua = daftarArtikel();
  const i = semua.findIndex((x) => x.slug === slug);
  const [sebelum, sesudah] = [semua[i - 1], semua[i + 1]];
  return (
    <HalamanPublik>
      <Link href="/bantuan" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-600 hover:text-slate-900">
        <ArrowLeft className="size-4" /> Pusat Bantuan
      </Link>
      <article className="mt-4">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">{a.judul}</h1>
        <p className="mb-6 mt-2 text-[14px] text-slate-600">{a.ringkasan}</p>
        <Markdown blok={uraiMarkdown(a.isi)} />
      </article>
      <nav aria-label="Artikel lain" className="mt-10 flex flex-wrap justify-between gap-3 border-t border-slate-200 pt-4 text-[13px]">
        {sebelum ? (
          <Link href={`/bantuan/${sebelum.slug}`} className="text-blue-700 hover:underline">
            ← {sebelum.judul}
          </Link>
        ) : (
          <span />
        )}
        {sesudah && (
          <Link href={`/bantuan/${sesudah.slug}`} className="text-blue-700 hover:underline">
            {sesudah.judul} →
          </Link>
        )}
      </nav>
    </HalamanPublik>
  );
}
