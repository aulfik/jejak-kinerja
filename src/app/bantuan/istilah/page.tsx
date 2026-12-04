import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { HalamanPublik } from "@/components/halaman-publik";
import { JsonLd } from "@/components/json-ld";
import { DaftarIstilah } from "@/components/daftar-istilah";
import { DAFTAR_ISTILAH } from "@/lib/istilah";
import { buatMetadataPublik, jsonLdBreadcrumb, jsonLdGlosarium } from "@/lib/seo";

export const metadata = buatMetadataPublik({
  judul: "Daftar Istilah Kinerja · Jejak Kinerja",
  deskripsi: "Glosarium lengkap istilah SKP, RHK, IKI, triwulan, satuan, bukti dukung, dan cara kerja asisten Jejak Kinerja.",
  jalur: "/bantuan/istilah",
});

export default function HalamanDaftarIstilah() {
  return (
    <HalamanPublik>
      <JsonLd
        data={[
          jsonLdBreadcrumb([
            { nama: "Beranda", jalur: "/" },
            { nama: "Pusat Bantuan", jalur: "/bantuan" },
            { nama: "Daftar Istilah Kinerja", jalur: "/bantuan/istilah" },
          ]),
          jsonLdGlosarium(DAFTAR_ISTILAH),
        ]}
      />
      <Link href="/bantuan" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-600 hover:text-slate-900">
        <ArrowLeft className="size-3.5" />
        <span>Kembali ke Pusat Bantuan</span>
      </Link>

      <header className="mt-4 space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Daftar Istilah Kinerja</h1>
        <p className="text-[14px] leading-relaxed text-slate-600">
          Glosarium istilah yang sering muncul di dokumen SKP (PermenPANRB 6/2022 &amp; e-Kinerja) serta fitur di dalam
          Jejak Kinerja.
        </p>
      </header>

      <div className="mt-6">
        <DaftarIstilah daftar={DAFTAR_ISTILAH} />
      </div>
    </HalamanPublik>
  );
}
