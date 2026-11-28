import Link from "next/link";
import { ArrowRight, Sparkles, CheckCircle2, ShieldCheck, HelpCircle, MessageSquare } from "lucide-react";
import { bacaKontakAdmin, tautanTelegram, tautanWa } from "@/lib/kontak";
import { KREDIT_AWAL, PAKET_KREDIT, rupiah } from "@/lib/kredit";
import { TombolTema } from "@/components/pilih-tema";

export const metadata = {
  title: "Jejak Kinerja — Asisten Log SKP & Realisasi Dosen ASN",
  description:
    "Ceritakan kegiatan harian seperti mengetik pesan santai. AI menyusun log harian SKP dan draf narasi realisasi per RHK yang siap disalin ke portal e-SKP.",
  openGraph: {
    title: "Jejak Kinerja — Asisten Log SKP & Realisasi Dosen ASN",
    description:
      "Ceritakan kegiatan harian, AI susun log SKP dan narasi realisasi per RHK tanpa mengarang angka atau bukti.",
    url: "https://jejakkinerja.id",
    siteName: "Jejak Kinerja",
    locale: "id_ID",
    type: "website",
  },
};

export default function HalamanSelamatDatang() {
  const { telegram: telegramAdmin, wa: waAdmin } = bacaKontakAdmin();
  const pesanTanya = "Halo CS Jejak Kinerja, saya ingin bertanya tentang aplikasi ini:";
  const linkTelegram = tautanTelegram(telegramAdmin, pesanTanya);
  const linkWa = tautanWa(waAdmin, pesanTanya);

  return (
    <div className="min-h-screen bg-white text-slate-800 antialiased selection:bg-blue-100">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl select-none" aria-hidden="true">📋</span>
            <span className="text-lg font-bold tracking-tight text-slate-900">Jejak Kinerja</span>
          </div>
          <div className="flex items-center gap-2.5">
            <nav aria-label="Menu utama" className="hidden items-center gap-1 text-[13px] sm:flex">
              <Link href="/fitur/catat" className="rounded-md px-2.5 py-1.5 text-slate-700 hover:bg-slate-50">
                Fitur
              </Link>
              <Link href="/bantuan" className="rounded-md px-2.5 py-1.5 text-slate-700 hover:bg-slate-50">
                Bantuan
              </Link>
            </nav>
            <TombolTema />
            <Link
              href="/masuk"
              className="rounded-md border border-slate-200 px-3.5 py-1.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Masuk
            </Link>
            <Link
              href="/masuk"
              className="rounded-md bg-blue-600 px-3.5 py-1.5 text-[13px] font-medium text-white shadow-xs hover:bg-blue-700 transition-colors"
            >
              Coba Gratis
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="px-5 pt-12 pb-16 sm:pt-20 sm:pb-24 text-center">
        <div className="mx-auto max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-[12px] font-medium text-blue-800">
            <Sparkles className="size-3.5 text-blue-600" />
            <span>Asisten Cerdas Dosen ASN (PNS &amp; PPPK)</span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.15]">
            Ceritakan Kegiatan Harian Anda. <br className="hidden sm:inline" />
            <span className="text-blue-600">AI Susun Log SKP &amp; Realisasi</span> yang Siap Disalin.
          </h1>

          <p className="mx-auto max-w-2xl text-[15px] leading-relaxed text-slate-600 sm:text-lg">
            Tidak perlu lagi bingung merangkai kata atau mengingat-ingat kegiatan berbulan-bulan lalu. Cukup ceritakan kegiatan Anda dengan bahasa santai, sistem kami mengelompokkannya ke RHK yang tepat tanpa mengarang fakta, angka, atau bukti.
          </p>

          <div className="flex flex-col items-center justify-center gap-3 pt-4 sm:flex-row">
            <Link
              href="/masuk"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 py-3.5 text-[15px] font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors sm:w-auto"
            >
              <span>Mulai Coba Gratis Sekarang</span>
              <ArrowRight className="size-4" />
            </Link>
            {linkTelegram && (
              <a
                href={linkTelegram}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-3.5 text-[15px] font-medium text-slate-700 hover:bg-slate-50 transition-colors sm:w-auto"
              >
                <MessageSquare className="size-4 text-sky-600" />
                <span>CS Telegram</span>
              </a>
            )}
            {linkWa && (
              <a
                href={linkWa}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-3.5 text-[15px] font-medium text-slate-700 hover:bg-slate-50 transition-colors sm:w-auto"
              >
                <MessageSquare className="size-4 text-emerald-600" />
                <span>CS WhatsApp Bisnis</span>
              </a>
            )}
          </div>

          <p className="text-[12px] text-slate-600">
            {KREDIT_AWAL} kredit gratis untuk akun baru · Tanpa kartu kredit · Kredit tidak hangus
          </p>
        </div>
      </section>

      {/* Sebelum vs Sesudah (Contoh Nyata) */}
      <section className="border-t border-slate-100 bg-slate-50/60 px-5 py-14 sm:py-20">
        <div className="mx-auto max-w-4xl space-y-8">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Dari Cerita Singkat Menjadi Draf e-SKP Rapi
            </h2>
            <p className="text-[14px] text-slate-600 max-w-xl mx-auto">
              Contoh bagaimana cerita santai Anda diubah menjadi entri log harian baku sesuai format PermenPANRB No. 6/2022.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Sebelum */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
              <span className="inline-block rounded-md bg-amber-100 px-2.5 py-0.5 text-[12px] font-semibold text-amber-800">
                Yang Anda Ketik (Chat Santai)
              </span>
              <div className="rounded-lg bg-slate-50 p-4 font-mono text-[13px] leading-relaxed text-slate-700 border border-slate-200/80">
                &ldquo;tadi pagi mengajar Pengantar Statistika kelas B, terus siang rapat tim akreditasi bahas perbaikan LED kriteria 4&rdquo;
              </div>
              <p className="text-[12px] text-slate-500">
                Anda hanya perlu bercerita apa adanya lewat smartphone saat kegiatan selesai.
              </p>
            </div>

            {/* Sesudah */}
            <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-5 shadow-xs space-y-3">
              <span className="inline-block rounded-md bg-blue-600 px-2.5 py-0.5 text-[12px] font-semibold text-white">
                Hasil Susunan Otomatis AI
              </span>
              <div className="space-y-2.5 text-[12px]">
                <div className="rounded-md border border-slate-200 bg-white p-3">
                  <div className="font-semibold text-blue-900">[U-1] Pembelajaran Mata Kuliah</div>
                  <div className="text-slate-700 mt-1">
                    <strong>Aktivitas:</strong> Melaksanakan perkuliahan tatap muka Pengantar Statistika Kelas B
                  </div>
                  <div className="text-slate-500 text-[11px] mt-0.5">
                    Volume: 1 Pertemuan · Bukti: Presensi &amp; BAP di sistem akademik
                  </div>
                </div>

                <div className="rounded-md border border-slate-200 bg-white p-3">
                  <div className="font-semibold text-blue-900">[T-1] Tim Task Force Akreditasi</div>
                  <div className="text-slate-700 mt-1">
                    <strong>Aktivitas:</strong> Rapat Tim Akreditasi: pemutakhiran data LED Kriteria 4
                  </div>
                  <div className="text-slate-500 text-[11px] mt-0.5">
                    Volume: 1 Dokumen Draf · Bukti: Notula Rapat &amp; Draf LED
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Alur 4 Langkah Sederhana */}
      <section className="px-5 py-14 sm:py-20">
        <div className="mx-auto max-w-4xl space-y-10">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Alur Kerja Cepat &amp; Praktis
            </h2>
            <p className="text-[14px] text-slate-600 max-w-xl mx-auto">
              Hanya 4 langkah mudah dari awal semester hingga penyusunan realisasi triwulan.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 p-5 space-y-2.5">
              <div className="flex size-9 items-center justify-center rounded-lg bg-blue-100 text-sm font-bold text-blue-800">
                1
              </div>
              <h3 className="font-semibold text-slate-900 text-[15px]">Unggah Rencana SKP</h3>
              <p className="text-[13px] text-slate-600 leading-relaxed">
                Unggah dokumen PDF Rencana SKP tahunan Anda atau tempel teksnya. AI mengekstrak semua RHK secara otomatis.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-5 space-y-2.5">
              <div className="flex size-9 items-center justify-center rounded-lg bg-blue-100 text-sm font-bold text-blue-800">
                2
              </div>
              <h3 className="font-semibold text-slate-900 text-[15px]">Catat Lewat Chat</h3>
              <p className="text-[13px] text-slate-600 leading-relaxed">
                Ketik kegiatan harian Anda seperti mengobrol biasa. AI langsung menyusun draft log, volume, dan bukti pendukung.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-5 space-y-2.5">
              <div className="flex size-9 items-center justify-center rounded-lg bg-blue-100 text-sm font-bold text-blue-800">
                3
              </div>
              <h3 className="font-semibold text-slate-900 text-[15px]">Susun Narasi Realisasi</h3>
              <p className="text-[13px] text-slate-600 leading-relaxed">
                Di akhir triwulan, klik satu tombol. AI merangkum puluhan log menjadi narasi realisasi padat per RHK.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-5 space-y-2.5">
              <div className="flex size-9 items-center justify-center rounded-lg bg-blue-100 text-sm font-bold text-blue-800">
                4
              </div>
              <h3 className="font-semibold text-slate-900 text-[15px]">Salin ke e-SKP</h3>
              <p className="text-[13px] text-slate-600 leading-relaxed">
                Gunakan tombol salin sekali klik untuk memindahkan entri log dan narasi realisasi langsung ke portal e-SKP.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Harga: kredit sesuai pemakaian AI (keputusan 10 November 2026) */}
      <section className="border-t border-slate-100 bg-slate-50/70 px-5 py-14 sm:py-20">
        <div className="mx-auto max-w-4xl space-y-10">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Bayar sesuai pemakaian</h2>
            <p className="text-[14px] text-slate-600">
              Fitur AI memakai kredit sesuai pemakaiannya. Tidak ada langganan bulanan atau tahunan, dan kredit tidak
              hangus. Melihat, mengubah, dan mengekspor data selalu gratis.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3 items-stretch">
            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Mulai Gratis</h3>
                  <p className="text-[13px] text-slate-600 mt-0.5">Untuk mencoba seluruh alur</p>
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-slate-900">Rp 0</div>
                  <div className="text-[13px] text-slate-600">{KREDIT_AWAL} kredit, sekali per akun</div>
                </div>
                <ul className="space-y-2.5 text-[13px] text-slate-700">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                    <span>Cukup untuk 1 impor Rencana SKP, ±20 catatan, dan beberapa RHK realisasi</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                    <span>Ekspor CSV dan Salin Berurutan tanpa kredit</span>
                  </li>
                </ul>
              </div>
              <div className="pt-6">
                <Link
                  href="/masuk"
                  className="block w-full text-center rounded-lg border border-slate-200 bg-slate-50 py-2.5 text-[14px] font-semibold text-slate-800 hover:bg-slate-100 transition-colors"
                >
                  Coba Gratis Sekarang
                </Link>
              </div>
            </div>

            {PAKET_KREDIT.map((p, i) => (
              <div
                key={p.nama}
                className={`relative flex flex-col justify-between rounded-xl bg-white p-6 ${i === PAKET_KREDIT.length - 1 ? "border-2 border-blue-600 shadow-md" : "border border-slate-200 shadow-xs"}`}
              >
                {i === PAKET_KREDIT.length - 1 && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-blue-600 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                    Paling hemat
                  </div>
                )}
                <div className="space-y-4 pt-1">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{p.nama}</h3>
                    <p className="text-[13px] text-slate-600 mt-0.5">{p.kredit.toLocaleString("id-ID")} kredit, tidak hangus</p>
                  </div>
                  <div className="text-3xl font-extrabold text-slate-900">{rupiah(p.harga)}</div>
                  <ul className="space-y-2.5 text-[13px] text-slate-700">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-blue-600 shrink-0" />
                      <span>Setara ±{Math.floor(p.kredit / 850)} tahun pemakaian dosen biasa</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-blue-600 shrink-0" />
                      <span>Ekstensi pengisi portal e-Kinerja</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-blue-600 shrink-0" />
                      <span>Kuitansi pembayaran</span>
                    </li>
                  </ul>
                </div>
                <div className="pt-6">
                  <Link
                    href="/masuk"
                    className={`block w-full text-center rounded-lg py-2.5 text-[14px] font-semibold transition-colors ${i === PAKET_KREDIT.length - 1 ? "bg-blue-600 text-white shadow-xs hover:bg-blue-700" : "border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"}`}
                  >
                    Daftar lalu beli
                  </Link>
                </div>
              </div>
            ))}
          </div>
          <p className="text-center text-[12px] text-slate-600">
            Perkiraan pemakaian: satu catatan 1–3 kredit, realisasi satu RHK ±8 kredit, impor Rencana SKP ±18 kredit.
          </p>
          <p className="text-center text-[12px] text-slate-600">
            Jejak Kinerja bersifat open-source (AGPL-3.0) dan dapat dipasang sendiri dengan API key Anda sendiri; paket
            kredit ditujukan bagi pengguna layanan cloud terkelola, biaya pemrosesan AI, dan ekstensi portal.
          </p>
        </div>
      </section>

      {/* Pertanyaan yang Sering Diajukan (FAQ) */}
      <section className="px-5 py-14 sm:py-20">
        <div className="mx-auto max-w-3xl space-y-8">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Pertanyaan yang Sering Diajukan (FAQ)
            </h2>
            <p className="text-[14px] text-slate-600">
              Jawaban terbuka dan transparan mengenai operasional dan keamanan data Anda.
            </p>
          </div>

          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-1.5">
              <h3 className="flex items-center gap-2 font-semibold text-slate-900 text-[15px]">
                <ShieldCheck className="size-4 text-blue-600 shrink-0" />
                <span>Apakah data kinerja saya aman?</span>
              </h3>
              <p className="text-[13px] leading-relaxed text-slate-600 pl-6">
                Sangat aman. Setiap data tersimpan pada basis data terisolasi Row Level Security (RLS) sehingga hanya akun Anda yang dapat mengaksesnya. Selain itu, kami <strong>tidak menyimpan berkas fisik dokumen bukti</strong> Anda di server; aplikasi hanya mencatat nama berkas dan tautan dokumen Google Drive pribadi milik Anda.
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-1.5">
              <h3 className="flex items-center gap-2 font-semibold text-slate-900 text-[15px]">
                <HelpCircle className="size-4 text-blue-600 shrink-0" />
                <span>Apakah Jejak Kinerja ini aplikasi resmi pemerintah?</span>
              </h3>
              <p className="text-[13px] leading-relaxed text-slate-600 pl-6">
                <strong>Bukan.</strong> Jejak Kinerja adalah alat bantu produktivitas independen karya akademisi untuk mempermudah dosen ASN. Aplikasi ini tidak berafiliasi resmi dengan BKN, KemenPANRB, Kemdiktisaintek, maupun kampus mana pun. Pelaporan resmi tetap Anda salin dan kirimkan ke portal e-Kinerja BKN / sistem internal instansi Anda.
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-1.5">
              <h3 className="flex items-center gap-2 font-semibold text-slate-900 text-[15px]">
                <HelpCircle className="size-4 text-blue-600 shrink-0" />
                <span>Apakah AI bisa salah dalam menyusun narasi?</span>
              </h3>
              <p className="text-[13px] leading-relaxed text-slate-600 pl-6">
                Bisa. Sistem kami dirancang dengan aturan ketat untuk <em>tidak pernah mengarang</em> fakta atau angka di luar catatan log Anda. Namun, sebagai dosen pemilik kinerja, Anda tetap memiliki kewajiban memeriksa kembali draf narasi sebelum menyalinnya ke portal e-SKP resmi.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-50 px-5 py-10 text-[13px] text-slate-500">
        <div className="mx-auto max-w-5xl space-y-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xl select-none" aria-hidden="true">📋</span>
              <span className="font-bold text-slate-800">Jejak Kinerja</span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[12px]">
              {[
                ["/fitur/catat", "Fitur"],
                ["/bantuan", "Bantuan"],
                ["/tentang", "Tentang"],
                ["/kontak", "Kontak"],
              ].map(([href, label]) => (
                <Link key={href} href={href} className="hover:text-slate-800 underline">
                  {label}
                </Link>
              ))}
              <span>·</span>
              <Link href="/privasi" className="hover:text-slate-800 underline">
                Kebijakan Privasi
              </Link>
              <span>·</span>
              <Link href="/syarat" className="hover:text-slate-800 underline">
                Syarat Layanan
              </Link>
              <span>·</span>
              <Link href="/masuk" className="hover:text-slate-800 underline">
                Halaman Masuk
              </Link>
            </div>
          </div>

          <div className="border-t border-slate-200/60 pt-4 text-[12px] text-slate-600 leading-relaxed">
            <p>
              Pemberitahuan: Jejak Kinerja adalah perangkat lunak independen dan tidak terafiliasi dengan Badan Kepegawaian Negara (BKN), Kementerian PANRB, Kementerian Pendidikan Tinggi, Sains, dan Teknologi, atau institusi pemerintah lainnya. Seluruh narasi dan data yang dihasilkan wajib diverifikasi oleh pengguna.
            </p>
            <p className="mt-1">
              &copy; {new Date().getFullYear()} Jejak Kinerja. Hak cipta dilindungi undang-undang.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
