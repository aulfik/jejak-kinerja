import Link from "next/link";
import { HalamanPublik } from "@/components/halaman-publik";
import { JsonLd } from "@/components/json-ld";
import { buatMetadataPublik, jsonLdBreadcrumb } from "@/lib/seo";

export const metadata = buatMetadataPublik({
  judul: "Kebijakan Privasi · Jejak Kinerja",
  deskripsi: "Kebijakan privasi, redaksi NIP otomatis, retensi data, dan hak pengguna pada aplikasi open-source Jejak Kinerja.",
  jalur: "/privasi",
});

export default function HalamanPrivasi() {
  return (
    <HalamanPublik>
      <JsonLd
        data={jsonLdBreadcrumb([
          { nama: "Beranda", jalur: "/" },
          { nama: "Kebijakan Privasi", jalur: "/privasi" },
        ])}
      />
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 mb-2">Kebijakan Privasi</h1>
      <p className="text-sm text-slate-600 mb-8">Terakhir diperbarui: 30 November 2026</p>

      <div className="space-y-6 text-[14px] leading-relaxed text-slate-700">
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">1. Tentang Proyek &amp; Pengelola</h2>
          <p>
            <strong>Jejak Kinerja</strong> adalah proyek perangkat lunak sumber terbuka (<em>open-source</em>, lisensi{" "}
            <strong>AGPL-3.0</strong>) yang dikelola secara independen tanpa badan usaha untuk membantu ASN (pelaksana,
            pejabat fungsional, maupun dosen) menyusun log harian dan draf narasi realisasi SKP. Jejak Kinerja tidak
            berafiliasi dengan BKN, KemenPANRB, Kemdiktisaintek, atau instansi mana pun.
          </p>
          <p>
            Jejak Kinerja dapat dijalankan dengan dua cara: (1){" "}
            <strong>dipasang sendiri (<em>self-hosted</em>)</strong> menggunakan infrastruktur dan kunci API AI milik
            Anda sendiri, atau (2) menggunakan <strong>layanan cloud terkelola</strong> yang dilengkapi paket kredit AI
            dan ekstensi portal.
          </p>
          <p>
            Kami berkomitmen menjunjung tinggi hak privasi Anda dan berpedoman pada prinsip Undang-Undang Republik
            Indonesia Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP).
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">2. Data yang Kami Kumpulkan</h2>
          <p>Kami hanya mengumpulkan data yang diperlukan untuk menjalankan fungsionalitas aplikasi, meliputi:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              <strong>Data Akun &amp; Identitas Pegawai:</strong> Alamat email (untuk masuk via kode OTP atau Google),
              serta nama lengkap, NIP, jabatan fungsional, unit kerja, dan instansi yang Anda simpan di profil atau
              diekstrak dari dokumen Rencana SKP.
            </li>
            <li>
              <strong>Data Sasaran Kinerja Pegawai:</strong> Rencana SKP, daftar Rencana Hasil Kerja (RHK), indikator
              kinerja, target, dan penanda RHK nonaktif.
            </li>
            <li>
              <strong>Data Kegiatan Harian &amp; Bukti:</strong> Cerita kegiatan yang Anda kirimkan, tanggal, nama
              aktivitas, uraian rincian, volume, satuan, serta nama atau tautan Google Drive dokumen pendukung. Berkas
              fisik bukti tidak diunggah ke peladen kami.
            </li>
            <li>
              <strong>Draf Realisasi Kinerja:</strong> Narasi capaian per triwulan dan tahunan yang Anda susun dan
              simpan.
            </li>
            <li>
              <strong>Riwayat Percakapan &amp; Pemakaian AI:</strong> Riwayat pesan obrolan pada fitur Catat serta
              catatan jumlah token AI dan mutasi kredit (pada layanan cloud terkelola).
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">3. Lokasi Penyimpanan dan Keamanan Data</h2>
          <p>
            Pada mode <em>self-hosted</em>, seluruh basis data tersimpan sepenuhnya di infrastruktur yang Anda kelola
            sendiri. Pada layanan cloud terkelola, basis data disimpan di infrastruktur cloud <strong>Supabase</strong>{" "}
            region <strong>Singapura (ap-southeast-1)</strong> menggunakan PostgreSQL dengan pengamanan{" "}
            <strong>Row Level Security (RLS)</strong> dan enkripsi dalam transit.
          </p>
          <p>
            Dengan Row Level Security (RLS), data profil, rencana kerja, log, realisasi, dan percakapan Anda terisolasi
            dan hanya dapat dibaca atau diubah oleh akun Anda sendiri.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            4. Pemrosesan Data oleh Pihak Ketiga (AI) &amp; Redaksi NIP
          </h2>
          <p>
            Untuk menyusun draf log, mengekstrak RHK dari Rencana SKP, dan merangkai narasi realisasi, teks yang relevan
            dikirimkan ke penyedia model AI yang dikonfigurasi pada peladen (<strong>River AI</strong> atau{" "}
            <strong>Anthropic</strong>, atau penyedia yang Anda pasang sendiri pada mode <em>self-hosted</em>).
          </p>
          <p>
            Sebagai langkah minimisasi data pribadi, sistem secara otomatis <strong>meredaksi pola angka NIP 18 digit</strong>{" "}
            (baik format rapat, berspasi, maupun bertanda hubung) sebelum teks Rencana SKP maupun impor log PDF
            dikirimkan ke penyedia AI. Apabila diperlukan untuk profil atau kuitansi, Anda dapat mengisi NIP secara
            manual di menu <em>Pengaturan → Profil</em>. Kami tidak menjual data Anda kepada pihak mana pun.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">5. Integrasi Google Drive &amp; Kepatuhan Google API</h2>
          <p>
            Fitur tautan akun Google Drive bersifat opsional dan memakai cakupan minimal{" "}
            <code>https://www.googleapis.com/auth/drive.file</code> serta <code>userinfo.email</code>. Jejak Kinerja{" "}
            <strong>tidak membaca</strong> isi Google Drive Anda secara keseluruhan; sistem hanya mengakses folder atau
            berkas yang Anda pilih secara eksplisit melalui Google Picker maupun berkas bukti yang Anda pilih untuk
            diunggah dari menu <em>Catat Kegiatan</em>.
          </p>
          <p>
            Token akses Google Drive dienkripsi dengan AES-256-GCM sebelum disimpan dan dapat dicabut kapan saja melalui
            tombol <em>Putuskan akun</em> di menu <em>Integrasi</em> atau pengaturan keamanan akun Google Anda.
            Penggunaan dan transfer informasi yang diterima dari Google API mematuhi{" "}
            <strong>Google API Services User Data Policy</strong>, termasuk ketentuan{" "}
            <strong>Limited Use</strong> (data tidak dijual, tidak digunakan untuk iklan, dan tidak digunakan untuk
            melatih model AI).
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">6. Masa Retensi Data</h2>
          <p>
            Riwayat percakapan Catat (<code>chat_messages</code>), draf log, Rencana SKP, dan narasi realisasi disimpan{" "}
            <strong>selama akun aktif</strong> agar konteks pencatatan harian dan arsip kinerja lintas tahun tetap
            terjaga. Anda dapat menghapus entri log atau membersihkan ingatan asisten kapan saja.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">7. Hak Anda Berdasarkan UU PDP</h2>
          <p>Sesuai prinsip UU Nomor 27 Tahun 2022, Anda memiliki hak-hak berikut:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              <strong>Hak Akses &amp; Portabilitas:</strong> Anda dapat melihat seluruh data Anda setiap saat dan
              mengunduh log kegiatan dalam format CSV UTF-8.
            </li>
            <li>
              <strong>Hak Koreksi:</strong> Anda bebas mengubah profil, entri log, draf realisasi, dan Rencana SKP.
            </li>
            <li>
              <strong>Hak Penghapusan:</strong> Anda dapat menghapus akun beserta seluruh data Anda secara mandiri
              melalui menu <em>Pengaturan → Akun</em> (<em>&quot;Hapus akun dan semua data&quot;</em>), yang menghapus
              tuntas seluruh profil, rencana, RHK, log, realisasi, ingatan, dan riwayat chat secara permanen (
              <em>cascade delete</em>).
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">8. Kontak</h2>
          <p>
            Pertanyaan mengenai privasi, pelaporan bug, atau permintaan bantuan dapat disampaikan melalui{" "}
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
