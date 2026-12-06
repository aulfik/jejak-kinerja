import Link from "next/link";
import { BookOpen } from "lucide-react";
import { HalamanPublik } from "@/components/halaman-publik";
import { JsonLd } from "@/components/json-ld";
import { daftarArtikel } from "@/lib/bantuan";
import { DAFTAR_ISTILAH } from "@/lib/istilah";
import { buatMetadataPublik, jsonLdBreadcrumb } from "@/lib/seo";
import { CariBantuan } from "./cari-bantuan";

export const metadata = buatMetadataPublik({
  judul: "Pusat Bantuan SKP & e-Kinerja · Jejak Kinerja",
  deskripsi:
    "Panduan lengkap memakai Jejak Kinerja: impor Rencana SKP, catat log harian, realisasi triwulan, Bot Telegram, Server MCP, dan ekstensi portal.",
  jalur: "/bantuan",
});

export default function HalamanBantuan() {
  const artikel = daftarArtikel().map(({ slug, judul, ringkasan, kategori, teks }) => ({
    slug,
    judul,
    ringkasan,
    kategori,
    teks,
  }));
  return (
    <HalamanPublik>
      <JsonLd
        data={jsonLdBreadcrumb([
          { nama: "Beranda", jalur: "/" },
          { nama: "Pusat Bantuan", jalur: "/bantuan" },
        ])}
      />
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Pusat Bantuan</h1>
      <p className="mt-2 text-[14px] text-slate-600">Panduan singkat untuk setiap langkah, dari masuk pertama sampai menyalin ke portal.</p>

      <Link
        href="/bantuan/istilah"
        className="mt-5 flex items-start justify-between gap-4 rounded-lg border border-blue-200 bg-blue-50/50 p-4 transition-colors hover:bg-blue-50"
      >
        <div className="flex items-start gap-3">
          <BookOpen className="mt-0.5 size-5 shrink-0 text-blue-700" aria-hidden="true" />
          <div>
            <p className="text-[15px] font-semibold text-slate-900">Daftar Istilah Kinerja ({DAFTAR_ISTILAH.length} istilah)</p>
            <p className="mt-0.5 text-[13px] text-slate-600">
              Pahami arti RHK, IKI, Triwulan, Satuan, Bukti Dukung, Bahasa Hasil, dan status Menunggu RHK.
            </p>
          </div>
        </div>
        <span className="shrink-0 text-[13px] font-medium text-blue-700">Buka →</span>
      </Link>

      <CariBantuan artikel={artikel} />
    </HalamanPublik>
  );
}
