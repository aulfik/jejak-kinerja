import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { HalamanPublik } from "@/components/halaman-publik";
import { JsonLd } from "@/components/json-ld";
import { TautanSosial } from "@/components/tautan-sosial";
import { bacaEmailKontak, tautanEmail } from "@/lib/kontak";
import { buatMetadataPublik, jsonLdBreadcrumb } from "@/lib/seo";
import { URL_GITHUB_BAWAAN, bacaTautanSosial } from "@/lib/sosial";

export const metadata = buatMetadataPublik({
  judul: "Tentang · Jejak Kinerja",
  deskripsi: "Tujuan, prinsip, dan batasan Jejak Kinerja, asisten log SKP dan realisasi untuk ASN dan dosen.",
  jalur: "/tentang",
});

const PRINSIP = [
  ["Tidak mengarang", "AI hanya menyusun dari cerita, log, dan dokumen Anda. Angka, tanggal, dan bukti yang tidak Anda sebut tidak ditambahkan."],
  ["Anda yang memutuskan", "Semua keluaran AI adalah draf. Tidak ada yang tersimpan atau terkirim ke portal tanpa persetujuan Anda."],
  ["Data milik Anda", "Data hanya bisa dibaca akun Anda, bisa diekspor kapan saja, dan terhapus seluruhnya saat akun dihapus. Berkas bukti tidak diunggah."],
  ["Bayar sesuai pemakaian", "Kredit hanya untuk langkah yang memakai AI. Membuka, mengubah, dan mengekspor data selalu gratis."],
] as const;

export default function HalamanTentang() {
  const sosial = bacaTautanSosial();
  const emailKontak = bacaEmailKontak();
  const linkEmail = tautanEmail(emailKontak);
  const urlGithub = sosial.find((s) => s.id === "github")?.url ?? URL_GITHUB_BAWAAN;
  return (
    <HalamanPublik>
      <JsonLd
        data={jsonLdBreadcrumb([
          { nama: "Beranda", jalur: "/" },
          { nama: "Tentang", jalur: "/tentang" },
        ])}
      />
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Tentang Jejak Kinerja</h1>
      <div className="mt-6 space-y-4 text-[15px] leading-relaxed text-slate-700">
        <p>
          Jejak Kinerja dibuat untuk ASN (PNS, PPPK, pelaksana, pejabat fungsional, tenaga kependidikan, hingga dosen)
          yang setiap hari perlu mencatat kegiatan di portal e-Kinerja BKN (formulir e-SKP) dan setiap triwulan
          menyusun narasi realisasi SKP. Pekerjaan administratif itu sering menyita waktu yang seharusnya dipakai untuk
          pelayanan publik, kajian teknis, mengajar, meneliti, dan mengabdi.
        </p>
        <p>
          Cukup ceritakan kegiatan dengan bahasa sehari-hari. Jejak Kinerja menyusunnya menjadi log per RHK, mengingat
          bukti yang perlu dilampirkan, dan merangkai narasi realisasi dari catatan Anda sendiri.
        </p>
      </div>

      <h2 className="mt-10 text-[20px] font-semibold text-slate-900">Prinsip</h2>
      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        {PRINSIP.map(([j, i]) => (
          <div key={j} className="rounded-lg border border-slate-200 p-4">
            <dt className="text-[15px] font-semibold text-slate-900">{j}</dt>
            <dd className="mt-1 text-[13px] leading-relaxed text-slate-600">{i}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-10 text-[20px] font-semibold text-slate-900">Open-source &amp; bisa dipasang sendiri</h2>
      <p className="mt-2 text-[14px] leading-relaxed text-slate-700">
        Jejak Kinerja adalah proyek perangkat lunak sumber terbuka berlisensi <strong>AGPL-3.0</strong> yang dikelola
        secara perorangan oleh Aulia Fikri (independen, non-PKP / tanpa badan usaha). Anda dapat membaca atau mengunduh kode sumbernya
        di{" "}
        <a
          href={urlGithub}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900"
        >
          repositori GitHub Jejak Kinerja
        </a>
        , lalu memasangnya sendiri (<em>self-hosted</em>) atau memakai kunci API AI pribadi Anda (<strong>Anthropic</strong>,{" "}
        <strong>OpenAI</strong>, atau endpoint kompatibel OpenAI termasuk <strong>River AI</strong>). Paket kredit hanya
        diperlukan bila Anda memakai layanan cloud terkelola beserta ekstensi portal.
      </p>

      <h2 className="mt-10 text-[20px] font-semibold text-slate-900">Bukan aplikasi resmi</h2>
      <p className="mt-2 text-[14px] leading-relaxed text-slate-700">
        Jejak Kinerja adalah perangkat lunak independen dan <strong>tidak berafiliasi</strong> dengan BKN, KemenPANRB,
        Kemdiktisaintek, atau kampus mana pun. Pelaporan resmi tetap Anda kirim lewat portal e-Kinerja.
      </p>

      <section aria-labelledby="judul-komunitas" className="mt-10">
        <h2 id="judul-komunitas" className="text-[20px] font-semibold text-slate-900">
          Kode sumber &amp; komunitas
        </h2>
        <p className="mt-2 text-[14px] leading-relaxed text-slate-600">
          Ikuti pembaruan rilis, pelajari kode sumber di{" "}
          <a
            href={urlGithub}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900"
          >
            <span>GitHub</span>
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </a>
          {emailKontak && linkEmail ? (
            <>
              , atau hubungi pengelola melalui{" "}
              <a
                href={linkEmail}
                className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900"
              >
                {emailKontak}
              </a>
            </>
          ) : null}
          .
        </p>
        {sosial.length > 0 && <TautanSosial items={sosial} varian="kartu" className="mt-4" />}
      </section>

      <div className="mt-10 flex flex-wrap gap-3 text-[14px]">
        <Link href="/masuk" className="rounded-md bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700">
          Coba gratis
        </Link>
        <Link href="/bantuan" className="rounded-md border border-slate-200 px-4 py-2 font-medium text-slate-700 hover:bg-slate-50">
          Baca panduan
        </Link>
        <Link href="/kontak" className="rounded-md border border-slate-200 px-4 py-2 font-medium text-slate-700 hover:bg-slate-50">
          Hubungi kami
        </Link>
      </div>
    </HalamanPublik>
  );
}
