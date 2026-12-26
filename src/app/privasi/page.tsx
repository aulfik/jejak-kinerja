import Link from "next/link";
import { HalamanPublik } from "@/components/halaman-publik";
import { JsonLd } from "@/components/json-ld";
import { buatMetadataPublik, jsonLdBreadcrumb } from "@/lib/seo";

export const metadata = buatMetadataPublik({
  judul: "Kebijakan Privasi · Jejak Kinerja",
  deskripsi:
    "Kebijakan privasi, penyamaran otomatis data pribadi (NIP, NIK, kontak, kredensial) sebelum ke AI sesuai UU PDP, retensi data, dan hak pengguna.",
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
      <p className="text-sm text-slate-600 mb-8">Terakhir diperbarui: 25 Desember 2026</p>

      <div className="space-y-6 text-[14px] leading-relaxed text-slate-700">
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">1. Tentang Proyek &amp; Pengelola</h2>
          <p>
            <strong>Jejak Kinerja</strong> adalah proyek perangkat lunak sumber terbuka (<em>open-source</em>, lisensi{" "}
            <strong>AGPL-3.0</strong>) yang dikelola secara perorangan (independen, non-PKP / tanpa badan usaha) untuk
            membantu ASN (pelaksana, pejabat fungsional, tenaga kependidikan, maupun dosen) menyusun log harian dan draf
            narasi realisasi SKP. Jejak Kinerja tidak berafiliasi dengan BKN, KemenPANRB, Kemdiktisaintek, atau instansi
            mana pun.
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
            4. Pemrosesan Data oleh Pihak Ketiga (AI), Subprosesor, &amp; Penyamaran Data Sensitif
          </h2>
          <p>
            Untuk menyusun draf log, mengekstrak RHK dari Rencana SKP, dan merangkai narasi realisasi pada layanan cloud
            terkelola, teks yang relevan diproses melalui penyedia model AI peladen (<strong>River AI</strong> atau{" "}
            <strong>Anthropic</strong>). Pada mode kunci API pribadi (BYOK) atau <em>self-hosted</em>, Anda dapat
            menggunakan <strong>Anthropic</strong>, <strong>OpenAI</strong>, atau{" "}
            <strong>endpoint kompatibel OpenAI (termasuk River AI)</strong>.
          </p>
          <p>
            <strong>Tidak dipakai untuk melatih model AI:</strong> Pengelola Jejak Kinerja tidak menggunakan catatan
            kegiatan, dokumen SKP, maupun narasi realisasi Anda untuk melatih model AI apa pun. Pemrosesan melalui API
            komersial tunduk pada kebijakan non-training penyedia API terkait.
          </p>
          <p>
            Sebagai langkah minimisasi data pribadi sesuai UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi,
            sistem secara otomatis <strong>menyamarkan pola NIP 18 digit, NIK 16 digit, nomor HP/WA, alamat email,
            NPWP, kata sandi/PIN, kode OTP, dan kunci API/token</strong> sebelum teks kegiatan, dokumen Rencana SKP,
            maupun teks lampiran PDF dikirimkan ke penyedia AI. Penyamaran otomatis berlaku pada teks dan dokumen PDF;
            bila Anda melampirkan foto atau tangkapan layar, pastikan gambar tersebut tidak memuat data pribadi atau
            kredensial sensitif. Apabila diperlukan untuk profil atau kuitansi, Anda dapat mengisi NIP secara manual di
            menu <em>Pengaturan → Profil</em>. Kami tidak menjual data Anda kepada pihak mana pun.
          </p>
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-[13px]">
            <p className="font-semibold text-slate-900 mb-1">Daftar Subprosesor Layanan Cloud:</p>
            <ul className="list-disc pl-5 space-y-1 text-slate-700">
              <li>
                <strong>Supabase (Singapura, ap-southeast-1):</strong> Penyimpanan basis data PostgreSQL dan autentikasi.
              </li>
              <li>
                <strong>River AI &amp; Anthropic:</strong> Pemrosesan inferensi AI untuk menyusun draf log, impor SKP, dan
                realisasi.
              </li>
              <li>
                <strong>Cloudflare &amp; Brevo:</strong> Perutean DNS/email serta pengiriman email autentikasi OTP dan
                korespondensi <code className="break-all">halo@jejakkinerja.id</code>.
              </li>
              <li>
                <strong>Google APIs &amp; Telegram API (opsional):</strong> Aktif hanya bila Anda menautkan Google Drive (
                <code className="break-all">drive.file</code>) atau Bot Telegram secara eksplisit.
              </li>
              <li>
                <strong>Sentry:</strong> Pemantauan galat dan kinerja aplikasi tanpa data pribadi (PII) dan kredensial,
                yang disaring sebelum dikirim.
              </li>
              <li>
                <strong>PostHog:</strong> Analitik produk tanpa rekaman sesi, tanpa autocapture teks bebas, dan dengan
                pembersihan data pribadi.
              </li>
              <li>
                <strong>Mayar:</strong> Pemrosesan pembayaran dan penerbitan tautan tagihan pembelian paket kredit.
              </li>
            </ul>
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">5. Integrasi Google Drive &amp; Kepatuhan Google API</h2>
          <p>
            Fitur tautan akun Google Drive bersifat opsional dan memakai cakupan minimal{" "}
            <code className="break-all">https://www.googleapis.com/auth/drive.file</code> serta{" "}
            <code className="break-all">userinfo.email</code>. Jejak Kinerja{" "}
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
            Riwayat percakapan Catat (<code className="break-all">chat_messages</code>), draf log, Rencana SKP, narasi realisasi, serta catatan
            mutasi kredit disimpan <strong>selama akun aktif</strong> agar konteks pencatatan harian dan arsip kinerja
            lintas tahun tetap terjaga. Anda dapat menghapus entri log atau membersihkan ingatan asisten kapan saja.
          </p>
          <p>
            Jika Anda menghapus akun melalui <em>Pengaturan → Akun</em>, seluruh data utama dihapus segera dari basis
            data aktif (<em>cascade delete</em>). Salinan cadangan (<em>backup</em>) otomatis pada infrastruktur basis
            data akan terhapus permanen mengikuti siklus retensi penyedia infrastruktur (maksimal 7 hingga 30 hari).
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
