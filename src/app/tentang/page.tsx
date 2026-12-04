import Link from "next/link";
import { HalamanPublik } from "@/components/halaman-publik";
import { JsonLd } from "@/components/json-ld";
import { TautanSosial } from "@/components/tautan-sosial";
import { buatMetadataPublik, jsonLdBreadcrumb } from "@/lib/seo";
import { bacaTautanSosial } from "@/lib/sosial";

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
          yang setiap hari perlu mencatat kegiatan di e-Kinerja dan setiap triwulan menyusun narasi realisasi SKP.
          Pekerjaan administratif itu sering menyita waktu yang seharusnya dipakai untuk pelayanan publik, kajian teknis,
          mengajar, meneliti, dan mengabdi.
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
        Jejak Kinerja adalah proyek perangkat lunak sumber terbuka berlisensi <strong>AGPL-3.0</strong> tanpa badan
        usaha. Anda dapat memasangnya sendiri (<em>self-hosted</em>) dengan kunci API River AI atau Anthropic milik Anda
        sendiri. Paket kredit hanya diperlukan bila Anda memakai layanan cloud terkelola beserta ekstensi portal.
      </p>

      <h2 className="mt-10 text-[20px] font-semibold text-slate-900">Bukan aplikasi resmi</h2>
      <p className="mt-2 text-[14px] leading-relaxed text-slate-700">
        Jejak Kinerja adalah perangkat lunak independen dan <strong>tidak berafiliasi</strong> dengan BKN, Kementerian
        PANRB, Kemdiktisaintek, atau kampus mana pun. Pelaporan resmi tetap Anda kirim lewat portal e-Kinerja.
      </p>

      {sosial.length > 0 && (
        <section aria-labelledby="judul-komunitas" className="mt-10">
          <h2 id="judul-komunitas" className="text-[20px] font-semibold text-slate-900">
            Kode sumber &amp; komunitas
          </h2>
          <p className="mt-2 text-[14px] leading-relaxed text-slate-600">
            Ikuti pembaruan rilis, pelajari kode sumber, atau sampaikan masukan lewat kanal resmi berikut.
          </p>
          <TautanSosial items={sosial} varian="kartu" className="mt-4" />
        </section>
      )}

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
