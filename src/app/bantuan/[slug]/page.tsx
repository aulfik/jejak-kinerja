import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { HalamanPublik } from "@/components/halaman-publik";
import { JsonLd } from "@/components/json-ld";
import { Markdown } from "@/components/markdown";
import { ambilArtikel, daftarArtikel, panduanTerkait } from "@/lib/bantuan";
import { uraiMarkdown } from "@/lib/markdown";
import {
  buatMetadataPublik,
  ekstrakFaqDariMarkdown,
  jsonLdArtikel,
  jsonLdBreadcrumb,
  jsonLdFaqPage,
} from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return daftarArtikel().map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const a = ambilArtikel((await params).slug);
  return a
    ? buatMetadataPublik({
        judul: `${a.judul} · Jejak Kinerja`,
        deskripsi: a.ringkasan,
        jalur: `/bantuan/${a.slug}`,
        tipe: "article",
      })
    : {};
}

export default async function HalamanArtikel({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = ambilArtikel(slug);
  if (!a) notFound();
  const semua = daftarArtikel();
  const terkait = panduanTerkait(a.slug);
  const i = semua.findIndex((x) => x.slug === slug);
  const [sebelum, sesudah] = [semua[i - 1], semua[i + 1]];
  const skemaJsonLd: Record<string, unknown>[] = [
    jsonLdBreadcrumb([
      { nama: "Beranda", jalur: "/" },
      { nama: "Pusat Bantuan", jalur: "/bantuan" },
      { nama: a.judul, jalur: `/bantuan/${a.slug}` },
    ]),
    jsonLdArtikel({
      judul: a.judul,
      deskripsi: a.ringkasan,
      jalur: `/bantuan/${a.slug}`,
      diperbarui: a.diperbarui,
    }),
  ];
  const labelDiperbarui = a.diperbarui
    ? new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(
        new Date(`${a.diperbarui}T00:00:00Z`),
      )
    : null;
  if (a.slug === "10-faq") {
    const daftarFaq = ekstrakFaqDariMarkdown(a.isi);
    if (daftarFaq.length > 0) {
      skemaJsonLd.push(jsonLdFaqPage(daftarFaq));
    }
  }
  return (
    <HalamanPublik>
      <JsonLd data={skemaJsonLd} />
      <Link href="/bantuan" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-600 hover:text-slate-900">
        <ArrowLeft className="size-4" /> Pusat Bantuan
      </Link>
      <article className="mt-4">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">{a.judul}</h1>
        <p className="mt-2 text-[14px] text-slate-600">{a.ringkasan}</p>
        {a.diperbarui && labelDiperbarui ? (
          <p className="mb-6 mt-2 text-[12px] text-slate-500">
            Diperbarui <time dateTime={a.diperbarui}>{labelDiperbarui}</time>
          </p>
        ) : (
          <div className="mb-6" />
        )}
        <Markdown blok={uraiMarkdown(a.isi)} />
      </article>
      {terkait.length > 0 && (
        <section aria-labelledby="judul-panduan-terkait" className="mt-10 border-t border-slate-200 pt-6">
          <h2 id="judul-panduan-terkait" className="text-[16px] font-semibold text-slate-900">
            Panduan terkait
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {terkait.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-3.5 transition-colors hover:border-blue-300 hover:bg-blue-50/30"
              >
                <span className="text-[14px] font-semibold text-slate-900">{item.judul}</span>
                <span className="mt-1 text-[12px] leading-relaxed text-slate-600">{item.ringkasan}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
      <nav aria-label="Artikel lain" className="mt-8 flex flex-wrap justify-between gap-3 border-t border-slate-200 pt-4 text-[13px]">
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
