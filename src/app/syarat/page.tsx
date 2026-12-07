import Link from "next/link";
import { HalamanPublik } from "@/components/halaman-publik";
import { JsonLd } from "@/components/json-ld";
import { buatMetadataPublik, jsonLdBreadcrumb } from "@/lib/seo";

export const metadata = buatMetadataPublik({
  judul: "Syarat Layanan · Jejak Kinerja",
  deskripsi: "Syarat dan ketentuan penggunaan aplikasi open-source Jejak Kinerja serta layanan cloud dan kredit.",
  jalur: "/syarat",
});

export default function HalamanSyarat() {
  return (
    <HalamanPublik>
      <JsonLd
        data={jsonLdBreadcrumb([
          { nama: "Beranda", jalur: "/" },
          { nama: "Syarat Layanan", jalur: "/syarat" },
        ])}
      />
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 mb-2">Syarat dan Ketentuan Layanan</h1>
      <p className="text-sm text-slate-600 mb-8">Terakhir diperbarui: 7 Desember 2026</p>

      <div className="space-y-6 text-[14px] leading-relaxed text-slate-700">
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">1. Ketentuan Umum &amp; Batasan Produk</h2>
          <p>
            <strong>Jejak Kinerja</strong> adalah perangkat lunak sumber terbuka (<em>open-source</em>) independen yang
            dikelola secara perorangan untuk membantu ASN (PNS, PPPK, pelaksana, pejabat fungsional, tenaga kependidikan,
            dan dosen) dalam mencatat kegiatan harian serta menyusun draf narasi capaian kinerja SKP.
          </p>
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-[13px] text-slate-700">
            <strong>Pemberitahuan Penting:</strong> Jejak Kinerja <strong>bukan aplikasi resmi pemerintah</strong> dan
            tidak berafiliasi secara kelembagaan dengan BKN, KemenPANRB, Kemdiktisaintek, maupun perguruan tinggi mana
            pun. Pelaporan resmi kinerja ASN tetap dilakukan melalui portal e-Kinerja BKN (formulir e-SKP) atau aplikasi
            instansi masing-masing.
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">2. Kode Terbuka (AGPL-3.0) &amp; Pemasangan Mandiri</h2>
          <p>
            Kode sumber Jejak Kinerja dirilis di bawah lisensi <strong>AGPL-3.0</strong>. Anda bebas mengunduh,
            menjalankan secara mandiri (<em>self-hosted</em>), dan menggunakan kunci API AI pribadi (BYOK:{" "}
            <strong>Anthropic</strong>, <strong>OpenAI</strong>, atau <strong>endpoint kompatibel OpenAI termasuk River AI</strong>)
            baik secara mandiri maupun di layanan cloud tanpa perlu membeli paket kredit apa pun, sepanjang mematuhi
            ketentuan lisensi AGPL-3.0.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            3. Layanan Cloud Terkelola, Paket Kredit, &amp; Ekstensi
          </h2>
          <p>
            Bagi pengguna yang memilih memakai layanan cloud terkelola tanpa mengelola server atau kunci API sendiri,
            berlaku ketentuan kredit berikut:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              <strong>Kredit gratis awal:</strong> Setiap akun baru menerima 100 kredit gratis satu kali untuk mencoba
              alur aplikasi.
            </li>
            <li>
              <strong>Cakupan paket berbayar:</strong> Pembelian paket kredit ditujukan untuk membiayai pemakaian AI,
              infrastruktur cloud terkelola, serta membuka akses ekstensi browser pengisi portal e-Kinerja.
            </li>
            <li>
              <strong>Pemotongan sesuai pemakaian:</strong> Kredit dipotong sesuai token AI yang terpakai pada setiap
              langkah dan tidak memiliki masa kedaluwarsa (tanpa langganan bulanan atau tahunan).
            </li>
            <li>
              <strong>Kanal pembelian &amp; identitas penerbit:</strong> Pembelian paket kredit diproses melalui tautan
              pembayaran Mayar (QRIS, Virtual Account, e-wallet) pada halaman harga atau menu <em>Kredit &amp; Paket</em>,
              serta konfirmasi atau dukungan melalui email resmi <code>halo@jejakkinerja.id</code> dan kanal aktif di{" "}
              <Link href="/kontak" className="font-medium text-blue-700 underline hover:text-blue-900">
                halaman Kontak
              </Link>
              . Layanan ini dikelola oleh perorangan independen atas nama <strong>Aulia Fikri</strong> (non-PKP / tanpa
              badan usaha), sehingga <strong>kuitansi elektronik PDF</strong> yang diterbitkan merupakan bukti pembayaran
              perorangan (non-faktur pajak).
            </li>
            <li>
              <strong>Kebijakan pengembalian dana (refund):</strong> Pengembalian dana penuh dapat diajukan dalam{" "}
              <strong>7 hari kalender</strong> sejak pembayaran apabila saldo kredit dari paket tersebut belum digunakan
              sama sekali, atau kapan saja bila terjadi pembayaran ganda maupun kesalahan pencatatan sistem. Ajukan
              dengan menyertakan nomor kuitansi ke <code>halo@jejakkinerja.id</code> (diproses maksimal 3 hari kerja).
              Kredit yang sudah dipakai untuk pemanggilan AI tidak dapat dikembalikan.
            </li>
            <li>
              <strong>Data tetap milik Anda:</strong> Melihat, mengubah, mengekspor CSV, dan menghapus data tidak
              memakai kredit, termasuk data tahun-tahun sebelumnya.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">4. Tanggung Jawab Keakuratan Data</h2>
          <p>
            AI hanya bertindak sebagai asisten penyusun draf berdasarkan catatan dan dokumen Anda.{" "}
            <strong>Anda sebagai pegawai ASN dan pemilik SKP bertanggung jawab penuh</strong> untuk:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              Memeriksa kembali kebenaran angka, tanggal, nama kegiatan, dan tautan bukti sebelum menyalin atau
              menyimpan ke portal resmi e-Kinerja.
            </li>
            <li>
              Memastikan kegiatan yang dilaporkan benar-benar terlaksana dan didukung dokumen bukti yang sah.
            </li>
            <li>Menyesuaikan narasi apabila terdapat perbedaan interpretasi dengan Pejabat Penilai Kinerja Anda.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">5. Akun, Penghentian Layanan, &amp; Batas Jaminan</h2>
          <p>
            Akses layanan cloud menggunakan tautan/kode OTP 6 digit lewat email atau akun Google. Anda dapat
            menghentikan penggunaan dan menghapus akun beserta seluruh data kapan saja melalui{" "}
            <em>Pengaturan → Akun</em>. Perangkat lunak disediakan sebagaimana adanya (<em>as-is</em>) sesuai ketentuan
            lisensi AGPL-3.0.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">6. Kontak</h2>
          <p>
            Untuk pertanyaan terkait layanan cloud, paket kredit, atau laporan masalah, silakan hubungi pengelola melalui{" "}
            <Link href="/kontak" className="font-medium text-blue-700 underline hover:text-blue-900">
              halaman Kontak
            </Link>
            .
          </p>
        </section>
      </div>
    </HalamanPublik>
  );
}
